import { env, pipeline, RawImage } from '@huggingface/transformers'
import {
  categories, imageSize, prompts, selectFindings, toPhotoBox,
  type DetectRequest, type DetectResponse,
} from './detection'
import { backgroundLabel, classifyCorrection, extractFeatures } from './training'
import { listTrainingExamples } from './trainingStore'

const worker = self as unknown as DedicatedWorkerGlobalScope
const labels = categories.flatMap((category) => prompts[category])
const categoryByLabel = new Map(
  categories.flatMap((category) => prompts[category].map((label) => [label, category] as const)),
)

env.allowLocalModels = false
if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1

const send = (message: DetectResponse) => worker.postMessage(message)

function loadDetector() {
  return pipeline('zero-shot-object-detection', 'onnx-community/owlv2-base-patch16-ONNX', {
    device: 'wasm',
    dtype: 'q8',
    progress_callback: (event) => {
      if (event.status === 'progress' && event.file.endsWith('.onnx')) {
        send({ type: 'loading', percent: Math.round(event.progress) })
      }
    },
  })
}

let detector: ReturnType<typeof loadDetector> | undefined

worker.onmessage = async ({ data }: MessageEvent<DetectRequest>) => {
  try {
    if (!detector) {
      send({ type: 'loading', percent: null })
      detector = loadDetector().catch((error: unknown) => {
        detector = undefined
        throw error
      })
    }

    const detect = await detector
    send({ type: 'analyzing' })
    const pixels = new Uint8ClampedArray(data.pixels)
    const image = new RawImage(pixels, imageSize, imageSize, 4)
    const examples = data.useTraining ? await listTrainingExamples().catch(() => []) : []
    const result = await detect(image, labels, { threshold: 0.25, percentage: true })
    const findings = selectFindings(result.flat().flatMap(({ label, score, box }) => {
      const category = categoryByLabel.get(label)
      if (!category) return []
      return [{
        category,
        score,
        box: toPhotoBox({
          left: box.xmin, top: box.ymin, right: box.xmax, bottom: box.ymax,
        }, data.imageBounds),
      }]
    }))
    const classified = await Promise.all(findings.map(async (finding) => {
      const features = await extractFeatures(pixels, finding.box, data.imageBounds)
      const label = classifyCorrection(features, examples)
      if (label === backgroundLabel) return []
      return [{ ...finding, features, category: label ?? finding.category, learned: Boolean(label && label !== finding.category) }]
    }))
    send({ type: 'result', findings: classified.flat().map((finding, index) => ({ ...finding, id: index + 1 })) })
  } catch (error) {
    console.error('Litter detection failed', error)
    send({ type: 'error' })
  }
}
