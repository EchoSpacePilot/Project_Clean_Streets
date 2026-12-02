import { useEffect, useState } from 'react'
import { backend, failureMessage } from '../../lib/supabase/client'
import type { Cleanup, Submission } from '../../lib/supabase/models'
import { EvidencePhoto } from '../cleanups/EvidencePhoto'

type Decision = 'approved' | 'changes_requested' | 'rejected'

export function ReviewDashboard() {
  const [items, setItems] = useState<Cleanup[]>()
  const [allowed, setAllowed] = useState<boolean>()
  const [error, setError] = useState('')
  const [active, setActive] = useState<string>()
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let current = true
    setError('')
    async function read() {
      const client = backend()
      const role = await client.rpc('is_reviewer')
      if (role.error) throw role.error
      if (current) setAllowed(role.data)
      if (!role.data) return
      const pending = await client.rpc('pending_reviews')
      if (pending.error) throw pending.error
      if (current) setItems(pending.data)
    }
    read().catch((cause) => { if (current) setError(failureMessage(cause)) })
    return () => { current = false }
  }, [revision])

  return <div className="stack">
    <h1>Prüfer-Dashboard</h1>
    {error ? <p role="alert" className="error">{error}</p> : allowed === false ?
      <p>Dieses Konto hat keine Prüferberechtigung.</p> : !items ?
        <p role="status">Einreichungen werden geladen …</p> : items.length === 0 ?
          <p>Keine offenen Einreichungen.</p> : <section className="stack" aria-label="Offene Einreichungen">
            {items.map((item) => <article key={item.id} className="card stack">
              <button type="button" className="secondary fit" aria-expanded={item.id === active}
                onClick={() => setActive(item.id === active ? undefined : item.id)}>
                Fundort bei {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
              </button>
              {item.id === active && item.current_submission_id && (
                <ReviewForm key={item.current_submission_id} cleanup={item} submissionId={item.current_submission_id}
                  onReviewed={() => {
                    setActive(undefined)
                    setItems((previous) => previous?.filter((entry) => entry.id !== item.id))
                    setRevision((value) => value + 1)
                  }} />
              )}
            </article>)}
          </section>}
    {allowed && <button className="secondary fit" onClick={() => setRevision((value) => value + 1)}>Liste aktualisieren</button>}
  </div>
}

function ReviewForm({ cleanup, submissionId, onReviewed }: { cleanup: Cleanup; submissionId: string; onReviewed: () => void }) {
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
      const { error: cause } = await backend().rpc('review_cleanup', {
        p_cleanup: cleanup.id, p_submission: submission.id, p_decision: decision, p_note: note,
      })
      if (cause) throw cause
      onReviewed()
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
        <button className="secondary" disabled={busy} onClick={() => decide('rejected')}>Ablehnen</button>
      </div>
    </> : !error && <p role="status">Nachweis wird geladen …</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>
}
