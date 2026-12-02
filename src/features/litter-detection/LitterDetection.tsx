import { useEffect, useRef, useState, type ChangeEvent } from 'react'

import { categories, type Category, type DetectResponse, type Finding } from './detection'
import { preparePhoto } from './photo'


type Photo = { name: string; url: string }
type Analysis = DetectResponse | { type: 'idle' | 'preparing' | 'invalid' }

export default function LitterDetection({ file, onCategoriesChange }: {
  file?: File
  onCategoriesChange?: (categories: Category[]) => void
}) {
  const [photo, setPhoto] = useState<Photo>()
  const [analysis, setAnalysis] = useState<Analysis>({ type: 'idle' })
  const [selected, setSelected] = useState<number>()
  const worker = useRef<Worker | undefined>(undefined)
  const input = useRef<HTMLInputElement>(null)
  const findings = analysis.type === 'result' ? analysis.findings : []
  const busy = ['preparing', 'loading', 'analyzing'].includes(analysis.type)

  useEffect(() => {
    return () => { if (photo) URL.revokeObjectURL(photo.url) }
  }, [photo])

  useEffect(() => () => worker.current?.terminate(), [])

  useEffect(() => {
    if (file) setPhoto({ name: file.name, url: URL.createObjectURL(file) })
  }, [file])

  useEffect(() => {
    if (analysis.type === 'result') {
      onCategoriesChange?.([...new Set(analysis.findings.map(({ category }) => category))])
    }
  }, [analysis, onCategoriesChange])

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhoto({ name: file.name, url: URL.createObjectURL(file) })
    setSelected(undefined)
    setAnalysis({ type: 'idle' })
  }

  async function analyze() {
    if (!photo || busy) return
    setAnalysis({ type: 'preparing' })
    let request
    try {
      request = await preparePhoto(photo.url)
    } catch {
      setAnalysis({ type: 'invalid' })
      return
    }
    try {
      if (!worker.current) {
        const detector = new Worker(new URL('./detection.worker.ts', import.meta.url), { type: 'module' })
        detector.onmessage = ({ data }: MessageEvent<DetectResponse>) => setAnalysis(data)
        detector.onerror = () => {
          detector.terminate()
          worker.current = undefined
          setAnalysis({ type: 'error' })
        }
        worker.current = detector
      }
      worker.current.postMessage(request, [request.pixels])
    } catch {
      setAnalysis({ type: 'error' })
    }
  }

  function editFindings(update: (findings: Finding[]) => Finding[]) {
    setAnalysis((current) => current.type === 'result'
      ? { type: 'result', findings: update(current.findings) }
      : current)
  }

  function status() {
    switch (analysis.type) {
      case 'idle': return photo ? 'Bereit zur Analyse.' : ''
      case 'preparing': return 'Foto wird vorbereitet …'
      case 'loading': return analysis.percent === null
        ? 'Erkennungsmodell wird geladen …'
        : `Erkennungsmodell wird geladen … ${analysis.percent} %`
      case 'analyzing': return 'Foto wird untersucht …'
      case 'invalid': return 'Das Foto konnte nicht geöffnet werden. Wähle eine andere Bilddatei.'
      case 'error': return 'Die Erkennung konnte nicht abgeschlossen werden. Versuche es erneut oder wähle ein anderes Foto.'
      case 'result': return findings.length
        ? `${findings.length} ${findings.length === 1 ? 'Fundstück' : 'Fundstücke'} markiert. Prüfe die vorgeschlagenen Kategorien.`
        : 'Keine Fundstücke markiert. Kleine oder verdeckte Gegenstände können übersehen werden.'
    }
  }

  return (
    <>
      {file ? <h2>Müll erkennen</h2> : <h1>Müll erkennen</h1>}
      <p className="intro">{!file && 'Wähle ein Straßenfoto. '}Die Erkennung markiert einzelne Fundstücke und schlägt Kategorien vor.</p>
      <div className="workspace">
        <section className="photo-panel" aria-label="Foto">
          <div className="photo">
            {photo ? (
              <>
                <img src={photo.url} alt="Ausgewähltes Straßenfoto" />
                {findings.map(({ id, box }) => (
                  <div className={id === selected ? 'marker active' : 'marker'} key={id}
                    style={{
                      left: `${box.left * 100}%`,
                      top: `${box.top * 100}%`,
                      width: `${(box.right - box.left) * 100}%`,
                      height: `${(box.bottom - box.top) * 100}%`,
                    }} aria-hidden="true">
                    <span>{id}</span>
                  </div>
                ))}
              </>
            ) : (
              <div className="placeholder">
                <div className="focus-frame" aria-hidden="true" />
                <p>Noch kein Foto ausgewählt</p>
              </div>
            )}
          </div>
          <div className="controls">
            <input ref={input} type="file" accept="image/*" hidden onChange={choosePhoto} />
            {!file && <button type="button" className={photo ? 'secondary' : 'primary'} disabled={busy}
              onClick={() => input.current?.click()}>{photo ? 'Anderes Foto' : 'Foto auswählen'}</button>}
            {photo && analysis.type !== 'result' && (
              <button type="button" className="primary" disabled={busy} onClick={analyze}>
                {analysis.type === 'error' ? 'Erneut versuchen' : 'Foto analysieren'}
              </button>
            )}
          </div>
          {photo && <p className="filename">{photo.name}</p>}
        </section>
        <section className="results" aria-labelledby="results-title">
          <h2 id="results-title">Fundstücke</h2>
          <p className={analysis.type === 'error' || analysis.type === 'invalid' ? 'status error' : 'status'}
            role="status">{status() || 'Die Kategorien erscheinen nach der Analyse hier.'}</p>
          {findings.length > 0 && (
            <ul className="findings">
              {findings.map(({ id, category }) => (
                <li key={id} className={id === selected ? 'selected' : undefined}>
                  <button className="badge" type="button" aria-label={`Fundstück ${id} im Foto hervorheben`}
                    aria-pressed={id === selected} onClick={() => setSelected(id)}>{id}</button>
                  <select aria-label={`Kategorie für Fundstück ${id}`} value={category}
                    onChange={(event) => {
                      const value = event.target.value as Category
                      setSelected(id)
                      editFindings((items) => items.map((item) => item.id === id ? { ...item, category: value } : item))
                    }}>
                    {categories.map((option) => <option key={option}>{option}</option>)}
                  </select>
                  <button className="remove" type="button" aria-label={`Fundstück ${id} entfernen`}
                    onClick={() => editFindings((items) => items.filter((item) => item.id !== id))}>Entfernen</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="privacy">Die Analyse läuft auf deinem Gerät. Beim ersten Start lädt der Browser das Modell herunter (ca. 163 MB).</p>

    </>
  )
}
