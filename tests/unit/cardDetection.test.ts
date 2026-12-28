import { describe, it, expect } from 'vitest'
import { CARD_CLASSES, bestCards, cropSquare, decodeDetections, toHand } from '../../src/flip7/cardDetection'

const GRID = 80
const cells = GRID * GRID

function output(peaks: { card: typeof CARD_CLASSES[number]; col: number; row: number; score: number }[]) {
  const out = new Float32Array((CARD_CLASSES.length + 2) * cells)
  for (const p of peaks) {
    const i = p.row * GRID + p.col
    out[CARD_CLASSES.indexOf(p.card) * cells + i] = p.score
    out[CARD_CLASSES.length * cells + i] = 1
    out[(CARD_CLASSES.length + 1) * cells + i] = 1.5
  }
  return out
}

describe('decodeDetections', () => {
  it('keeps the strongest hit per card and drops weak ones', () => {
    const found = decodeDetections(output([
      { card: '7', col: 10, row: 10, score: 0.9 },
      { card: '1', col: 11, row: 10, score: 0.6 },
      { card: '+4', col: 20, row: 10, score: 0.8 },
      { card: '3', col: 40, row: 40, score: 0.2 },
    ]))
    expect(found.map(d => d.card)).toEqual(['7', '+4'])
    expect(found[0]).toMatchObject({ x: 84, y: 84, width: 64, height: 96 })
  })
})

describe('cropSquare', () => {
  it('maps a card back to the full-resolution photo with a margin', () => {
    const card = { card: '7', score: 1, x: 100, y: 200, width: 60, height: 100 } as const
    expect(cropSquare(card, 0.25)).toEqual({ left: 170, top: 570, size: 460 })
  })
})

describe('bestCards', () => {
  it('picks the most likely card in each row', () => {
    const n = CARD_CLASSES.length
    const out = new Float32Array(n * 2)
    out[CARD_CLASSES.indexOf('+8')] = 0.75
    out[CARD_CLASSES.indexOf('+6')] = 0.25
    out[n + CARD_CLASSES.indexOf('x2')] = 0.5
    expect(bestCards(out)).toEqual([{ card: '+8', score: 0.75 }, { card: 'x2', score: 0.5 }])
  })
})

describe('toHand', () => {
  it('splits cards by type and ignores action cards', () => {
    expect(toHand(['12', '0', '+10', 'x2', 'freeze', 'second'])).toEqual({
      numbers: [0, 12], bonuses: [10], x2: true, duplicates: [],
    })
  })

  it('reports duplicate number cards', () => {
    expect(toHand(['5', '8', '5']).duplicates).toEqual([5])
  })
})
