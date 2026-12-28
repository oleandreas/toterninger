<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FullscreenButton from '../components/FullscreenButton.vue'
import WakeLockToggle from '../components/WakeLockToggle.vue'
import QRCode from '../components/multiplayer/QRCode.vue'
import { useGameWakeLock } from '../composables/useWakeLock'
import { shareOrigin } from '../shareOrigin'
import LockNotice from './LockNotice.vue'
import ScoreSheet from './ScoreSheet.vue'
import { COLORS, COLOR_NAMES, nextToAnswer, totalPoints, type Color } from './qwixx'
import { QwixxError, forgetQwixxSession, useQwixxSession } from './qwixxSession'

const props = defineProps<{ sessionId: string }>()

useGameWakeLock()

const {
  session, loading, error, isHost, me, sheet, closed, finished,
  claim, disconnect, saveSheet, lockRow, answerLock, undoLock, newGame, end,
} = useQwixxSession(props.sessionId)

const url = computed(() => `${shareOrigin()}/qwixx/#/${props.sessionId}`)
const showShare = ref(false)
const locking = ref<Color | null>(null)
const busy = ref(false)
const actionError = ref<string | null>(null)

const ranking = computed(() =>
  (session.value?.players ?? [])
    .map(p => ({ ...p, points: totalPoints(session.value!.sheets[p.id]) }))
    .sort((a, b) => b.points - a.points),
)

const winners = computed(() => ranking.value.filter(p => p.points === ranking.value[0].points).map(p => p.name).join(' og '))

const seen = ref<Color[] | null>(null)

watch(session, (s) => {
  if (!s) return
  // Rows closed before this page was opened are old news
  seen.value = seen.value ? seen.value.filter(c => s.locks[c]) : [...closed.value]
})

const notice = computed<Color | null>(() => {
  const s = session.value
  if (!s || !me.value || s.status === 'ended') return null
  const open = COLORS.filter(c => s.locks[c] && !seen.value?.includes(c))
  const next = (c: Color) => nextToAnswer(s.locks[c]!)
  return open.find(c => next(c) === me.value!.id) ?? open.find(c => next(c)) ?? open[0] ?? null
})

const mustAnswer = computed(() => !!notice.value && nextToAnswer(session.value!.locks[notice.value]!) === me.value?.id)

watch([notice, mustAnswer], ([color]) => {
  if (!color) return
  locking.value = null
  if (session.value?.locks[color]?.by !== me.value?.id) navigator.vibrate?.([200, 100, 200])
})

async function run(action: () => Promise<unknown>) {
  busy.value = true
  actionError.value = null
  try {
    await action()
  } catch (e) {
    actionError.value = e instanceof QwixxError ? e.message : 'Det gikk ikke. Sjekk nettforbindelsen og prøv igjen.'
  } finally {
    busy.value = false
  }
}

async function onLock(othersMayLock: boolean) {
  const color = locking.value!
  locking.value = null
  await run(() => lockRow(color, othersMayLock))
}

function onUnlock(color: Color) {
  if (confirm(`Angre låsingen av ${COLOR_NAMES[color].toLowerCase()} rad?`)) run(() => undoLock(color))
}

function onNewGame() {
  if (confirm('Starte nytt spill med de samme spillerne? Alle ark blankes ut.')) run(newGame)
}

function onEnd() {
  if (confirm('Avslutte spillet for alle?')) run(end)
}
</script>

