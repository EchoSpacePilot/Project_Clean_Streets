import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSession } from '../../app/auth'
import { backend, failureMessage } from '../../lib/supabase/client'
import type { Cleanup, CleanupPin, Submission } from '../../lib/supabase/models'
import { cityLink, photoMimeTypes, statusLabel, uploadEvidence } from './api'
import { EvidencePhoto } from './EvidencePhoto'
import { handlingLabel } from './assessment'

type Detail = { pin: CleanupPin; privateData?: Cleanup | null; participant?: boolean; submission?: Submission | null; reviewNote?: string }

export function CleanupDetail() {
  const { id } = useParams()
  return id ? <DetailPage key={id} id={id} /> : <p>Fundort nicht gefunden.</p>
}

function DetailPage({ id }: { id: string }) {
  const user = useSession()?.user.id
  const [detail, setDetail] = useState<Detail | null>()
  const [loadingError, setLoadingError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState<{ id: string; photo?: File }>()
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    let active = true
    setDetail(undefined)
    setLoadingError('')

    async function read() {
      const client = backend()
      const pin = await client.from('cleanup_map').select().eq('id', id).maybeSingle()
      if (pin.error) throw pin.error
      if (!pin.data) return null
      if (!user) return { pin: pin.data }

      const [cleanup, participation] = await Promise.all([
        client.from('cleanups').select().eq('id', id).maybeSingle(),
        client.from('participations').select().eq('cleanup_id', id).eq('user_id', user).maybeSingle(),
      ])
      if (cleanup.error) throw cleanup.error
      if (participation.error) throw participation.error
      const result: Detail = { pin: pin.data, privateData: cleanup.data, participant: Boolean(participation.data) }
      if (cleanup.data?.current_submission_id) {
        const submission = await client.from('submissions').select().eq('id', cleanup.data.current_submission_id).maybeSingle()
        if (submission.error) throw submission.error
        result.submission = submission.data
        const review = await client.from('review_decisions').select('note').eq('submission_id', cleanup.data.current_submission_id).maybeSingle()
        if (review.error) throw review.error
        result.reviewNote = review.data?.note
      }
      return result
    }

    read().then((result) => { if (active) setDetail(result) })
      .catch((error) => { if (active) setLoadingError(failureMessage(error)) })
    return () => { active = false }
  }, [id, user, revision])

  async function join() {
    if (!user || busy) return
    setBusy(true)
    setActionError('')
    try {
      const { error } = await backend().rpc('join_cleanup', { p_cleanup: id })
      if (error) throw error
      reload()
    } catch (error) {
      setActionError(failureMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || busy) return
    const note = String(new FormData(event.currentTarget).get('note')).trim()
    const current = attempt ?? { id: crypto.randomUUID(), photo: undefined }
    setAttempt(current)
    setBusy(true)
    setActionError('')
    try {
      if (current.photo) await uploadEvidence(user, 'after', current.id, current.photo)
      const { error } = await backend().rpc('submit_cleanup', {
        p_cleanup: id, p_id: current.id, p_note: note, p_new_photo: Boolean(current.photo),
      })
      if (error) throw error
      setAttempt(undefined)
      reload()
    } catch (error) {
      setActionError(failureMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (loadingError) return <p role="alert">{loadingError}</p>
  if (detail === undefined) return <p role="status">Fundort wird geladen …</p>
  if (detail === null) return <p>Fundort nicht gefunden.</p>

  const { pin, privateData, participant, submission, reviewNote } = detail
  const replying = pin.status === 'changes_requested' && submission?.submitter_id === user && Boolean(user)
  const specialist = pin.handling_level === 'specialist'
  const canSubmit = !specialist && participant && (pin.status === 'open' || replying)
  const difficulty = handlingLabel(pin.handling_level)

  return <div className="stack">
    <h1>Fundort</h1>
    <p className="compact"><strong>{statusLabel[pin.status]}</strong> · {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}</p>
    {difficulty && <p className="compact"><strong>Schwierigkeit {difficulty}</strong></p>}
    {!!privateData?.categories.length && <p className="compact">Kategorien: {privateData.categories.join(', ')}</p>}
    {privateData && <EvidencePhoto path={privateData.before_photo} caption="Vorher-Foto" />}
    {specialist && <p>Überlasse diese Stelle der Fachstelle. <a href={cityLink}>Beim Aachener Mängelmelder melden</a></p>}
    {!specialist && pin.status === 'open' && !participant && (
      user ? <button className="primary fit" disabled={busy} onClick={join}>Ich sammle mit</button>
        : <Link className="primary fit" to="/anmelden" state={{ from: `/cleanup/${id}` }}>Anmelden und mitmachen</Link>
    )}
    {!specialist && participant && pin.status === 'open' && <p className="compact">Reiche nach dem Aufräumen ein Foto und eine Entsorgungsnotiz ein.</p>}
    {participant && pin.status === 'pending_review' && <p className="compact">Der Nachweis wurde eingereicht und wartet auf die Prüfung.</p>}
    {reviewNote && <div className="card"><h2>Hinweis aus der Prüfung</h2><p>{reviewNote}</p></div>}
    {canSubmit && <form className="card stack" onSubmit={submit}>
      <h2>{replying ? 'Rückfrage beantworten' : 'Nachweis einreichen'}</h2>
      <label>{replying ? 'Neues Nachher-Foto (optional)' : 'Nachher-Foto'}
        <input type="file" accept={photoMimeTypes} required={!replying} disabled={busy} onChange={(event) => {
          setAttempt({ id: crypto.randomUUID(), photo: event.target.files?.[0] })
        }} />
      </label>
      <label>Entsorgungsnotiz <textarea name="note" maxLength={2000} required disabled={busy}
        defaultValue={replying ? submission?.disposal_note : undefined} /></label>
      <button className="primary fit" disabled={busy}>{busy ? 'Nachweis wird gespeichert …' : 'Zur Prüfung senden'}</button>
    </form>}
    {actionError && <p role="alert" className="error">{actionError}</p>}
    {!specialist && <a className="fit" href={cityLink}>Vollen Abfalleimer beim Aachener Mängelmelder melden</a>}
    <Link to="/bearbeiten">Zur Übersicht der Müllstellen</Link>
  </div>
}
