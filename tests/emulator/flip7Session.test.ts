import { describe, it, expect, vi } from 'vitest'
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../src/firebase'
import { useFlip7Player, type Flip7Session } from '../../src/flip7/flip7Session'

const until = (fn: () => void) => vi.waitFor(fn, { timeout: 8000, interval: 50 })

const base = (): Flip7Session => ({
  hostId: 'gm', createdAt: Date.now(), status: 'playing',
  players: [{ id: '1a', name: 'Anne' }, { id: 'b', name: 'Bjørn' }],
  rounds: [], target: 200, roundKey: 'r1', claims: {}, entries: {},
})

async function create() {
  const id = crypto.randomUUID()
  await setDoc(doc(db, 'flip7', id), base())
  return id
}

describe('flip 7 player devices', () => {
  it('a name can only be claimed by one device', async () => {
    const id = await create()
    const [x, y] = [useFlip7Player(id, 'x'), useFlip7Player(id, 'y')]
    const results = await Promise.allSettled([x.claim('1a'), y.claim('1a')])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    await until(() => expect([x.me.value, y.me.value].filter(Boolean)).toHaveLength(1))
    x.stop(); y.stop()
  })

  it('simultaneous scores do not overwrite each other, and old rounds are ignored', async () => {
    const id = await create()
    const [x, y] = [useFlip7Player(id, 'x'), useFlip7Player(id, 'y')]
    await Promise.all([x.claim('1a'), y.claim('b')])
    await until(() => { expect(x.me.value?.name).toBe('Anne'); expect(y.me.value?.name).toBe('Bjørn') })
    await Promise.all([x.submit(12), y.submit(0)])
    await until(() => expect(x.ready.value).toEqual({ '1a': 12, b: 0 }))

    await x.withdraw()
    await until(() => expect(y.ready.value).toEqual({ b: 0 }))
    await updateDoc(doc(db, 'flip7', id), { roundKey: 'r2' })
    await until(() => expect(y.ready.value).toEqual({}))
    x.stop(); y.stop()
  })
})

describe('flip7 rules', () => {
  it('rejects unknown fields, host takeover and delete', async () => {
    const ref = doc(db, 'flip7', await create())
    await expect(setDoc(doc(db, 'flip7', crypto.randomUUID()), { ...base(), sneaky: 1 })).rejects.toThrow(/permission/i)
    await expect(updateDoc(ref, { sneaky: 1 })).rejects.toThrow(/permission/i)
    await expect(updateDoc(ref, { allowCamera: 'ja' })).rejects.toThrow(/permission/i)
    await updateDoc(ref, { allowCamera: false })
    await expect(updateDoc(ref, { hostId: 'thief' })).rejects.toThrow(/permission/i)
    await expect(deleteDoc(ref)).rejects.toThrow(/permission/i)
  })
})
