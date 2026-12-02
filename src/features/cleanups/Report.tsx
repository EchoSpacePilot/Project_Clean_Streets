import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { backend, failureMessage } from '../../lib/supabase/client'
import type { CleanupPin } from '../../lib/supabase/models'
import { listPins, photoMimeTypes, uploadEvidence } from './api'
import { CleanupMap, type Point } from '../map/CleanupMap'
import { categories, type Category } from '../litter-detection/detection'

const LitterDetection = lazy(() => import('../litter-detection/LitterDetection'))

function metres(a: Point, b: Point) {
  const rad = Math.PI / 180
  const dLatitude = (b.latitude - a.latitude) * rad
  const dLongitude = (b.longitude - a.longitude) * rad
  const span = Math.sin(dLatitude / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLongitude / 2) ** 2
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(span)))
}

export function Report({ user }: { user: string }) {
  const navigate = useNavigate()
  const [pins, setPins] = useState<CleanupPin[]>()
  const [position, setPosition] = useState<Point>()
  const [draft, setDraft] = useState<{ file: File; id: string }>()
  const [selected, setSelected] = useState<Category[]>([])
  const [error, setError] = useState('')
  const [locationStatus, setLocationStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [showDetection, setShowDetection] = useState(false)
  const nearby = position && pins ? pins
    .filter((pin) => pin.status === 'open')
    .map((pin) => ({ id: pin.id, distance: Math.round(metres(position, pin)) }))
    .filter(({ distance }) => distance <= 100).sort((a, b) => a.distance - b.distance) : []

  useEffect(() => {
    let active = true
    listPins().then((items) => { if (active) setPins(items) })
      .catch((cause) => { if (active) setError(failureMessage(cause)) })
    return () => { active = false }
  }, [])

  function locate() {
    if (!navigator.geolocation) { setLocationStatus('Setze den Pin direkt auf der Karte.'); return }
    setLocationStatus('Standort wird ermittelt …')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPosition({ latitude: coords.latitude, longitude: coords.longitude })
      setLocationStatus('Du kannst den Pin auf der Karte korrigieren.')
    }, () => setLocationStatus('Standort nicht verfügbar. Setze den Pin direkt auf der Karte.'), { timeout: 10000 })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !position || !pins || busy) return
    setBusy(true)
    setError('')
    try {
      await uploadEvidence(user, 'before', draft.id, draft.file)
      const { error: saveError } = await backend().rpc('report_cleanup', {
        p_id: draft.id, p_latitude: position.latitude, p_longitude: position.longitude, p_categories: selected,
      })
      if (saveError) throw saveError
      navigate(`/cleanup/${draft.id}`)
    } catch (cause) {
      setError(failureMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <h1>Fundort melden</h1>
    <p>Setze einen Pin auf der Karte und füge ein Foto der Stelle hinzu.</p>
    <form className="stack" onSubmit={submit}>
      <section className="stack" aria-label="Standort">
        <CleanupMap pins={pins ?? []} position={position} onPick={busy ? undefined : setPosition} />
        <div className="actions">
          <button type="button" className="secondary" disabled={busy} onClick={locate}>Meinen Standort verwenden</button>
          {position && <span>{position.latitude.toFixed(5)}, {position.longitude.toFixed(5)}</span>}
        </div>
        {locationStatus && <p className="compact" role="status">{locationStatus}</p>}
      </section>
      {position && <section className="card">
        <h2>Offene Meldungen in der Nähe</h2>
        {!pins ? <p>Die Karte hat noch keine Meldungen geladen.</p> : nearby.length > 0 ?
          <ul className="link-list">{nearby.map(({ id, distance }) => <li key={id}>
            <Link to={`/cleanup/${id}`}>Fundort öffnen · {distance} m</Link>
          </li>)}</ul> : <p>Im Umkreis von 100 m gibt es keine offene Meldung.</p>}
      </section>}
      <label>Vorher-Foto <input type="file" accept={photoMimeTypes} required disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0]
          setDraft(file ? { file, id: crypto.randomUUID() } : undefined)
          setSelected([])
          setShowDetection(false)
        }} /></label>
      {draft && <section className="stack">
        <button type="button" className="secondary fit" disabled={busy}
          onClick={() => setShowDetection(!showDetection)}>
          {showDetection ? 'Bilderkennung schließen' : 'Kategorien aus dem Foto vorschlagen'}
        </button>
        {showDetection && <Suspense fallback={<p role="status">Bilderkennung wird geladen …</p>}>
          <LitterDetection key={draft.id} file={draft.file} onCategoriesChange={setSelected} />
        </Suspense>}
        <fieldset disabled={busy}>
          <legend>Müllkategorien (optional)</legend>
          <div className="choices">{categories.map((category) => <label key={category}>
            <input type="checkbox" checked={selected.includes(category)} onChange={(event) => {
              setSelected((previous) => event.target.checked
                ? [...previous, category] : previous.filter((item) => item !== category))
            }} /> {category}
          </label>)}</div>
        </fieldset>
      </section>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary fit" disabled={!position || !draft || !pins || busy}>
        {busy ? 'Meldung wird gespeichert …' : 'Fundort speichern'}
      </button>
    </form>
  </>
}
