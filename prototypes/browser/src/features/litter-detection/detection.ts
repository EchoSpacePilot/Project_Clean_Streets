import type { ImageAssessment } from '../cleanups/assessment'

export const categories = [
  'Plastik', 'Glas', 'Metall', 'Papier/Pappe', 'Zigarettenstummel',
  'Sonstiges', 'Unklar',
] as const

export type Category = typeof categories[number]

export const prompts: Record<Category, readonly string[]> = {
  Plastik: ['a photo of a plastic bottle', 'a photo of a plastic bag', 'a photo of a plastic wrapper'],
  Glas: ['a photo of a glass bottle', 'a photo of broken glass'],
  Metall: ['a photo of a soda can', 'a photo of a tin can'],
  'Papier/Pappe': ['a photo of crumpled paper', 'a photo of a cardboard box', 'a photo of a paper cup'],
  Zigarettenstummel: ['a photo of a cigarette butt'],
  Sonstiges: ['a photo of a banana peel', 'a photo of a used face mask'],
  Unklar: [],
}

export const imageSize = 960

export type Box = { left: number; top: number; right: number; bottom: number }
export type Finding = { id: number; category: Category; score: number; box: Box }
export type ImageFeatures = { fingerprint: string; values: number[] }
export type DetectedFinding = Finding & { features: ImageFeatures; learned?: boolean }
export type DetectRequest = { pixels: ArrayBuffer; imageBounds: Box; useTraining?: boolean; assessHandling?: boolean }
export type DetectResponse =
  | { type: 'loading'; percent: number | null }
  | { type: 'analyzing' }
  | { type: 'result'; findings: DetectedFinding[]; imageAssessment: ImageAssessment }
  | { type: 'error' }

export function toPhotoBox(box: Box, image: Box): Box {
  const clamp = (value: number) => Math.min(1, Math.max(0, value))
  const width = image.right - image.left
  const height = image.bottom - image.top
  return {
    left: clamp((box.left - image.left) / width),
    top: clamp((box.top - image.top) / height),
    right: clamp((box.right - image.left) / width),
    bottom: clamp((box.bottom - image.top) / height),
  }
}

function area(box: Box) {
  return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top)
}

export function selectFindings(detections: Omit<Finding, 'id'>[]): Finding[] {
  const findings: Finding[] = []
  for (const detection of detections.slice().sort((a, b) => b.score - a.score)) {
    const box = detection.box
    const boxArea = area(box)
    if (!boxArea) continue
    const duplicates = findings.some(({ box: prior }) => {
      const overlap = area({
        left: Math.max(box.left, prior.left),
        top: Math.max(box.top, prior.top),
        right: Math.min(box.right, prior.right),
        bottom: Math.min(box.bottom, prior.bottom),
      })
      return overlap / (boxArea + area(prior) - overlap) >= 0.5
    })
    if (!duplicates) findings.push({ ...detection, id: findings.length + 1 })
  }
  return findings
}
