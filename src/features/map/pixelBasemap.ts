import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import { setWorkerUrl, type FilterSpecification, type LayerSpecification, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

setWorkerUrl(workerUrl)

const source = 'openmaptiles'
const localRoad: FilterSpecification = ['match', ['get', 'class'], ['minor', 'service', 'tertiary'], true, false]
const majorRoad: FilterSpecification = ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false]

const layers: LayerSpecification[] = [
  { id: 'ground', type: 'background', paint: { 'background-color': '#827d58' } },
  { id: 'landcover', type: 'fill', source, 'source-layer': 'landcover',
    filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false],
    paint: { 'fill-color': '#657d47', 'fill-antialias': false } },
  { id: 'parks', type: 'fill', source, 'source-layer': 'park',
    paint: { 'fill-color': '#68874b', 'fill-outline-color': '#4c683c' } },
  { id: 'water', type: 'fill', source, 'source-layer': 'water',
    paint: { 'fill-color': '#589d93', 'fill-outline-color': '#426d67' } },
  { id: 'plazas', type: 'fill', source, 'source-layer': 'transportation', minzoom: 14,
    filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['match', ['get', 'class'], ['path', 'minor', 'service'], true, false]],
    paint: { 'fill-color': '#ad956a', 'fill-antialias': false } },
  { id: 'footpaths', type: 'line', source, 'source-layer': 'transportation', minzoom: 14,
    filter: ['match', ['get', 'class'], ['path', 'track'], true, false],
    paint: { 'line-color': '#b9a170', 'line-width': 2.5 } },
  { id: 'local-road-edge', type: 'line', source, 'source-layer': 'transportation', minzoom: 12, filter: localRoad,
    paint: { 'line-color': '#625640', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.8, 16, 8, 20, 22] } },
  { id: 'local-roads', type: 'line', source, 'source-layer': 'transportation', minzoom: 12, filter: localRoad,
    paint: { 'line-color': '#c8ac74', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 5, 20, 19] } },
  { id: 'major-road-edge', type: 'line', source, 'source-layer': 'transportation', filter: majorRoad,
    paint: { 'line-color': '#665941', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4.7, 16, 12, 20, 30] } },
  { id: 'major-roads', type: 'line', source, 'source-layer': 'transportation', filter: majorRoad,
    paint: { 'line-color': '#e0c58f', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.7, 16, 8, 20, 26] } },
  { id: 'building-shadows', type: 'fill', source, 'source-layer': 'building', minzoom: 14,
    paint: { 'fill-color': '#444c37', 'fill-opacity': 0.78, 'fill-translate': [3, 4], 'fill-antialias': false } },
  { id: 'buildings', type: 'fill', source, 'source-layer': 'building', minzoom: 14,
    paint: {
      'fill-color': ['interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'render_height']], 10],
        0, '#886d51', 8, '#ab7f56', 14, '#b47754', 24, '#bc8865', 44, '#e1bc84'],
      'fill-outline-color': '#674e3d',
    } },
]

const style: StyleSpecification = {
  version: 8,
  name: 'Aachen · Pixel-Art',
  sources: { [source]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers,
}

export function createPixelBasemap() {
  const context = document.createElement('canvas').getContext('webgl2')
  if (!context) throw new Error('WebGL 2 is unavailable')
  context.getExtension('WEBGL_lose_context')?.loseContext()
  return maplibreGL({
    style,
    attributionControl: {
      customAttribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> · © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
    pixelRatio: 1 / 3,
    canvasContextAttributes: { antialias: false },
  })
}
