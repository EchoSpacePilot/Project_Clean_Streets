import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'

import { categories, type Category, type DetectResponse } from './detection'
import { preparePhoto } from './photo'
import { backgroundLabel, type TrainingLabel } from './training'
import { saveTrainingExamples } from './trainingStore'
import type { ImageAssessment } from '../cleanups/assessment'


type Photo = { name: string; url: string }
type Analysis = DetectResponse | { type: 'idle' | 'preparing' | 'invalid' }

export default function LitterDetection({ file, onCategoriesChange, autoAnalyze = false, onImageAssessment }: {
  file?: File
  onCategoriesChange?: (categories: Category[]) => void
  autoAnalyze?: boolean
  onImageAssessment?: (assessment: ImageAssessment | undefined) => void
}) {
  const [photo, setPhoto] = useState<Photo>()
  const [analysis, setAnalysis] = useState<Analysis>({ type: 'idle' })
  const [selected, setSelected] = useState<number>()
  const [corrections, setCorrections] = useState<Partial<Record<number, TrainingLabel>>>({})
  const [useTraining, setUseTraining] = useState(true)
  const [savingTraining, setSavingTraining] = useState(false)
  const [trainingStatus, setTrainingStatus] = useState('')
  const worker = useRef<Worker | undefined>(undefined)
  const active = useRef(true)
  const started = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const findings = useMemo(() => analysis.type === 'result' ? analysis.findings.flatMap((finding) => {
    const correction = corrections[finding.id]
    if (correction === backgroundLabel) return []
    return [correction ? { ...finding, category: correction, learned: false } : finding]
  }) : [], [analysis, corrections])
  const hasCorrections = Object.keys(corrections).length > 0
  const busy = savingTraining || ['preparing', 'loading', 'analyzing'].includes(analysis.type)

  useEffect(() => {
    return () => { if (photo) URL.revokeObjectURL(photo.url) }
  }, [photo])

  useEffect(() => {
    active.current = true
    return () => { active.current = false; worker.current?.terminate(); worker.current = undefined }
  }, [])

  useEffect(() => {
    if (file) setPhoto({ name: file.name, url: URL.createObjectURL(file) })
  }, [file])

  useEffect(() => {
    if (analysis.type === 'result') {
      onCategoriesChange?.([...new Set(findings.map(({ category }) => category))])
    }
  }, [analysis.type, findings, onCategoriesChange])

  useEffect(() => {
    const assessment = analysis.type === 'result' ? analysis.imageAssessment
      : analysis.type === 'invalid' || analysis.type === 'error' ? 'uncertain' : undefined
    onImageAssessment?.(assessment)
  }, [analysis, onImageAssessment])

  useEffect(() => {
    if (autoAnalyze && photo && !started.current) {
      started.current = true
      void analyze()
    }
  }, [autoAnalyze, photo])

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhoto({ name: file.name, url: URL.createObjectURL(file) })
    setSelected(undefined)
    setAnalysis({ type: 'idle' })
    setCorrections({})
    setTrainingStatus('')
  }

  async function analyze() {
    if (!photo || busy) return
    setCorrections({})
    setSelected(undefined)
    setTrainingStatus('')
    setAnalysis({ type: 'preparing' })
    let request
    try {
      request = await preparePhoto(photo.url)
    } catch {
      setAnalysis({ type: 'invalid' })
      return
    }
    if (!active.current) return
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
      worker.current.postMessage({ ...request, useTraining, assessHandling: Boolean(onImageAssessment) }, [request.pixels])
    } catch {
      setAnalysis({ type: 'error' })
    }
  }

  function correct(id: number, label: TrainingLabel) {
    if (analysis.type !== 'result') return
    const original = analysis.findings.find((finding) => finding.id === id)
    if (!original) return
    setTrainingStatus('')
    setCorrections((current) => {
      const updated = { ...current }
      if (label === original.category) delete updated[id]
      else updated[id] = label
      return updated
    })
  }

  async function saveCorrections() {
    if (analysis.type !== 'result' || busy || !hasCorrections) return
    const savedAt = Date.now()
    const examples = analysis.findings.flatMap(({ id, features }) => {
      const label = corrections[id]
      return label ? [{ ...features, label, savedAt }] : []
    })
    setSavingTraining(true)
    setTrainingStatus('')
    try {
      await saveTrainingExamples(examples)
      setAnalysis({ ...analysis, findings })
      setCorrections({})
      setTrainingStatus('Korrekturen gespeichert. Sie können bei ähnlichen Fundstücken die nächsten Vorschläge beeinflussen.')
    } catch {
      setTrainingStatus('Korrekturen konnten in diesem Browser nicht gespeichert werden. Versuche es erneut.')
    } finally {
      setSavingTraining(false)
    }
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
            {photo && (
              <button type="button" className="primary" disabled={busy || hasCorrections} onClick={analyze}>
                {analysis.type === 'result' ? 'Erneut analysieren' : analysis.type === 'error' ? 'Erneut versuchen' : 'Foto analysieren'}
              </button>
            )}
          </div>
          {photo && <label className="litter-training-option">
            <input type="checkbox" checked={useTraining} disabled={busy}
              onChange={(event) => setUseTraining(event.target.checked)} /> Gespeicherte Korrekturen anwenden
          </label>}
          {photo && <p className="filename">{photo.name}</p>}
        </section>
        <section className="results" aria-labelledby="results-title">
          <h2 id="results-title">Fundstücke</h2>
          <p className={analysis.type === 'error' || analysis.type === 'invalid' ? 'status error' : 'status'}
            role="status">{status() || 'Die Kategorien erscheinen nach der Analyse hier.'}</p>
          {findings.length > 0 && (
            <ul className="findings">
              {findings.map(({ id, category, learned }) => (
                <li key={id} className={id === selected ? 'selected' : undefined}>
                  <button className="badge" type="button" aria-label={`Fundstück ${id} im Foto hervorheben`}
                    aria-pressed={id === selected} onClick={() => setSelected(id)}>{id}</button>
                  <select aria-label={`Kategorie für Fundstück ${id}`} value={category} disabled={busy}
                    onChange={(event) => {
                      const value = event.target.value as Category
                      setSelected(id)
                      correct(id, value)
                    }}>
                    {categories.map((option) => <option key={option}>{option}</option>)}
                  </select>
                  <button className="remove" type="button" aria-label={`Fundstück ${id} als kein Müll markieren`} disabled={busy}
                    onClick={() => correct(id, backgroundLabel)}>Kein Müll</button>
                  {learned && <span className="litter-training-source">Aus lokaler Korrektur</span>}
                </li>
              ))}
            </ul>
          )}
          {hasCorrections && <div className="controls">
            <button type="button" className="primary" disabled={busy} onClick={saveCorrections}>
              {savingTraining ? 'Wird gespeichert …' : 'Korrekturen als Trainingsdaten speichern'}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={() => setCorrections({})}>
              Korrekturen zurücksetzen
            </button>
          </div>}
          {trainingStatus && <p className="status" role="status">{trainingStatus}</p>}
        </section>
      </div>
      <p className="privacy">Die Analyse läuft auf deinem Gerät. Beim ersten Start lädt der Browser das Modell herunter (ca. 163 MB). Für das Training speichert dieser Browser Bildmerkmale und korrigierte Kategorien.</p>

    </>
  )
}
