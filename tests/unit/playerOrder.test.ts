import { describe, it, expect } from 'vitest'
import { moveItem, turnIndexAfterEdit } from '../../src/playerOrder'

const list = (ids: string) => [...ids].map(id => ({ id }))

describe('moveItem', () => {
  it('moves up and down and ignores moves past the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], -1, 1)).toEqual(['a', 'b'])
  })
})

describe('turnIndexAfterEdit', () => {
  it('follows the current player when the order changes', () => {
    expect(turnIndexAfterEdit(list('abc'), 1, list('cabd'))).toBe(2)
  })

  it('passes the turn to the next remaining player when the current one leaves', () => {
    expect(turnIndexAfterEdit(list('abc'), 1, list('ac'))).toBe(1)
    expect(turnIndexAfterEdit(list('abc'), 2, list('ab'))).toBe(0)
  })

  it('starts at the first player for a new game', () => {
    expect(turnIndexAfterEdit([], 0, list('ab'))).toBe(0)
  })
})
