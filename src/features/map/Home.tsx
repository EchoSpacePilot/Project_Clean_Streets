import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { failureMessage } from '../../lib/supabase/client'
import type { CleanupPin } from '../../lib/supabase/models'
import { cityLink, listPins, statusLabel } from '../cleanups/api'
import { CleanupMap } from './CleanupMap'

export function Home() {
  const [pins, setPins] = useState<CleanupPin[]>()
  const [selected, setSelected] = useState<CleanupPin>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    listPins().then((items) => { if (active) setPins(items) })
      .catch((cause) => { if (active) setError(failureMessage(cause)) })
    return () => { active = false }
  }, [])

  return <>
    <div className="page-heading">
      <div><h1>Aufräumen in Aachen</h1><p>Finde einen Fundort oder melde eine neue Stelle.</p></div>
      <Link to="/melden" className="primary">Fundort melden</Link>
    </div>
    <CleanupMap pins={pins ?? []} onSelect={setSelected} />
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
