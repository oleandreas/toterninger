import { computed, onUnmounted, ref, watch } from 'vue'
import { deleteField, doc, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { getPlayerId } from '../composables/usePlayerId'
import { generateSessionId } from '../router'
import { DEFAULT_TARGET, useFlip7, type Player, type Round } from './useFlip7'

export interface Flip7Entry {
  roundKey: string
  score: number
}

/**
 * The GM's device owns everything except `claims` and `entries`. Those are maps keyed by
 * player id, so each phone only writes its own key and never overwrites anyone else.
 */
export interface Flip7Session {
  hostId: string
  createdAt: number
  status: 'waiting' | 'playing' | 'ended'
  players: Player[]
  rounds: Round[]
  target: number
  roundKey: string
  allowCamera?: boolean // missing in games shared before the setting existed
  claims: Record<string, string>
  entries: Record<string, Flip7Entry>
}

const sessionRef = (id: string) => doc(db, 'flip7', id)

export function readyScores(
  players: readonly Player[],
  entries: Record<string, Flip7Entry>,
  roundKey: string,
): Record<string, number> {
  const ready: Record<string, number> = {}
  for (const p of players) {
    const entry = entries[p.id]
    if (entry?.roundKey === roundKey) ready[p.id] = entry.score
  }
  return ready
}

export function useFlip7Host() {
  const { state } = useFlip7()
  const remote = ref<Flip7Session | null>(null)
  const error = ref<string | null>(null)
  let unsubscribe: (() => void) | null = null

  function ownedFields() {
    const { players, rounds, roundKey, allowCamera } = JSON.parse(JSON.stringify(state)) as typeof state
    return {
      players,
      rounds,
      roundKey,
      allowCamera,
      target: Number(state.target) || DEFAULT_TARGET,
      status: state.started ? 'playing' as const : 'waiting' as const,
    }
  }

  async function push() {
    if (!state.sessionId) return
    try {
      await updateDoc(sessionRef(state.sessionId), ownedFields())
      error.value = null
    } catch {
      error.value = 'Fikk ikke oppdatert spillerne sine enheter.'
    }
  }

  async function share() {
    if (state.sessionId) return
    error.value = null
    const id = generateSessionId()
    const session: Flip7Session = {
      hostId: getPlayerId(),
      createdAt: Date.now(),
      claims: {},
      entries: {},
      ...ownedFields(),
    }
    try {
      await setDoc(sessionRef(id), session)
      state.sessionId = id
    } catch {
      error.value = 'Fikk ikke opprettet delingen. Sjekk nettforbindelsen og prøv igjen.'
    }
  }

  async function disconnect(playerId: string) {
    if (!state.sessionId) return
    try {
      await updateDoc(sessionRef(state.sessionId), {
        [`claims.${playerId}`]: deleteField(),
        [`entries.${playerId}`]: deleteField(),
      })
    } catch {
      error.value = 'Fikk ikke koblet fra spilleren.'
    }
  }

  function stop() {
    unsubscribe?.()
    unsubscribe = null
    remote.value = null
  }

  watch(() => state.sessionId, (id, previous) => {
    stop()
    if (previous && !id) updateDoc(sessionRef(previous), { status: 'ended' }).catch(() => {})
    if (!id) return
    unsubscribe = onSnapshot(
      sessionRef(id),
      snap => { remote.value = snap.exists() ? snap.data() as Flip7Session : null },
      () => { error.value = 'Mistet kontakten med spillerne sine enheter. Last siden på nytt.' },
    )
    push()
  }, { immediate: true })

  watch(() => [state.players, state.rounds, state.target, state.started, state.roundKey, state.allowCamera], push, { deep: true })

  onUnmounted(stop)

  const claims = computed(() => remote.value?.claims ?? {})
  const ready = computed(() => readyScores(state.players, remote.value?.entries ?? {}, state.roundKey))

  return { claims, ready, error, share, disconnect }
}

export function useFlip7Player(sessionId: string, deviceId = getPlayerId()) {
  const session = ref<Flip7Session | null>(null)
  const loading = ref(true)
  const error = ref<string | null>(null)

  const unsubscribe = onSnapshot(sessionRef(sessionId), snap => {
    loading.value = false
    session.value = snap.exists() ? snap.data() as Flip7Session : null
    error.value = snap.exists() ? null : 'Fant ikke spillet. Be om en ny QR-kode.'
  }, () => {
    loading.value = false
    error.value = 'Fikk ikke kontakt med spillet. Last siden på nytt.'
  })

  const me = computed(() => {
    const s = session.value
    return s?.players.find(p => s.claims[p.id] === deviceId) ?? null
  })

  const ready = computed(() => {
    const s = session.value
    return s ? readyScores(s.players, s.entries, s.roundKey) : {}
  })

  async function claim(playerId: string) {
    await runTransaction(db, async tx => {
      const snap = await tx.get(sessionRef(sessionId))
      const claims = (snap.data() as Flip7Session | undefined)?.claims ?? {}
      if (claims[playerId] && claims[playerId] !== deviceId) throw new Error('Navnet er allerede tatt.')
      const changes: Record<string, unknown> = { [`claims.${playerId}`]: deviceId }
      for (const [id, owner] of Object.entries(claims)) {
        if (owner === deviceId && id !== playerId) changes[`claims.${id}`] = deleteField()
      }
      tx.update(sessionRef(sessionId), changes)
    })
  }

  async function release() {
    if (!me.value) return
    await updateDoc(sessionRef(sessionId), {
      [`claims.${me.value.id}`]: deleteField(),
      [`entries.${me.value.id}`]: deleteField(),
    })
  }

  async function submit(score: number) {
    if (!me.value || !session.value) return
    const entry: Flip7Entry = { roundKey: session.value.roundKey, score }
    await updateDoc(sessionRef(sessionId), { [`entries.${me.value.id}`]: entry })
  }

  async function withdraw() {
    if (!me.value) return
    await updateDoc(sessionRef(sessionId), { [`entries.${me.value.id}`]: deleteField() })
  }

  onUnmounted(unsubscribe)

  return { session, loading, error, me, ready, claim, release, submit, withdraw, stop: unsubscribe }
}
