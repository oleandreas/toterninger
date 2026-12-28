import { computed, onScopeDispose, ref } from 'vue'
import { deleteField, doc, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { getPlayerId } from '../composables/usePlayerId'
import { generateSessionId } from '../router'
import {
  LAST, canLock, closedColors, emptySheet, isFinished, nextToAnswer, playersToAsk, withCross, withoutLastCross,
  type Color, type Locks, type Sheet,
} from './qwixx'

export interface QwixxPlayer {
  id: string
  name: string
}

export interface QwixxSession {
  hostId: string
  createdAt: number
  status: 'playing' | 'ended'
  players: QwixxPlayer[] // table order
  claims: Record<string, string>
  sheets: Record<string, Sheet>
  locks: Locks
}

/** An error whose message can be shown to the player as is. */
export class QwixxError extends Error {}

const LAST_SESSION_KEY = 'toterninger-qwixx-session'
export const lastQwixxSession = () => localStorage.getItem(LAST_SESSION_KEY)
export const forgetQwixxSession = () => localStorage.removeItem(LAST_SESSION_KEY)

const sessionRef = (id: string) => doc(db, 'qwixx', id)

const freshSheets = (players: readonly QwixxPlayer[]) =>
  Object.fromEntries(players.map(p => [p.id, emptySheet()]))

export async function createQwixxSession(names: readonly string[], hostId = getPlayerId()) {
  const players = names.map((name, i) => ({ id: `p${i}`, name }))
  const session: QwixxSession = {
    hostId,
    createdAt: Date.now(),
    status: 'playing',
    players,
    claims: {},
    sheets: freshSheets(players),
    locks: {},
  }
  const id = generateSessionId()
  await setDoc(sessionRef(id), session)
  localStorage.setItem(LAST_SESSION_KEY, id)
  return id
}

export function useQwixxSession(sessionId: string, deviceId = getPlayerId()) {
  const session = ref<QwixxSession | null>(null)
  const loading = ref(true)
  const error = ref<string | null>(null)

  const stop = onSnapshot(sessionRef(sessionId), snap => {
    loading.value = false
    session.value = snap.exists() ? snap.data() as QwixxSession : null
    error.value = snap.exists() ? null : 'Fant ikke spillet. Be om en ny QR-kode.'
  }, () => {
    loading.value = false
    error.value = 'Fikk ikke kontakt med spillet. Last siden på nytt.'
  })
  onScopeDispose(stop, true)

  const isHost = computed(() => session.value?.hostId === deviceId)
  const me = computed(() => session.value?.players.find(p => session.value!.claims[p.id] === deviceId) ?? null)
  const sheet = computed(() => me.value ? session.value!.sheets[me.value.id] : null)
  const closed = computed(() => closedColors(session.value?.locks ?? {}))
  const finished = computed(() => !!session.value && isFinished(Object.values(session.value.sheets), closed.value))

  async function change(edit: (current: QwixxSession) => Record<string, unknown>) {
    await runTransaction(db, async tx => {
      const snap = await tx.get(sessionRef(sessionId))
      if (!snap.exists()) throw new QwixxError('Fant ikke spillet.')
      tx.update(sessionRef(sessionId), edit(snap.data() as QwixxSession))
    })
  }

  function myId() {
    if (!me.value) throw new QwixxError('Velg navnet ditt først.')
    return me.value.id
  }

  async function claim(playerId: string) {
    await change(({ claims }) => {
      if (claims[playerId] && claims[playerId] !== deviceId) throw new QwixxError('Navnet er allerede tatt.')
      const changes: Record<string, unknown> = { [`claims.${playerId}`]: deviceId }
      for (const [id, owner] of Object.entries(claims)) {
        if (owner === deviceId && id !== playerId) changes[`claims.${id}`] = deleteField()
      }
      return changes
    })
    localStorage.setItem(LAST_SESSION_KEY, sessionId)
  }

  const disconnect = (playerId: string) =>
    updateDoc(sessionRef(sessionId), { [`claims.${playerId}`]: deleteField() })

  const saveSheet = (next: Sheet) => updateDoc(sessionRef(sessionId), { [`sheets.${myId()}`]: next })

  /** `othersMayLock`: locked with the white dice, so everyone with enough crosses may lock too. */
  async function lockRow(color: Color, othersMayLock: boolean) {
    const id = myId()
    await change(({ players, claims, sheets, locks }) => {
      if (locks[color]) throw new QwixxError('Raden er allerede låst av en annen spiller.')
      if (!canLock(sheets[id], color)) throw new QwixxError('Du må ha minst fem kryss for å låse raden.')
      const ask = othersMayLock ? playersToAsk(players.map(p => p.id), id, color, sheets, claims) : []
      return {
        [`sheets.${id}`]: withCross(sheets[id], color, LAST),
        [`locks.${color}`]: { by: id, ask, answers: {} },
      }
    })
  }

  /** Answers for the player whose turn it is; `playerId` guards against answering for the next one. */
  async function answerLock(color: Color, playerId: string, answer: 'lock' | 'pass') {
    await change(({ sheets, locks }) => {
      const lock = locks[color]
      if (!lock || nextToAnswer(lock) !== playerId) throw new QwixxError('Spørsmålet er allerede besvart.')
      const changes: Record<string, unknown> = { [`locks.${color}.answers.${playerId}`]: answer }
      if (answer === 'lock') changes[`sheets.${playerId}`] = withCross(sheets[playerId], color, LAST)
      return changes
    })
  }

  /** Takes back my own lock. The row stays closed if someone else locked it too. */
  async function undoLock(color: Color) {
    const id = myId()
    await change(({ sheets, locks }) => {
      const changes: Record<string, unknown> = { [`sheets.${id}`]: withoutLastCross(sheets[id], color) }
      const lock = locks[color]
      if (!lock) return changes
      if (lock.by !== id) {
        changes[`locks.${color}.answers.${id}`] = 'pass'
        return changes
      }
      const other = lock.ask.find(p => p !== id && lock.answers[p] === 'lock')
      if (other) changes[`locks.${color}.by`] = other
      else changes[`locks.${color}`] = deleteField()
      return changes
    })
  }

  const newGame = () => change(({ players }) => ({ sheets: freshSheets(players), locks: {}, status: 'playing' }))

  const end = () => updateDoc(sessionRef(sessionId), { status: 'ended' })

  return {
    session, loading, error, isHost, me, sheet, closed, finished,
    claim, disconnect, saveSheet, lockRow, answerLock, undoLock, newGame, end, stop,
  }
}
