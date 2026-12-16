import { useEffect, useRef } from 'react'
import { circleMarker, featureGroup, layerGroup, map, tileLayer, type CircleMarker, type Map as LeafletMap } from 'leaflet'
import type { CleanupPin } from '../../lib/supabase/models'
import { statusLabel } from '../cleanups/api'
import { handlingLabel } from '../cleanups/assessment'
import { aachenExampleColor, type AachenExample } from './aachenExamples'
import 'leaflet/dist/leaflet.css'

export type Point = { latitude: number; longitude: number }
const center: Point = { latitude: 50.7753, longitude: 6.0839 }
export const pinColors = { open: '#9a4115', pending_review: '#5d4dab', changes_requested: '#7d5271', approved: '#207348', rejected: '#60666c' }
const noExamples: AachenExample[] = []

export function CleanupMap({ pins, examples = noExamples, position, selected, onPick, onSelect }: {
  pins: CleanupPin[]
  examples?: AachenExample[]
  position?: Point
  selected?: CleanupPin
  onPick?: (point: Point) => void
  onSelect?: (pin: CleanupPin) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const instance = useRef<LeafletMap | null>(null)

  useEffect(() => {
    if (!container.current) return
    const current = map(container.current, { scrollWheelZoom: false })
      .setView([center.latitude, center.longitude], 13)
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(current)
    instance.current = current
    return () => { current.remove(); instance.current = null }
  }, [])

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
  }, [examples])

  useEffect(() => {
    const current = instance.current
    if (!current) return
    const markers = layerGroup().addTo(current)
    let selectedMarker: CircleMarker | undefined
    for (const pin of pins) {
      const active = pin.id === selected?.id
      const marker = circleMarker([pin.latitude, pin.longitude], {
        radius: active ? 12 : 8, color: active ? '#172d24' : '#fff', weight: active ? 3 : 2,
        fillColor: pin.handling_level === 'specialist' ? '#803448' : pinColors[pin.status], fillOpacity: 1,
      }).addTo(markers).bindTooltip(handlingLabel(pin.handling_level) ?? statusLabel[pin.status])
      if (active) selectedMarker = marker
      if (onSelect) marker.on('click', () => onSelect(pin))
    }
    selectedMarker?.bringToFront()
    return () => { markers.remove() }
  }, [pins, selected?.id, onSelect])

  useEffect(() => {
    if (selected) instance.current?.panInside([selected.latitude, selected.longitude], { padding: [24, 24] })
  }, [selected])

  useEffect(() => {
    const current = instance.current
    if (!current || !position) return
    const marker = circleMarker([position.latitude, position.longitude], {
      radius: 11, color: '#172d24', fillColor: '#dcff8a', fillOpacity: 1, interactive: false,
    }).addTo(current)
    if (!current.getBounds().contains(marker.getLatLng())) current.panTo(marker.getLatLng())
    return () => { marker.remove() }
  }, [position])

  useEffect(() => {
    const current = instance.current
    if (!current || !onPick) return
    const handleClick = ({ latlng }: { latlng: { lat: number; lng: number } }) => {
      onPick({ latitude: latlng.lat, longitude: latlng.lng })
    }
    current.on('click', handleClick)
    return () => { current.off('click', handleClick) }
  }, [onPick])

  return <div ref={container} className="cleanup-map" aria-label="Karte der Aufräumaktionen" />
}
