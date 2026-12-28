import { describe, expect, it, vi } from 'vitest'
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../src/firebase'
import { emptySheet } from '../../src/qwixx/qwixx'
import { createQwixxSession, useQwixxSession } from '../../src/qwixx/qwixxSession'

const until = (fn: () => void) => vi.waitFor(fn, { timeout: 8000, interval: 50 })
const five = () => ({ ...emptySheet(), red: [0, 1, 2, 3, 4] })

async function table(count: number) {
  const names = ['Anne', 'Bjørn', 'Cato', 'Dina'].slice(0, count)
  const id = await createQwixxSession(names, 'dev0')
  const devices = names.map((_, i) => useQwixxSession(id, `dev${i}`))
  await until(() => devices.forEach(d => expect(d.session.value).toBeTruthy()))
  await Promise.all(devices.map((d, i) => d.claim(`p${i}`)))
  await until(() => devices.forEach((d, i) => expect(d.me.value?.id).toBe(`p${i}`)))
  return { id, devices, stop: () => devices.forEach(d => d.stop()) }
}

describe('qwixx linked game', () => {
  it('asks round the table when a row is locked with the white dice', async () => {
    const { devices: [a, b, c, d], stop } = await table(4)
    await Promise.all([a.saveSheet(five()), b.saveSheet(five()), d.saveSheet(five())])
    await until(() => expect(b.session.value!.sheets.p3.red).toHaveLength(5))
    await b.lockRow('red', true)
    await until(() => expect(c.session.value!.locks.red).toEqual({ by: 'p1', ask: ['p3', 'p0'], answers: {} }))
    expect(c.closed.value).toEqual([])

    await expect(a.answerLock('red', 'p0', 'lock')).rejects.toThrow('allerede besvart')
    await d.answerLock('red', 'p3', 'pass')
    await a.answerLock('red', 'p0', 'lock')
    await until(() => expect(c.closed.value).toEqual(['red']))
    expect(c.session.value!.sheets.p0.red).toContain(10)
    expect(c.session.value!.sheets.p3.red).not.toContain(10)

    await b.undoLock('red')
    await until(() => expect(c.session.value!.locks.red?.by).toBe('p0'))
    expect(c.closed.value).toEqual(['red'])
    await a.undoLock('red')
    await until(() => expect(c.session.value!.locks.red).toBeUndefined())
    stop()
  })

  it('a coloured die closes the row at once, and only one player can start the locking', async () => {
    const { devices: [a, b], stop } = await table(2)
    await Promise.all([a.saveSheet(five()), b.saveSheet(five())])
    await until(() => expect(a.session.value!.sheets.p1.red).toHaveLength(5))
    const results = await Promise.allSettled([a.lockRow('red', false), b.lockRow('red', false)])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    await until(() => expect(b.closed.value).toEqual(['red']))
    await a.newGame()
    await until(() => expect(b.session.value!.locks).toEqual({}))
    expect(b.sheet.value).toEqual(emptySheet())
    stop()
  })

  it('rules reject unknown fields, host takeover and delete', async () => {
    const { id, devices: [a], stop } = await table(1)
    const ref = doc(db, 'qwixx', id)
    await expect(setDoc(doc(db, 'qwixx', crypto.randomUUID()), { ...a.session.value!, sneaky: 1 })).rejects.toThrow(/permission/i)
    await expect(updateDoc(ref, { hostId: 'thief' })).rejects.toThrow(/permission/i)
    await expect(updateDoc(ref, { 'locks.pink': {} })).rejects.toThrow(/permission/i)
    await expect(deleteDoc(ref)).rejects.toThrow(/permission/i)
    stop()
  })
})
