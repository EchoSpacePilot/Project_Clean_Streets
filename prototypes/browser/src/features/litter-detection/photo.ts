import { imageSize, type DetectRequest } from './detection'

export async function preparePhoto(url: string): Promise<DetectRequest> {
  const image = new Image()
  image.src = url
  await image.decode()

  const scale = imageSize / Math.max(image.naturalWidth, image.naturalHeight)
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  const left = Math.floor((imageSize - width) / 2)
  const top = Math.floor((imageSize - height) / 2)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = imageSize
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  context.fillStyle = '#808080'
  context.fillRect(0, 0, imageSize, imageSize)
  context.drawImage(image, left, top, width, height)
  const pixels = context.getImageData(0, 0, imageSize, imageSize).data.buffer
  return {
    pixels,
    imageBounds: {
      left: left / imageSize,
      top: top / imageSize,
      right: (left + width) / imageSize,
      bottom: (top + height) / imageSize,
    },
  }
}
