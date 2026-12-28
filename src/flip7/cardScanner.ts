import type { InferenceSession } from 'onnxruntime-web'
import detectorUrl from './cards.onnx?url'
import readerUrl from './reader.onnx?url'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { CARD_CLASSES, INPUT_SIZE, READER_SIZE, bestCards, cropSquare, decodeDetections, type Detection } from './cardDetection'

interface Scanner {
  ort: typeof import('onnxruntime-web/wasm')
  detector: InferenceSession
  reader: InferenceSession
}

const PREVIEW_SIZE = 900

let loading: Promise<Scanner> | null = null

async function load(): Promise<Scanner> {
  const ort = await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmPaths = { wasm: wasmUrl }
  ort.env.wasm.numThreads = 1 // threads need cross-origin isolation, which GitHub Pages can't provide
  const [detectorModel, readerModel] = await Promise.all([detectorUrl, readerUrl].map(async url => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url}: ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }))
  const detector = await ort.InferenceSession.create(detectorModel)
  const reader = await ort.InferenceSession.create(readerModel)
  return { ort, detector, reader }
}

export function preloadScanner() {
  loading ??= load().catch(e => {
    loading = null
    throw e
  })
  return loading
}

function canvas(width: number, height: number) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  const ctx = el.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  return { el, ctx }
}

function shrink(source: HTMLCanvasElement | ImageBitmap, width: number) {
  let from = source
  // Halve step by step: one big downscale aliases and makes the small digits unreadable
  while (from.width > width * 2) {
    const half = canvas(Math.round(from.width / 2), Math.round(from.height / 2))
    half.ctx.drawImage(from, 0, 0, half.el.width, half.el.height)
    from = half.el
  }
  return from
}

function greyCanvas(size: number) {
  const c = canvas(size, size)
  c.ctx.fillStyle = 'rgb(114, 114, 114)'
  c.ctx.fillRect(0, 0, size, size)
  return c
}

function toTensorData(ctx: CanvasRenderingContext2D, size: number) {
  const { data } = ctx.getImageData(0, 0, size, size)
  const pixels = size * size
  const input = new Float32Array(3 * pixels)
  for (let i = 0; i < pixels; i++) {
    for (let c = 0; c < 3; c++) input[c * pixels + i] = data[i * 4 + c] / 255
  }
  return input
}

function toDetectorInput(image: ImageBitmap) {
  const scale = INPUT_SIZE / Math.max(image.width, image.height)
  const [w, h] = [Math.round(image.width * scale), Math.round(image.height * scale)]
  const { ctx } = greyCanvas(INPUT_SIZE)
  ctx.drawImage(shrink(image, w), 0, 0, w, h)
  return { input: toTensorData(ctx, INPUT_SIZE), scale }
}

function toReaderInput(image: ImageBitmap, detections: Detection[], scale: number) {
  const input = new Float32Array(detections.length * 3 * READER_SIZE * READER_SIZE)
  detections.forEach((d, i) => {
    const { left, top, size } = cropSquare(d, scale)
    const crop = greyCanvas(size)
    crop.ctx.drawImage(image, -left, -top)
    const { ctx } = canvas(READER_SIZE, READER_SIZE)
    ctx.drawImage(shrink(crop.el, READER_SIZE), 0, 0, READER_SIZE, READER_SIZE)
    input.set(toTensorData(ctx, READER_SIZE), i * 3 * READER_SIZE * READER_SIZE)
  })
  return input
}

export interface ScanResult {
  detections: Detection[]
  preview: string
}

function drawPreview(image: ImageBitmap, detections: Detection[], scale: number): string {
  if (!detections.length) return ''
  const margin = Math.max(...detections.map(d => Math.max(d.width, d.height))) / 2
  const left = Math.max(0, Math.min(...detections.map(d => d.x - d.width / 2)) - margin)
  const top = Math.max(0, Math.min(...detections.map(d => d.y - d.height / 2)) - margin)
  const right = Math.min(image.width * scale, Math.max(...detections.map(d => d.x + d.width / 2)) + margin)
  const bottom = Math.min(image.height * scale, Math.max(...detections.map(d => d.y + d.height / 2)) + margin)

  const zoom = PREVIEW_SIZE / Math.max(right - left, bottom - top)
  const { el, ctx } = canvas(Math.round((right - left) * zoom), Math.round((bottom - top) * zoom))
  ctx.drawImage(image, left / scale, top / scale, (right - left) / scale, (bottom - top) / scale, 0, 0, el.width, el.height)
  ctx.font = 'bold 26px sans-serif'
  ctx.lineWidth = 4
  for (const d of detections) {
    const [x, y] = [(d.x - d.width / 2 - left) * zoom, (d.y - d.height / 2 - top) * zoom]
    ctx.strokeStyle = '#00c2ff'
    ctx.strokeRect(x, y, d.width * zoom, d.height * zoom)
    const label = CARD_CLASSES.indexOf(d.card) <= CARD_CLASSES.indexOf('x2') ? d.card.replace('x', '×') : '–'
    ctx.fillStyle = '#00c2ff'
    ctx.fillRect(x, y, ctx.measureText(label).width + 14, 34)
    ctx.fillStyle = '#000'
    ctx.fillText(label, x + 7, y + 26)
  }
  return el.toDataURL('image/jpeg', 0.85)
}

/**
 * The detector finds the cards in a downscaled photo; the reader then identifies each card from a
 * crop of the full-resolution photo. Everything runs on the device; the photo is never uploaded.
 */
export async function scanCards(photo: Blob): Promise<ScanResult> {
  const [{ ort, detector, reader }, image] = await Promise.all([preloadScanner(), createImageBitmap(photo)])
  try {
    const { input, scale } = toDetectorInput(image)
    const found = await detector.run({ image: new ort.Tensor('float32', input, [1, 3, INPUT_SIZE, INPUT_SIZE]) })
    let detections = decodeDetections(found.output.data as Float32Array)
    if (detections.length) {
      const crops = new ort.Tensor('float32', toReaderInput(image, detections, scale), [detections.length, 3, READER_SIZE, READER_SIZE])
      const read = await reader.run({ image: crops })
      const cards = bestCards(read.output.data as Float32Array)
      detections = detections.map((d, i) => ({ ...d, ...cards[i] }))
    }
    return { detections, preview: drawPreview(image, detections, scale) }
  } finally {
    image.close()
  }
}
