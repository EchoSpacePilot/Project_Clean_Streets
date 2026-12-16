import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { backend, failureMessage } from '../../lib/supabase/client'
import type { Cleanup, CleanupPin, CleanupStatus, Submission } from '../../lib/supabase/models'
import { listPins, statusLabel } from '../cleanups/api'
import { EvidencePhoto } from '../cleanups/EvidencePhoto'
import { CleanupMap, pinColors } from '../map/CleanupMap'
import { AachenExamplePhotos } from './AachenExamplePhotos'

type Decision = 'approved' | 'changes_requested' | 'rejected'
type StatusFilter = CleanupStatus | 'all'
type Snapshot = { pins: CleanupPin[]; reviews: Cleanup[] }

const statusOrder: CleanupStatus[] = ['pending_review', 'changes_requested', 'open', 'approved', 'rejected']

export function ReviewDashboard() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>()
  const [error, setError] = useState('')
  const [reviewMessage, setReviewMessage] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [selectedId, setSelectedId] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [updating, setUpdating] = useState(true)

  useEffect(() => {
    let current = true
    setError('')
    setUpdating(true)

    async function read() {
      const client = backend()
      const role = await client.rpc('is_reviewer')
      if (role.error) throw role.error
      if (!current) return
      if (!role.data) { setSnapshot(null); return }
      const [pins, pending] = await Promise.all([listPins(), client.rpc('pending_reviews')])
      if (pending.error) throw pending.error
      if (current) setSnapshot({ pins, reviews: pending.data })
    }

    read().catch((cause) => { if (current) setError(failureMessage(cause)) })
      .finally(() => { if (current) setUpdating(false) })
    return () => { current = false }
  }, [revision])

  const refresh = () => setRevision((value) => value + 1)
  const pins = snapshot?.pins ?? []
  const counts: Record<CleanupStatus, number> = {
    open: 0, pending_review: 0, changes_requested: 0, approved: 0, rejected: 0,
  }
  for (const pin of pins) counts[pin.status] += 1

  const visible = statusOrder
    .filter((status) => filter === 'all' || filter === status)
    .flatMap((status) => pins.filter((pin) => pin.status === status))
  const selected = visible.find((pin) => pin.id === selectedId)
  const review = selected?.status === 'pending_review'
    ? snapshot?.reviews.find((item) => item.id === selected.id) : undefined

  function reviewed(status: CleanupStatus) {
    setReviewMessage(status === 'open' ? 'Nachweis abgelehnt. Die Müllstelle ist wieder offen.' : '')
    setSnapshot((previous) => previous ? {
      pins: previous.pins.map((pin) => pin.id === selectedId ? { ...pin, status } : pin),
      reviews: previous.reviews.filter((item) => item.id !== selectedId),
    } : previous)
    refresh()
  }

  function selectPin(pin: CleanupPin) {
    setReviewMessage('')
    setSelectedId(pin.id)
  }

  return <div className="stack">
    <div className="page-heading overview-heading">
      <div>
        <h1>Lagebild Aachen</h1>
        <p>Fundorte und Prüfstand auf einen Blick.</p>
      </div>
      {(snapshot || error) && <button className="secondary" disabled={updating} onClick={refresh}>
        {updating ? 'Wird aktualisiert …' : 'Lagebild aktualisieren'}
      </button>}
    </div>

    {error && <p role="alert" className="error">{error}</p>}
    {reviewMessage && <p role="status">{reviewMessage}</p>}
    {snapshot === null && <p>Dieses Konto hat keine Prüferberechtigung.</p>}
    {snapshot === undefined && updating && <p role="status">Lagebild wird geladen …</p>}

    {snapshot && <>
      <div className="overview-filters" role="group" aria-label="Nach Status filtern">
        <button type="button" className="overview-filter" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          <strong>{pins.length}</strong><span>Alle Fundorte</span>
        </button>
        {statusOrder.map((status) => <button key={status} type="button" className="overview-filter"
          aria-pressed={filter === status} onClick={() => setFilter(status)}>
          <strong>{counts[status]}</strong>
          <span><i className="pin-dot" style={{ background: pinColors[status] }} aria-hidden="true" />{statusLabel[status]}</span>
        </button>)}
      </div>

      <div className="overview-grid">
        <section className="card overview-card" aria-labelledby="overview-map">
          <h2 id="overview-map">Karte der Fundorte</h2>
          <CleanupMap pins={visible} selected={selected} onSelect={selectPin} />
        </section>

        <section className="card overview-card" aria-labelledby="overview-list">
          <h2 id="overview-list">Fundorte <span className="overview-count">({visible.length})</span></h2>
          <p className="overview-meta">{snapshot.reviews.length} für dich zur Prüfung</p>
          {visible.length ? <ul className="overview-list">
            {visible.map((pin) => <li key={pin.id}>
              <button type="button" aria-pressed={pin.id === selected?.id} onClick={() => selectPin(pin)}>
                <span><i className="pin-dot" style={{ background: pinColors[pin.status] }} aria-hidden="true" />{statusLabel[pin.status]}</span>
                <span className="overview-meta">{pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}</span>
              </button>
            </li>)}
          </ul> : <p className="overview-meta">Keine Fundorte in dieser Auswahl.</p>}
        </section>
      </div>

      {selected && <article className="card stack" aria-labelledby="overview-detail">
        <div className="actions overview-detail-heading">
          <div>
            <h2 id="overview-detail">Ausgewählter Fundort</h2>
            <p className="compact">{statusLabel[selected.status]} · {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</p>
          </div>
          <Link to={`/cleanup/${selected.id}`}>Fundort öffnen</Link>
        </div>
        {review?.current_submission_id ? <ReviewForm key={review.current_submission_id} cleanup={review}
          submissionId={review.current_submission_id} onReviewed={reviewed} /> :
          selected.status === 'pending_review' && <p>Für dieses Konto ist hier keine Prüfung verfügbar.</p>}
      </article>}
      <AachenExamplePhotos />
    </>}
  </div>
}

