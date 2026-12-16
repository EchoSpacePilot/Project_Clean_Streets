import { useEffect, useState } from 'react'
import { backend, failureMessage } from '../../lib/supabase/client'
import { EvidencePhoto } from '../cleanups/EvidencePhoto'
import { aachenPhotoBucket, listAachenExamples, type AachenExample } from '../map/aachenExamples'

export function AachenExamplePhotos() {
  const [open, setOpen] = useState(false)
  const [examples, setExamples] = useState<AachenExample[]>()
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    setError('')
    listAachenExamples().then((items) => {
      if (!active) return
      setExamples(items)
      setSelected((id) => items.some((item) => item.id === id) ? id : items[0]?.id ?? '')
    }).catch((cause) => { if (active) setError(failureMessage(cause)) })
    return () => { active = false }
  }, [open])

  return <details className="card aachen-map-examples" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Fotos zu Beispielen aus dem Aachener Mängelmelder</summary>
    {open && <div className="stack">
      {error ? <p role="alert" className="error">{error}</p> :
        !examples ? <p role="status">Beispiele werden geladen …</p> :
        examples.length === 0 ? <p>Es wurden noch keine Beispielfotos importiert.</p> :
        <>
          <label>Beispielmeldung <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            {examples.map((item, index) => <option key={item.id} value={item.id}>
              {index + 1}. {item.description} ({item.latitude.toFixed(2)}, {item.longitude.toFixed(2)})
            </option>)}
          </select></label>
          {selected && <ExampleGallery key={selected} id={selected} />}
        </>}
    </div>}
  </details>
}

function ExampleGallery({ id }: { id: string }) {
  const [photos, setPhotos] = useState<{ path: string }[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    backend().rpc('aachen_example_photos', { p_example: id }).then(({ data, error: cause }) => {
      if (!active) return
      if (cause) setError(failureMessage(cause))
      else setPhotos(data)
    })
    return () => { active = false }
  }, [id])

  if (error) return <p role="alert" className="error">{error}</p>
  if (!photos) return <p role="status">Fotos werden geladen …</p>
  if (!photos.length) return <p>Für dieses Beispiel sind keine Fotos verfügbar.</p>
  return <div className="evidence-grid">
    {photos.map(({ path }, index) => <EvidencePhoto key={path} path={path} bucket={aachenPhotoBucket}
      caption={photos.length === 1 ? 'Foto zur Beispielmeldung' : `Foto ${index + 1} zur Beispielmeldung`} />)}
  </div>
}