<template>
  <div class="qwixx-page" :class="{ 'q-game': sheet && session?.status === 'playing' }">
    <header class="q-head">
      <a class="q-back" href="#/">&larr; Tilbake</a>
      <span class="q-logo">Qwixx</span>
      <WakeLockToggle />
      <FullscreenButton />
    </header>

    <p v-if="loading" class="q-text">Kobler til …</p>
    <template v-else-if="error">
      <p class="q-text">{{ error }}</p>
      <a class="q-back" href="#/" @click="forgetQwixxSession">Til startsiden</a>
    </template>

    <template v-else-if="session">
      <p v-if="session.status === 'ended'" class="q-text">
        Spillet er avsluttet. <a class="q-back" href="#/" @click="forgetQwixxSession">Til startsiden</a>
      </p>

      <template v-else-if="!me">
        <h1>Hvem er du?</h1>
        <button
          v-for="p in session.players"
          :key="p.id"
          class="q-btn pick"
          :disabled="busy || !!session.claims[p.id]"
          @click="run(() => claim(p.id))"
        >{{ p.name }}<small v-if="session.claims[p.id]">opptatt</small></button>
        <template v-if="isHost">
          <p class="q-text">De andre skanner koden og velger navnet sitt. Du kan vise den igjen senere.</p>
          <QRCode :url="url" class="qr" />
        </template>
      </template>

      <template v-else-if="sheet">
        <div class="me">
          <span>Du er <strong>{{ me.name }}</strong></span>
          <button class="link" :disabled="busy" @click="run(() => disconnect(me!.id))">Bytt navn</button>
          <button class="link" @click="showShare = true">QR-kode</button>
        </div>

        <p v-if="finished && !notice" class="finished q-result" role="status">🏆 Spillet er over! {{ winners }} vant.</p>

        <ScoreSheet
          :sheet="sheet"
          :closed="closed"
          @change="next => run(() => saveSheet(next))"
          @lock="locking = $event"
          @unlock="onUnlock"
        />
        <div class="q-side">
          <p class="q-text hint">Trykk på siste kryss i en rad for å angre.</p>

          <ol class="ranking">
            <li v-for="p in ranking" :key="p.id" :class="{ mine: p.id === me.id }">
              <span>{{ p.name }}<small v-if="!session.claims[p.id]"> frakoblet</small></span><strong>{{ p.points }}</strong>
            </li>
          </ol>

          <div v-if="isHost" class="host">
            <button class="q-btn" :disabled="busy" @click="onNewGame">Nytt spill</button>
            <button class="q-btn" :disabled="busy" @click="onEnd">Avslutt</button>
          </div>
        </div>
      </template>
      <p v-if="actionError && !notice" class="q-error q-result" role="alert">{{ actionError }}</p>
    </template>

    <div v-if="locking" class="q-overlay" @click.self="locking = null">
      <div class="q-dialog" role="dialog" aria-label="Lås rad">
        <h2>Lås {{ COLOR_NAMES[locking].toLowerCase() }} rad?</h2>
        <button class="q-btn primary" @click="onLock(true)">Med de to hvite terningene</button>
        <p class="q-text">De andre blir spurt etter tur rundt bordet om de også låser.</p>
        <button class="q-btn primary" @click="onLock(false)">Med hvit + farget terning</button>
        <p class="q-text">Bare du kan bruke den summen. De andre får beskjed om at raden er stengt.</p>
        <button class="q-btn" @click="locking = null">Avbryt</button>
      </div>
    </div>

    <LockNotice
      v-if="notice && session && me"
      :color="notice"
      :lock="session.locks[notice]!"
      :players="session.players"
      :me-id="me.id"
      :is-host="isHost"
      :busy="busy"
      :error="actionError"
      @answer="(id, answer) => run(() => answerLock(notice!, id, answer))"
      @undo="run(() => undoLock(notice!))"
      @close="seen = [...(seen ?? []), notice!]"
    />

    <div v-else-if="showShare && session" class="q-overlay" @click.self="showShare = false">
      <div class="q-dialog" role="dialog" aria-label="QR-kode for spillet">
        <h2>Bli med i spillet</h2>
        <p class="q-text">Skann koden og velg navnet ditt.</p>
        <QRCode :url="url" class="qr" />
        <p class="q-text url">{{ url }}</p>
        <div v-for="p in session.players" :key="p.id" class="connection">
          <span>{{ p.name }}</span>
          <button v-if="session.claims[p.id] && isHost && p.id !== me?.id" class="link" :aria-label="`Koble fra ${p.name}`" @click="run(() => disconnect(p.id))">Koble fra</button>
          <small>{{ session.claims[p.id] ? '📱 Koblet til' : 'Ikke koblet til' }}</small>
        </div>
        <button class="q-btn primary" @click="showShare = false">Lukk</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pick { display: flex; justify-content: space-between; }
.qr { align-self: center; flex-shrink: 0; }
.url { word-break: break-all; }
.me { display: flex; align-items: center; gap: 12px; padding: 0 6px; font-size: 15px; }
.me span { flex: 1; }
.link { padding: 6px 0; border: none; background: none; color: var(--accent); font-family: inherit; font-size: 14px; cursor: pointer; }
.finished { margin: 0; padding: 8px 14px; border-radius: 10px; background: var(--accent-bg); font-size: 17px; font-weight: 700; text-align: center; }
.ranking { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 4px; margin: 0; padding: 0; list-style: none; }
.ranking li { display: flex; justify-content: space-between; gap: 8px; padding: 5px 10px; border-radius: 8px; background: var(--bg-card); font-size: 15px; }
.ranking li.mine { background: var(--accent-bg); }
.host { display: flex; gap: 8px; }
.host .q-btn { flex: 1; }
.connection { display: flex; align-items: center; gap: 10px; font-size: 15px; }
.connection span { flex: 1; }
.ranking span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

@media (orientation: landscape) and (max-height: 560px) {
  .hint { display: none; }
  .me { gap: 8px; padding: 0; font-size: 13px; }
  .me span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .me .link { flex-shrink: 0; padding: 4px 0; font-size: 12px; }
  .ranking { gap: 3px; }
  .ranking li { padding: 2px 8px; font-size: 14px; }
  .finished { padding: 4px 10px; font-size: 15px; }
}

small { font-weight: 400; color: var(--text-muted); }
</style>
