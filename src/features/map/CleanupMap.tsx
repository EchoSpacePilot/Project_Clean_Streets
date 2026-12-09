import { useEffect, useRef, useState } from 'react'
import { circleMarker, divIcon, featureGroup, layerGroup, map, marker, tileLayer, type CircleMarker, type Layer, type Map as LeafletMap } from 'leaflet'
import type { CleanupPin } from '../../lib/supabase/models'
import { statusLabel } from '../cleanups/api'
import { aachenExampleColor, type AachenExample } from './aachenExamples'
import 'leaflet/dist/leaflet.css'

export type Point = { latitude: number; longitude: number }
export type Basemap = 'street' | 'pixel'
const center: Point = { latitude: 50.7753, longitude: 6.0839 }
export const pinColors = { open: '#9a4115', pending_review: '#5d4dab', changes_requested: '#7d5271', approved: '#207348', rejected: '#60666c' }
const noExamples: AachenExample[] = []

const landmarks = [
  { name: 'Rathaus', coordinate: [50.776072, 6.083771], anchor: [-9, 20] },
  { name: 'Aachener Dom', coordinate: [50.774752, 6.083959], anchor: [99, -10] },
  { name: 'Elisenbrunnen', coordinate: [50.774106, 6.086911], anchor: [-9, -8] },
] satisfies { name: string; coordinate: [number, number]; anchor: [number, number] }[]

export function CleanupMap({ pins, examples = noExamples, position, selected, onPick, onSelect, basemap = 'street', initialZoom = 13 }: {
  pins: CleanupPin[]
  examples?: AachenExample[]
  position?: Point
  selected?: CleanupPin
  onPick?: (point: Point) => void
  onSelect?: (pin: CleanupPin) => void
  basemap?: Basemap
  initialZoom?: number
}) {
  const container = useRef<HTMLDivElement>(null)
  const instance = useRef<LeafletMap | null>(null)
  const [pixelUnavailable, setPixelUnavailable] = useState(false)

  useEffect(() => {
    if (!container.current) return
    const current = map(container.current, { scrollWheelZoom: false, maxZoom: 19 })
      .setView([center.latitude, center.longitude], initialZoom)
    instance.current = current
    return () => { current.remove(); instance.current = null }
  }, [initialZoom])

  useEffect(() => {
    const current = instance.current
    if (!current) return
    const street = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
    setPixelUnavailable(false)
    if (basemap === 'street') {
      street.addTo(current)
      return () => { street.remove() }
    }

    let active = true
    let pixel: Layer | undefined
    const labels = layerGroup(landmarks.map(({ name, coordinate, anchor }) => {
      const text = document.createElement('span')
      text.textContent = name
      return marker(coordinate, {
        interactive: false, keyboard: false,
        icon: divIcon({ className: 'pixel-map-label', html: text, iconAnchor: anchor, iconSize: [0, 0] }),
      })
    }))
    const updateLabels = () => {
      if (current.getZoom() >= 15) labels.addTo(current)
      else labels.remove()
    }
    const fallback = () => {
      if (!active) return
      pixel?.remove()
      current.off('zoomend', updateLabels)
      labels.remove()
      street.addTo(current)
      setPixelUnavailable(true)
    }
    import('./pixelBasemap').then(({ createPixelBasemap }) => {
      if (!active) return
      const layer = createPixelBasemap()
      pixel = layer
      layer.addTo(current)
      const renderer = layer.getMaplibreMap()
      const initialError = () => { fallback() }
      renderer.once('error', initialError)
      renderer.once('idle', () => {
        if (!active) return
        renderer.off('error', initialError)
        current.on('zoomend', updateLabels)
        updateLabels()
      })
    }).catch(fallback)

    return () => {
      active = false
      current.off('zoomend', updateLabels)
      labels.remove()
      pixel?.remove()
      street.remove()
    }
  }, [basemap, initialZoom])

  useEffect(() => {
    const current = instance.current
    if (!current || !examples.length) return
    const markers = featureGroup().addTo(current)
    const locations = new Map<string, AachenExample[]>()
    for (const example of examples) {
      const key = `${example.latitude},${example.longitude}`
      const location = locations.get(key)
      if (location) location.push(example)
      else locations.set(key, [example])
    }

    for (const location of locations.values()) {
      const [{ latitude, longitude }] = location
      const heading = document.createElement('strong')
      heading.textContent = 'Beispiele aus dem Aachener Mängelmelder'
      const items = document.createElement('ul')
      for (const example of location) {
        const item = document.createElement('li')
        item.textContent = example.description
        items.append(item)
      }
      const popup = document.createElement('div')
      popup.append(heading, items)
      circleMarker([latitude, longitude], {
        radius: 11, color: aachenExampleColor, weight: 3, fillColor: '#cee9f8', fillOpacity: 0.75,
      }).addTo(markers).bindPopup(popup, { maxHeight: 230 })
    }
    markers.bringToBack()
    return () => { markers.remove() }
  }, [examples, initialZoom])

  useEffect(() => {
    const current = instance.current
    if (!current) return
    const markers = layerGroup().addTo(current)
    let selectedMarker: CircleMarker | undefined
    for (const pin of pins) {
      const active = pin.id === selected?.id
      const marker = circleMarker([pin.latitude, pin.longitude], {
        radius: active ? 12 : 8, color: active ? '#172d24' : '#fff', weight: active ? 3 : 2,
        fillColor: pinColors[pin.status], fillOpacity: 1,
      }).addTo(markers).bindTooltip(statusLabel[pin.status])
      if (active) selectedMarker = marker
      if (onSelect) marker.on('click', () => onSelect(pin))
    }
    selectedMarker?.bringToFront()
    return () => { markers.remove() }
  }, [pins, selected?.id, onSelect, initialZoom])

  useEffect(() => {
    if (selected) instance.current?.panInside([selected.latitude, selected.longitude], { padding: [24, 24] })
  }, [selected, initialZoom])

  useEffect(() => {
    const current = instance.current
    if (!current || !position) return
    const marker = circleMarker([position.latitude, position.longitude], {
      radius: 11, color: '#172d24', fillColor: '#dcff8a', fillOpacity: 1, interactive: false,
    }).addTo(current)
    if (!current.getBounds().contains(marker.getLatLng())) current.panTo(marker.getLatLng())
    return () => { marker.remove() }
  }, [position, initialZoom])

  useEffect(() => {
    const current = instance.current
    if (!current || !onPick) return
    const handleClick = ({ latlng }: { latlng: { lat: number; lng: number } }) => {
      onPick({ latitude: latlng.lat, longitude: latlng.lng })
    }
    current.on('click', handleClick)
    return () => { current.off('click', handleClick) }
  }, [onPick, initialZoom])

  return <>
    <div ref={container}
      className={basemap === 'pixel' && !pixelUnavailable ? 'cleanup-map cleanup-map--pixel' : 'cleanup-map'}
      aria-label="Karte der Aufräumaktionen" />
    {basemap === 'pixel' && pixelUnavailable && <p className="status" role="status">Pixel-Art ist gerade nicht verfügbar. Der Stadtplan wird angezeigt.</p>}
  </>
}
