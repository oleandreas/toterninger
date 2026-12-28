import { describe, it, expect } from 'vitest'
import { computeTotals, computeWinners } from '../../src/flip7/useFlip7'

const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]

describe('flip7 scoring', () => {
  it('sums rounds and treats rounds before a player joined as 0', () => {
    expect(computeTotals(players, [{ a: 10 }, { a: 5, b: 20 }])).toEqual({ a: 15, b: 20 })
  })

  it('finds the winner, ties, and no winner', () => {
    expect(computeWinners(players, { a: 200, b: 210 }, 200)).toEqual([players[1]])
    expect(computeWinners(players, { a: 210, b: 210 }, 200)).toEqual(players)
    expect(computeWinners(players, { a: 199, b: 0 }, 200)).toEqual([])
    expect(computeWinners([], {}, 200)).toEqual([])
  })
})
