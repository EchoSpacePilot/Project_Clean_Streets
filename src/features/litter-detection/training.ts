import { imageSize, type Box, type Category, type ImageFeatures } from './detection'

export const backgroundLabel = 'Kein Müll'
export type TrainingLabel = Category | typeof backgroundLabel
export type TrainingExample = ImageFeatures & { label: TrainingLabel; savedAt: number }

const cropSize = 32
const colorBins = 4
const gradientBins = 8

export async function extractFeatures(pixels: Uint8ClampedArray, box: Box, bounds: Box): Promise<ImageFeatures> {
  const width = (box.right - box.left) * (bounds.right - bounds.left)
  const height = (box.bottom - box.top) * (bounds.bottom - bounds.top)
  const left = bounds.left + box.left * (bounds.right - bounds.left)
  const top = bounds.top + box.top * (bounds.bottom - bounds.top)
  const crop = new Uint8Array(cropSize * cropSize * 3 + 1)
  const brightness = new Float32Array(cropSize * cropSize)
  const colors = new Array<number>(3 * colorBins).fill(0)
  const gradients = new Array<number>(4 * gradientBins).fill(0)
  const aspect = Math.atan2(width, height) / (Math.PI / 2)
  crop[crop.length - 1] = Math.round(aspect * 255)

  for (let y = 0; y < cropSize; y++) {
    const py = Math.min(imageSize - 1, Math.floor((top + (y + 0.5) * height / cropSize) * imageSize))
    for (let x = 0; x < cropSize; x++) {
      const px = Math.min(imageSize - 1, Math.floor((left + (x + 0.5) * width / cropSize) * imageSize))
      const input = (py * imageSize + px) * 4
      const index = y * cropSize + x
      brightness[index] = (pixels[input] * 0.299 + pixels[input + 1] * 0.587 + pixels[input + 2] * 0.114) / 255
      for (let channel = 0; channel < 3; channel++) {
        const value = pixels[input + channel]
        crop[index * 3 + channel] = value
        colors[channel * colorBins + Math.floor(value * colorBins / 256)]++
      }
    }
  }

  let totalGradient = 0
  for (let y = 1; y < cropSize - 1; y++) {
    for (let x = 1; x < cropSize - 1; x++) {
      const index = y * cropSize + x
      const dx = brightness[index + 1] - brightness[index - 1]
      const dy = brightness[index + cropSize] - brightness[index - cropSize]
      const magnitude = Math.hypot(dx, dy)
      const angle = (Math.atan2(dy, dx) + Math.PI) % Math.PI
      const bin = Math.floor(angle * gradientBins / Math.PI)
      const quadrant = Math.floor(y / (cropSize / 2)) * 2 + Math.floor(x / (cropSize / 2))
      gradients[quadrant * gradientBins + bin] += magnitude
      totalGradient += magnitude
    }
  }

  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', crop))
  return {
    fingerprint: Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join(''),
    values: [
      ...colors.map((value) => value / cropSize ** 2 / 3),
      ...gradients.map((value) => value / Math.max(totalGradient, 1)),
      aspect,
      Math.min(1, totalGradient / (cropSize - 2) ** 2),
    ],
  }
}

function featureDistance(a: number[], b: number[]) {
  const colorEnd = 3 * colorBins
  const gradientEnd = colorEnd + 4 * gradientBins
  let color = 0
  let gradient = 0
  for (let i = 0; i < colorEnd; i++) color += Math.abs(a[i] - b[i])
  for (let i = colorEnd; i < gradientEnd; i++) gradient += Math.abs(a[i] - b[i])
  return 0.25 * color + 0.2 * gradient
    + 0.1 * Math.abs(a[gradientEnd] - b[gradientEnd])
    + 0.1 * Math.abs(a[gradientEnd + 1] - b[gradientEnd + 1])
}

export function classifyCorrection(features: ImageFeatures, examples: TrainingExample[]): TrainingLabel | undefined {
  const exact = examples.find((example) => example.fingerprint === features.fingerprint)
  if (exact) return exact.label

  const neighbours = examples.filter((example) => example.values.length === features.values.length)
    .map((example) => ({ label: example.label, distance: featureDistance(features.values, example.values) }))
    .sort((a, b) => a.distance - b.distance)
  const closest = neighbours[0]
  if (!closest || closest.distance > 0.14) return undefined
  const competing = neighbours.find(({ label }) => label !== closest.label)
  if (competing && competing.distance - closest.distance < 0.035) return undefined
  if (closest.label === backgroundLabel && (closest.distance > 0.08 ||
    !neighbours.slice(1).some(({ label, distance }) => label === backgroundLabel && distance <= 0.08))) return undefined
  return closest.label
}
