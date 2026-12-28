import { BONUS_CARDS } from './useFlip7'

// Same order as CLASSES in the training script (see CLAUDE.md)
export const CARD_CLASSES = [
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
  '+2', '+4', '+6', '+8', '+10', 'x2', 'second', 'three', 'freeze',
] as const
export type Card = typeof CARD_CLASSES[number]

export const INPUT_SIZE = 640
export const READER_SIZE = 160
const CROP_MARGIN = 1.15
const STRIDE = 8
const GRID = INPUT_SIZE / STRIDE
const SIZE_SCALE = 64

export interface Detection {
  card: Card
  score: number
  x: number
  y: number
  width: number
  height: number
}

/** `output` is [classes + width + height, GRID, GRID]: one heatmap per card with a peak at its centre. */
export function decodeDetections(output: ArrayLike<number>, threshold = 0.4): Detection[] {
  const cells = GRID * GRID
  const best = new Float32Array(cells)
  const cls = new Uint8Array(cells)
  for (let c = 0; c < CARD_CLASSES.length; c++) {
    for (let i = 0; i < cells; i++) {
      const v = output[c * cells + i]
      if (v > best[i]) {
        best[i] = v
        cls[i] = c
      }
    }
  }

  const candidates: Detection[] = []
  for (let i = 0; i < cells; i++) {
    if (best[i] < threshold) continue
    candidates.push({
      card: CARD_CLASSES[cls[i]],
      score: best[i],
      x: (i % GRID + 0.5) * STRIDE,
      y: (Math.floor(i / GRID) + 0.5) * STRIDE,
      width: output[CARD_CLASSES.length * cells + i] * SIZE_SCALE,
      height: output[(CARD_CLASSES.length + 1) * cells + i] * SIZE_SCALE,
    })
  }
  candidates.sort((a, b) => b.score - a.score)

  const kept: Detection[] = []
  for (const c of candidates) {
    const overlaps = kept.some(k =>
      Math.abs(c.x - k.x) < 0.4 * Math.min(c.width, k.width) &&
      Math.abs(c.y - k.y) < 0.4 * Math.min(c.height, k.height))
    if (!overlaps) kept.push(c)
  }
  return kept
}

/** The square around a card in the original photo, which is `1 / scale` times the detector's input. */
export function cropSquare(d: Detection, scale: number) {
  const size = Math.max(1, Math.round(Math.max(d.width, d.height) * CROP_MARGIN / scale))
  return { left: d.x / scale - size / 2, top: d.y / scale - size / 2, size }
}

/** `output` holds one row of class probabilities per card. */
export function bestCards(output: ArrayLike<number>): { card: Card; score: number }[] {
  const n = CARD_CLASSES.length
  return Array.from({ length: output.length / n }, (_, row) => {
    let best = 0
    for (let c = 1; c < n; c++) if (output[row * n + c] > output[row * n + best]) best = c
    return { card: CARD_CLASSES[best], score: output[row * n + best] }
  })
}

export interface Hand {
  numbers: number[]
  bonuses: number[]
  x2: boolean
  duplicates: number[]
}

export function toHand(cards: readonly Card[]): Hand {
  const all = cards.filter(c => /^\d+$/.test(c)).map(Number)
  return {
    numbers: [...new Set(all)].sort((a, b) => a - b),
    bonuses: BONUS_CARDS.filter(b => cards.includes(`+${b}` as Card)),
    x2: cards.includes('x2'),
    duplicates: [...new Set(all.filter((n, i) => all.indexOf(n) !== i))],
  }
}
