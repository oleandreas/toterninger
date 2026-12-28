import { describe, expect, it } from 'vitest'
import {
  canCross, canLock, closedColors, emptySheet, isFinished, nextToAnswer, playersToAsk, rowPoints, totalPoints, type RowLock,
} from '../../src/qwixx/qwixx'

const five = { ...emptySheet(), red: [0, 1, 2, 3, 4] }

describe('qwixx', () => {
  it('scores the example in the rule book', () => {
    const sheet = { red: [0, 1, 4, 6], yellow: [1, 3, 6], green: [1, 2, 7, 8, 9, 10], blue: [0, 2, 3, 4, 5, 7, 8, 9], fails: 2 }
    expect(['red', 'yellow', 'green', 'blue'].map(c => rowPoints(sheet, c as 'red'))).toEqual([10, 6, 28, 36])
    expect(totalPoints(sheet)).toBe(70)
  })

  it('only crosses to the right, and needs five crosses for the last number', () => {
    const sheet = { ...emptySheet(), red: [3, 5] }
    expect(canCross(sheet, 'red', 4)).toBe(false)
    expect(canCross(sheet, 'red', 6)).toBe(true)
    expect(canCross(sheet, 'red', 10)).toBe(false)
    expect(canCross(five, 'red', 10)).toBe(true)
    expect(canLock({ ...five, red: [...five.red, 10] }, 'red')).toBe(false)
  })

  it('asks connected players with enough crosses, round the table from the locker', () => {
    const sheets = { a: five, b: emptySheet(), c: five, d: five, e: five }
    expect(playersToAsk(['a', 'b', 'c', 'd', 'e'], 'c', 'red', sheets, { a: '1', b: '1', c: '1', e: '1' })).toEqual(['e', 'a'])
  })

  it('closes a row when everyone has answered, and ends on two rows or four misses', () => {
    const lock: RowLock = { by: 'a', ask: ['b', 'c'], answers: { b: 'pass' } }
    expect(nextToAnswer(lock)).toBe('c')
    expect(closedColors({ red: lock })).toEqual([])
    expect(closedColors({ red: { ...lock, answers: { b: 'pass', c: 'lock' } } })).toEqual(['red'])
    expect(isFinished([five], ['red'])).toBe(false)
    expect(isFinished([five], ['red', 'blue'])).toBe(true)
    expect(isFinished([five, { ...five, fails: 4 }], [])).toBe(true)
  })
})
