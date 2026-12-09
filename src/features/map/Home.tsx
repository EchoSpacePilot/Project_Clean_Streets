import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { failureMessage } from '../../lib/supabase/client'
import type { CleanupPin } from '../../lib/supabase/models'
import { cityLink, listPins, statusLabel } from '../cleanups/api'
import { CleanupMap, type Basemap } from './CleanupMap'
import { aachenExampleColor, listAachenExamples, type AachenExample } from './aachenExamples'

export function Home() {
  const [pins, setPins] = useState<CleanupPin[]>()
  const [selected, setSelected] = useState<CleanupPin>()
  const [error, setError] = useState('')
  const [examples, setExamples] = useState<AachenExample[]>([])
  const [exampleError, setExampleError] = useState(false)
  const [showExamples, setShowExamples] = useState(true)
  const [basemap, setBasemap] = useState<Basemap>('pixel')
  useEffect(() => {
    let active = true
    listPins().then((items) => { if (active) setPins(items) })
      .catch((cause) => { if (active) setError(failureMessage(cause)) })
    listAachenExamples({ localPreview: true }).then((items) => { if (active) setExamples(items) })
      .catch(() => { if (active) setExampleError(true) })
    return () => { active = false }
  }, [])

  return <>
    <div className="page-heading">
      <div><h1>Aufräumen in Aachen</h1><p>Finde einen Fundort oder melde eine neue Stelle.</p></div>
      <Link to="/melden" className="primary">Fundort melden</Link>
    </div>
    <div className="map-style" role="group" aria-label="Kartenstil">
      <button type="button" aria-pressed={basemap === 'pixel'} onClick={() => setBasemap('pixel')}>Pixel-Art</button>
      <button type="button" aria-pressed={basemap === 'street'} onClick={() => setBasemap('street')}>Stadtplan</button>
    </div>
    <CleanupMap pins={pins ?? []} examples={showExamples ? examples : undefined} onSelect={setSelected} basemap={basemap} initialZoom={16} />
    {examples.length > 0 && <div className="aachen-map-examples">
      <label>
        <input type="checkbox" checked={showExamples} onChange={(event) => setShowExamples(event.target.checked)} />
        <i className="pin-dot" style={{ background: aachenExampleColor }} aria-hidden="true" />
        Beispiele aus dem Aachener Mängelmelder ({examples.length})
      </label>
      {showExamples && <details>
        <summary>Beispiele mit ungefährem Standort ansehen</summary>
        <ul className="link-list">{examples.map((example) => <li key={example.id}>
          {example.description} ({example.latitude.toFixed(2)}, {example.longitude.toFixed(2)})
        </li>)}</ul>
      </details>}
    </div>}
    {exampleError && <p role="status">Beispiele aus dem Mängelmelder sind gerade nicht verfügbar.</p>}
    {!pins && <p role="status">{error || 'Fundorte werden geladen …'}</p>}
    {pins && <p><strong>{pins.filter((pin) => pin.status === 'approved').length}</strong> bestätigte Fundorte</p>}
    {selected && <div className="card actions">
      <strong>{statusLabel[selected.status]}</strong>
      <Link to={`/cleanup/${selected.id}`}>Fundort öffnen</Link>
    </div>}
    {pins && <section className="card">
      <h2>Offene Fundorte</h2>
      <ul className="link-list">
        {pins.filter((pin) => pin.status === 'open').map((pin) => <li key={pin.id}>
          <Link to={`/cleanup/${pin.id}`}>Fundort bei {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}</Link>
        </li>)}
      </ul>
      {!pins.some((pin) => pin.status === 'open') && <p>Aktuell sind keine offenen Fundorte eingetragen.</p>}
    </section>}
    <p>Ein voller Abfalleimer kann über den <a href={cityLink}>Aachener Mängelmelder</a> gemeldet werden.</p>
  </>
}