function ReviewForm({ cleanup, submissionId, onReviewed }: { cleanup: Cleanup; submissionId: string; onReviewed: (status: CleanupStatus) => void }) {
  const [submission, setSubmission] = useState<Submission>()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    backend().from('submissions').select().eq('id', submissionId).single().then(({ data, error: cause }) => {
      if (!active) return
      if (cause) setError(failureMessage(cause))
      else setSubmission(data)
    })
    return () => { active = false }
  }, [submissionId])

  async function decide(decision: Decision) {
    if (!submission || busy) return
    if (decision !== 'approved' && !note.trim()) { setError('Gib einen Hinweis für die einreichende Person ein.'); return }
    setError('')
    setBusy(true)
    try {
      const { data: status, error: cause } = await backend().rpc('review_cleanup', {
        p_cleanup: cleanup.id, p_submission: submission.id, p_decision: decision, p_note: note,
      })
      if (cause) throw cause
      onReviewed(status)
    } catch (cause) {
      setError(failureMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return <section className="stack">
    {submission ? <>
      <div className="evidence-grid">
        <EvidencePhoto path={cleanup.before_photo} caption="Vorher-Foto" />
        <EvidencePhoto path={submission.after_photo} caption="Nachher-Foto" />
      </div>
      <p><strong>Entsorgungsnotiz</strong><br />{submission.disposal_note}</p>
      <label>Hinweis zur Entscheidung <textarea value={note} maxLength={2000} disabled={busy}
        onChange={(event) => setNote(event.target.value)} /></label>
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => decide('approved')}>Bestätigen</button>
        <button className="secondary" disabled={busy} onClick={() => decide('changes_requested')}>Rückfrage stellen</button>
        <button className="secondary" disabled={busy} onClick={() => decide('rejected')}>Ablehnen und wieder öffnen</button>
      </div>
    </> : !error && <p role="status">Nachweis wird geladen …</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>
}
