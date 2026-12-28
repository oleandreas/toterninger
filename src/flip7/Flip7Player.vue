<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import WakeLockToggle from '../components/WakeLockToggle.vue'
import { useGameWakeLock } from '../composables/useWakeLock'
import RoundCalculator from './RoundCalculator.vue'
import Scoreboard from './Scoreboard.vue'
import { useFlip7Player } from './flip7Session'

const props = defineProps<{ sessionId: string }>()

useGameWakeLock()

const { session, loading, error, me, ready, claim, release, submit, withdraw } = useFlip7Player(props.sessionId)

const score = ref<number | ''>('')
const scoreInput = ref<HTMLInputElement | null>(null)
const calcMode = ref<'camera' | 'cards' | null>(null)
const photo = ref<File | null>(null)
const busy = ref(false)
const actionError = ref<string | null>(null)

const allowCamera = computed(() => session.value?.allowCamera !== false)
const isReady = computed(() => !!me.value && ready.value[me.value.id] !== undefined)
const validScore = computed(() => typeof score.value === 'number' && Number.isInteger(score.value) && score.value >= 0)
const waitingFor = computed(() =>
  (session.value?.players ?? []).filter(p => ready.value[p.id] === undefined).map(p => p.name).join(', '),
)

watch(() => [session.value?.roundKey, me.value?.id], () => {
  score.value = ''
  closeCalc()
})

async function run(action: () => Promise<void>) {
  busy.value = true
  actionError.value = null
  try {
    await action()
  } catch (e) {
    actionError.value = e instanceof Error && e.message === 'Navnet er allerede tatt.'
      ? e.message
      : 'Det gikk ikke. Sjekk nettforbindelsen og prøv igjen.'
  } finally {
    busy.value = false
  }
}

function onReady() {
  if (validScore.value) run(() => submit(score.value as number))
}

function onEdit() {
  const previous = me.value ? ready.value[me.value.id] : undefined
  run(withdraw)
  score.value = previous ?? ''
}

function closeCalc() {
  calcMode.value = null
  photo.value = null
}

function onCalcConfirm(value: number) {
  score.value = value
  closeCalc()
}

// Start the download while the player is taking the photo
function preloadScanner() {
  import('./cardScanner').then(m => m.preloadScanner()).catch(() => {})
}

function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  photo.value = file
  calcMode.value = 'camera'
}
</script>

<template>
  <div class="page flip7-page">
    <header class="head">
      <div class="flip7-logo" aria-label="Flip 7"><span class="fl-flip">FLIP</span><span class="fl-7">7</span></div>
    </header>
    <WakeLockToggle class="wake-row" />

    <main>
      <p v-if="loading" class="message">Kobler til …</p>
      <p v-else-if="error" class="message">{{ error }}</p>

      <template v-else-if="session">
        <p v-if="session.status === 'ended'" class="message">Spillet er avsluttet.</p>

        <section v-else-if="!me" class="pick">
          <h1>Hvem er du?</h1>
          <button
            v-for="p in session.players"
            :key="p.id"
            class="pick-btn"
            :disabled="busy || !!session.claims[p.id]"
            @click="run(() => claim(p.id))"
          >
            {{ p.name }}<span v-if="session.claims[p.id]" class="taken">opptatt</span>
          </button>
        </section>

        <template v-else>
          <div class="me-row">
            <span>Du er <strong>{{ me.name }}</strong></span>
            <button class="link" :disabled="busy" @click="run(release)">Bytt navn</button>
          </div>

          <p v-if="session.status === 'waiting'" class="message">Venter på at spillet starter …</p>

          <section v-else class="entry">
            <h2>Runde {{ session.rounds.length + 1 }}</h2>
            <template v-if="isReady">
              <p class="ready-text">✓ Du er klar med <strong>{{ ready[me.id] }}</strong> poeng</p>
              <p v-if="waitingFor" class="waiting">Venter på {{ waitingFor }}</p>
              <button class="secondary" :disabled="busy" @click="onEdit">Endre poeng</button>
            </template>
            <form v-else @submit.prevent="onReady">
              <p class="how">Hvordan vil du føre poengene?</p>
              <div class="methods">
                <button type="button" class="method" @click="scoreInput?.focus()"><span aria-hidden="true">✏️</span>Skriv inn</button>
                <label v-if="allowCamera" class="method" @click="preloadScanner">
                  <span aria-hidden="true">📷</span>Bruk kamera
                  <input type="file" accept="image/*" capture="environment" @change="onPhoto" />
                </label>
                <button type="button" class="method" @click="calcMode = 'cards'"><span aria-hidden="true">🃏</span>Velg kort</button>
              </div>
              <div class="score-row">
                <input
                  ref="scoreInput"
                  v-model.number="score"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  placeholder="Poeng"
                  aria-label="Dine poeng denne runden"
                />
              </div>
              <button class="ready-btn" type="submit" :disabled="busy || !validScore">KLAR!</button>
            </form>
          </section>

          <Scoreboard
            :players="session.players"
            :rounds="session.rounds"
            :target="session.target"
            :pending="ready"
            :me-id="me.id"
          />
        </template>
        <p v-if="actionError" class="action-error" role="alert">{{ actionError }}</p>
      </template>
    </main>

    <RoundCalculator
      v-if="calcMode && me"
      :player-name="me.name"
      :camera="allowCamera && calcMode === 'camera'"
      :photo="photo"
      @confirm="onCalcConfirm"
      @cancel="closeCalc"
    />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 600px;
  margin: 0 auto;
}

.head { display: flex; justify-content: center; padding: 12px 14px 8px; }
.wake-row { align-self: flex-end; margin: 0 14px 4px; }

main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 14px calc(24px + env(safe-area-inset-bottom, 0));
}

h1, h2 { margin: 0; color: var(--text); }
h1 { font-size: 22px; }
h2 { font-size: 17px; }

.message { margin: 24px 0; text-align: center; color: var(--text-secondary); }
.action-error { margin: 0; color: var(--danger); font-size: 14px; }

.pick, .entry, form { display: flex; flex-direction: column; gap: 10px; }

.pick-btn {
  display: flex;
  justify-content: space-between;
  padding: 16px;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
}

.pick-btn:disabled { opacity: 0.5; cursor: default; }
.taken { font-size: 13px; font-weight: 400; }

.me-row { display: flex; align-items: center; justify-content: space-between; color: var(--text); font-size: 15px; }
.link { border: none; background: none; color: var(--accent); font-size: 14px; cursor: pointer; }

.entry {
  padding: 16px;
  border: 1.5px solid var(--border);
  border-radius: 12px;
  background: var(--bg-card);
}

.how { margin: 0; font-size: 14px; color: var(--text-secondary); }
.methods { display: flex; gap: 8px; }

.method {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 4px;
  border: 1.5px solid var(--accent);
  border-radius: 10px;
  background: var(--accent-bg);
  color: var(--accent);
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
  cursor: pointer;
}

.method span { font-size: 24px; }
.method input { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
.method:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }

.score-row { display: flex; gap: 8px; }

.score-row input {
  flex: 1;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 20px;
  text-align: center;
}

.secondary {
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 15px;
  cursor: pointer;
}

.ready-btn {
  padding: 16px;
  border: none;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  font-size: 19px;
  font-weight: 800;
  cursor: pointer;
}

.ready-btn:disabled { opacity: 0.5; cursor: default; }
.ready-text { margin: 0; font-size: 17px; color: var(--text); }
.waiting { margin: 0; font-size: 14px; color: var(--text-secondary); }
</style>
