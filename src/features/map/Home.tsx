import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { failureMessage } from '../../lib/supabase/client'
import type { CleanupPin } from '../../lib/supabase/models'
import { cityLink, listPins, statusLabel } from '../cleanups/api'
import { handlingLabel } from '../cleanups/assessment'
import { CleanupMap } from './CleanupMap'
import { aachenExampleColor, listAachenExamples, type AachenExample } from './aachenExamples'

export function Home({ mode = 'map' }: { mode?: 'map' | 'work' }) {
  const [pins, setPins] = useState<CleanupPin[]>()
  const [selected, setSelected] = useState<CleanupPin>()
  const [error, setError] = useState('')
  const [examples, setExamples] = useState<AachenExample[]>([])
  const [exampleError, setExampleError] = useState(false)
  const [showExamples, setShowExamples] = useState(true)
  const isWork = mode === 'work'
  const visiblePins = isWork ? pins?.filter((pin) =>
    pin.handling_level !== 'specialist' &&
    (pin.status === 'open' || pin.status === 'changes_requested' || pin.status === 'pending_review')) : pins
  const listedPins = isWork ? visiblePins : pins?.filter((pin) => pin.status === 'open')
  useEffect(() => {
    let active = true
    listPins().then((items) => { if (active) setPins(items) })
      .catch((cause) => { if (active) setError(failureMessage(cause)) })
    if (!isWork) {
      listAachenExamples({ localPreview: true }).then((items) => { if (active) setExamples(items) })
        .catch(() => { if (active) setExampleError(true) })
    }
    return () => { active = false }
  }, [isWork])

  return <>
    <div className="page-heading">
      {isWork ? <div>
        <h1>Müllstellen bearbeiten</h1>
        <p>Wähle eine gemeldete Stelle aus, sammle mit und reiche einen Nachweis ein.</p>
      </div> : <>
        <h1>Aufräumen in Aachen</h1>
        <div className="actions">
          <Link to="/melden" className="primary">Müllstelle melden</Link>
          <Link to="/bearbeiten" className="secondary">Müllstellen bearbeiten</Link>
        </div>
      </>}
    </div>
    <CleanupMap pins={visiblePins ?? []} examples={showExamples ? examples : undefined} onSelect={setSelected} />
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
    {pins && !isWork && <p><strong>{pins.filter((pin) => pin.status === 'approved').length}</strong> bestätigte Fundorte</p>}
    {selected && <div className="card actions">
      <strong>{handlingLabel(selected.handling_level) ?? statusLabel[selected.status]}</strong>
      <Link to={`/cleanup/${selected.id}`}>Fundort öffnen</Link>
    </div>}
    {listedPins && <section className="card">
      <h2>{isWork ? 'Gemeldete Müllstellen' : 'Offene Fundorte'}</h2>
      {listedPins.length ? <ul className="link-list">
        {listedPins.map((pin) => <li key={pin.id}>
          <Link to={`/cleanup/${pin.id}`}>Fundort bei {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}</Link>
          {isWork && <> · {statusLabel[pin.status]}</>}
          {pin.handling_level && <> · {handlingLabel(pin.handling_level)}</>}
        </li>)}
      </ul> : <p>{isWork ? 'Aktuell gibt es keine Müllstellen zur Bearbeitung.' : 'Aktuell sind keine offenen Fundorte eingetragen.'}</p>}
    </section>}
    <p>Ein voller Abfalleimer kann über den <a href={cityLink}>Aachener Mängelmelder</a> gemeldet werden.</p>
  </>
}
