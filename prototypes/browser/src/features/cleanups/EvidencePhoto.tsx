import { useEffect, useState } from 'react'
import { evidenceUrl } from './api'

export function EvidencePhoto({ path, caption, bucket }: { path: string; caption: string; bucket?: string }) {
  const [url, setUrl] = useState<string>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    setUrl(undefined)
    setError(false)
    evidenceUrl(path, bucket).then((value) => { if (active) setUrl(value) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [path, bucket])
  return <figure className="evidence-photo">
    <figcaption>{caption}</figcaption>
    {url ? <img src={url} alt={caption} onError={() => { setUrl(undefined); setError(true) }} /> :
      <p role="status">{error ? 'Foto konnte nicht geladen werden.' : 'Foto wird geladen …'}</p>}
  </figure>
}
