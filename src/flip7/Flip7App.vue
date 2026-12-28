<script setup lang="ts">
import { ref, reactive, computed, nextTick, watch } from 'vue'
import { useFlip7 } from './useFlip7'
import PhotoButton from './PhotoButton.vue'
import RoundCalculator from './RoundCalculator.vue'
import PlayerEditor from './PlayerEditor.vue'
import Scoreboard from './Scoreboard.vue'
import ShareDialog from './ShareDialog.vue'
import { useFlip7Host } from './flip7Session'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import WakeLockToggle from '../components/WakeLockToggle.vue'
import { useGameWakeLock } from '../composables/useWakeLock'

useGameWakeLock()

const {
  state,
  totals,
  startGame,
  commitRound,
  removeRound,
  newGame,
  resetAll,
} = useFlip7()

// --- Current round draft ---
const draft = reactive<Record<string, number | null>>({})

function draftValue(id: string): number | null {
  return id in draft ? draft[id] : null
}

const roundNumber = computed(() => state.rounds.length + 1)

const canSaveRound = computed(() =>
  state.players.some(p => draftValue(p.id) !== null)
)

const boardRef = ref<HTMLElement | null>(null)

function saveRound() {
  const scores: Record<string, number> = {}
  for (const p of state.players) scores[p.id] = draftValue(p.id) ?? 0
  commitRound(scores)
  for (const key of Object.keys(draft)) delete draft[key]
  nextTick(() => {
    boardRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

function onSaveRound() {
  const missing = state.players.filter(p => claims.value[p.id] && draftValue(p.id) === null)
  if (missing.length && !confirm(`${missing.map(p => p.name).join(', ')} er ikke klar. Lagre runden med 0 poeng?`)) return
  saveRound()
}

// --- Players' own devices ---
const { claims, ready, error: shareError, share, disconnect } = useFlip7Host()
const showShare = ref(false)
const editingId = ref<string | null>(null)

function openShare() {
  showShare.value = true
  share()
}

const pending = computed(() => {
  const scores: Record<string, number> = {}
  for (const id of Object.keys(ready.value)) scores[id] = draftValue(id) ?? ready.value[id]
  return scores
})

// The last "KLAR!" completes the round, unless the GM is in the middle of entering a score
watch(ready, (now, before) => {
  let received = false
  for (const id of new Set([...Object.keys(now), ...Object.keys(before)])) {
    if (now[id] === before[id]) continue
    if (now[id] !== undefined) {
      draft[id] = now[id]
      received = true
    } else if (draft[id] === before[id]) {
      delete draft[id]
    }
  }
  if (!received || !state.started || editingId.value || calcFor.value) return
  if (state.players.every(p => draftValue(p.id) !== null)) saveRound()
})

// --- Calculator modal ---
const calcFor = ref<{ id: string; name: string; photo?: File } | null>(null)
function openCalc(id: string, name: string, photo?: File) {
  calcFor.value = { id, name, photo }
}
function onCalcConfirm(score: number) {
  if (calcFor.value) draft[calcFor.value.id] = score
  calcFor.value = null
}

function onManualInput(id: string, e: Event) {
  const raw = (e.target as HTMLInputElement).value
  draft[id] = raw === '' ? null : Number(raw)
}

// --- Menu ---
const menuOpen = ref(false)

// --- Players ---
const showPlayers = ref(false)

// --- Rules ---
const showRules = ref(false)

function confirmNewGame() {
  if (confirm('Starte ny kamp? Spillerne beholdes, men alle runder nullstilles.')) {
    for (const key of Object.keys(draft)) delete draft[key]
    newGame()
  }
  menuOpen.value = false
}

function confirmResetAll() {
  if (confirm('Nullstille alt? Både spillere og poeng slettes.')) {
    for (const key of Object.keys(draft)) delete draft[key]
    resetAll()
  }
  menuOpen.value = false
}

</script>

<template>
  <div class="page flip7-page">
    <header class="head">
      <a class="home-link" href="/#/spill" aria-label="Til andre spill">&#8592;</a>
      <div class="flip7-logo" aria-label="Flip 7">
        <span class="fl-flip">FLIP</span><span class="fl-7">7</span>
      </div>
      <div class="head-actions">
        <button class="icon-btn" @click="showRules = true" aria-label="Regler">?</button>
        <button v-if="state.started" class="icon-btn" @click="menuOpen = !menuOpen" aria-label="Meny">&#8942;</button>
      </div>

      <div v-if="menuOpen" class="menu" @click.self="menuOpen = false">
        <div class="menu-card">
          <button @click="confirmNewGame">Ny kamp (behold spillere)</button>
          <button class="danger" @click="confirmResetAll">Nullstill alt</button>
          <button class="cancel" @click="menuOpen = false">Lukk</button>
        </div>
      </div>
    </header>

    <WakeLockToggle class="wake-row" />

    <!-- ============ SETUP ============ -->
    <main v-if="!state.started" class="setup">
      <p class="tagline">Poengark for kortspillet Flip 7. Legg til spillere og hold styr på poengene – først til {{ state.target }} vinner.</p>

      <button class="rules-link" @click="showRules = true">📖 Slik spiller du Flip 7</button>

      <label class="target-row">
        <span>Poengmål</span>
        <input type="number" min="1" v-model.number="state.target" />
      </label>

      <ToggleSwitch
        class="camera-row"
        label="Tillat kamera til å lese kort"
        :on="state.allowCamera"
        @toggle="state.allowCamera = !state.allowCamera"
      />

      <PlayerEditor />

      <button class="start-btn" :disabled="!state.players.length" @click="startGame">
        Start spill
      </button>

      <button v-if="state.players.length" class="link-btn" @click="resetAll">Tøm spillere</button>
    </main>

    <!-- ============ GAME ============ -->
    <main v-else class="game">
      <div ref="boardRef">
        <Scoreboard :players="state.players" :rounds="state.rounds" :target="state.target" :pending="pending" />
      </div>

      <button class="share-btn" @click="openShare">📱 {{ state.sessionId ? 'Vis QR-kode' : 'La spillerne føre egne poeng' }}</button>
      <p v-if="shareError && !showShare" class="share-error" role="alert">{{ shareError }}</p>

      <!-- Current round entry -->
      <section class="round-entry">
        <div class="round-head">
          <h2>Runde {{ roundNumber }}</h2>
          <button class="edit-players" @click="showPlayers = true">Endre spillere</button>
        </div>
        <div class="entry-list">
          <div v-for="p in state.players" :key="p.id" class="entry-row">
            <span class="entry-name">{{ p.name }}</span>
            <span v-if="ready[p.id] !== undefined" class="entry-status">✓ Klar</span>
            <span v-else-if="claims[p.id]" class="entry-status waiting" title="Fører poeng på egen enhet">📱</span>
            <input
              class="entry-input"
              type="number"
              inputmode="numeric"
              placeholder="0"
              :value="draftValue(p.id)"
              @input="onManualInput(p.id, $event)"
              @focus="editingId = p.id"
              @blur="editingId = null"
            />
            <PhotoButton v-if="state.allowCamera" class="calc-open" @photo="openCalc(p.id, p.name, $event)">
              <span role="img" :aria-label="`Ta bilde av kortene til ${p.name}`">📷</span>
            </PhotoButton>
            <button class="calc-open" @click="openCalc(p.id, p.name)">🃏 Kort</button>
          </div>
        </div>
        <button class="save-round" :disabled="!canSaveRound" @click="onSaveRound">
          Lagre runde {{ roundNumber }}
        </button>
      </section>

      <!-- History -->
      <section v-if="state.rounds.length" class="history">
        <h2>Historikk</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th class="rnd-col">Rd.</th>
                <th v-for="p in state.players" :key="p.id">{{ p.name }}</th>
                <th class="del-col"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(round, ri) in state.rounds" :key="ri">
                <td class="rnd-col">{{ ri + 1 }}</td>
                <td v-for="p in state.players" :key="p.id" :class="{ zero: (round[p.id] ?? 0) === 0 }">
                  {{ round[p.id] ?? '–' }}
                </td>
                <td class="del-col">
                  <button class="row-del" @click="removeRound(ri)" aria-label="Slett runde">&times;</button>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td class="rnd-col">Sum</td>
                <td v-for="p in state.players" :key="p.id"><strong>{{ totals[p.id] ?? 0 }}</strong></td>
                <td class="del-col"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </main>

    <RoundCalculator
      v-if="calcFor"
      :player-name="calcFor.name"
      :camera="state.allowCamera"
      :photo="calcFor.photo"
      @confirm="onCalcConfirm"
      @cancel="calcFor = null"
    />

    <ShareDialog
      v-if="showShare"
      :session-id="state.sessionId"
      :players="state.players"
      :claims="claims"
      :error="shareError"
      :allow-camera="state.allowCamera"
      @toggle-camera="state.allowCamera = !state.allowCamera"
      @close="showShare = false"
      @retry="share"
      @disconnect="disconnect"
    />

    <!-- ============ PLAYERS ============ -->
    <div v-if="showPlayers" class="rules-overlay" @click.self="showPlayers = false">
      <div class="rules-card">
        <header class="rules-head">
          <h2>Spillere</h2>
          <button class="rules-close" @click="showPlayers = false" aria-label="Lukk">&times;</button>
        </header>
        <p class="rules-intro">Nye spillere starter på 0 poeng. De andre beholder poengene sine.</p>
        <PlayerEditor />
        <button class="rules-done" @click="showPlayers = false">Ferdig</button>
      </div>
    </div>

    <!-- ============ RULES ============ -->
    <div v-if="showRules" class="rules-overlay" @click.self="showRules = false">
      <div class="rules-card">
        <header class="rules-head">
          <h2>Slik spiller du Flip 7</h2>
          <button class="rules-close" @click="showRules = false" aria-label="Lukk">&times;</button>
        </header>

        <p class="rules-intro">
          Flip 7 er et «press-your-luck»-kortspill: trekk kort for å samle poeng – men blir du grådig, sprekker du.
          Først til <strong>{{ state.target }}</strong> poeng vinner. Dette arket holder styr på poengene mens dere spiller med kortene.
        </p>

        <h3>På tur</h3>
        <ul>
          <li><strong>Flipp</strong> – trekk et kort til, eller <strong>stopp</strong> for å sikre poengene du har samlet i runden.</li>
          <li>Runden varer til alle har stoppet eller sprukket – eller til noen får «Flip 7».</li>
        </ul>

        <h3>Kortene</h3>
        <ul>
          <li><strong>Tallkort 0–12</strong> – summen din for runden. Trekker du et tall du <em>allerede</em> har, <strong>sprekker</strong> du og får 0 poeng den runden.</li>
          <li><strong>7 ulike tallkort = «Flip 7»</strong> – runden avsluttes umiddelbart og du får <strong>+15 bonuspoeng</strong>.</li>
          <li><strong>Modifikatorer</strong> – <strong>+2, +4, +6, +8, +10</strong> legges til summen, og <strong>×2</strong> dobler summen av tallkortene.</li>
          <li><strong>Handlingskort</strong> – <em>Frys</em> (en spiller må stoppe), <em>Trekk tre</em> (må trekke tre kort på rad), <em>Andre sjanse</em> (redder deg fra én sprekk).</li>
        </ul>

        <h3>Poeng per runde</h3>
        <ul>
          <li>Summen av tallkortene dine, ganget med ×2 om du har det kortet, pluss modifikatorer, pluss 15 ved Flip 7.</li>
          <li>Sprakk du? Da får du <strong>0 poeng</strong> for runden.</li>
        </ul>

        <p class="rules-tip">
          💡 Trykk 📷 ved en spiller for å ta bilde av kortene, eller «🃏 Kort» for å velge dem selv, så regnes rundescoren ut automatisk. Du kan også skrive tallet rett inn.
        </p>

        <button class="rules-done" @click="showRules = false">Skjønner!</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 600px;
  margin: 0 auto;
  padding-bottom: env(safe-area-inset-bottom, 0);
}

.head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 8px;
}

.head h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: var(--text);
}

.home-link {
  font-size: 22px;
  color: var(--accent);
  text-decoration: none;
  width: 64px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: flex-end;
  width: 64px;
}

.wake-row { align-self: flex-end; margin: 0 14px 4px; }

.icon-btn {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-subtle);
  font-size: 16px;
  font-weight: 700;
  color: var(--text-secondary);
  cursor: pointer;
}

.icon-btn:hover { background: var(--bg-hover); color: var(--text); }

.menu {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 40;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 56px 14px 0;
}

.menu-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  min-width: 220px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
}

.menu-card button {
  text-align: left;
  padding: 11px 12px;
  border: none;
  background: none;
  color: var(--text);
  font-size: 15px;
  border-radius: 8px;
  cursor: pointer;
}

.menu-card button:hover { background: var(--bg-hover); }
.menu-card button.danger { color: var(--danger); }
.menu-card button.cancel { color: var(--text-muted); }

/* ---------- Setup ---------- */
.setup {
  padding: 8px 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tagline {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.5;
}

.target-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-secondary);
}

.target-row input {
  width: 90px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 15px;
  text-align: right;
}

.camera-row { justify-content: space-between; font-size: 15px; font-weight: 600; color: var(--text-secondary); }

.start-btn {
  margin-top: 4px;
  padding: 14px;
  border: none;
  border-radius: 10px;
  background: var(--success);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.start-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.link-btn {
  border: none;
  background: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  text-decoration: underline;
}

/* ---------- Game ---------- */
.game { padding: 4px 14px 24px; display: flex; flex-direction: column; gap: 18px; }

.share-btn {
  padding: 13px;
  border: 1.5px solid var(--accent);
  border-radius: 10px;
  background: var(--accent-bg);
  color: var(--accent);
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.share-error { margin: -8px 0 0; font-size: 14px; color: var(--danger); }

.entry-status { font-size: 13px; font-weight: 700; color: var(--accent); white-space: nowrap; }


.round-entry h2,
.history h2 {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.round-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.round-head h2 { margin: 0; }

.edit-players {
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}

.entry-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }

.entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.entry-name { flex: 1; font-size: 15px; color: var(--text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.entry-input {
  width: 68px;
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 15px;
  text-align: right;
}

.calc-open {
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}

.save-round {
  width: 100%;
  padding: 13px;
  border: none;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.save-round:disabled { opacity: 0.5; cursor: not-allowed; }

.table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; }

table { border-collapse: collapse; width: 100%; font-size: 14px; }

th, td {
  padding: 8px 10px;
  text-align: center;
  color: var(--text);
  white-space: nowrap;
}

thead th {
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-weight: 700;
  border-bottom: 1px solid var(--border);
}

tbody tr:nth-child(even) { background: var(--bg-subtle); }
tbody td.zero { color: var(--text-faint); }

tfoot td {
  border-top: 2px solid var(--border);
  background: var(--bg-card);
  font-size: 15px;
}

.rnd-col { color: var(--text-muted); font-weight: 600; }
.del-col { width: 34px; }

.row-del {
  border: none;
  background: none;
  color: var(--text-faint);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.row-del:hover { color: var(--danger); }

/* ---------- Rules ---------- */
.rules-link {
  align-self: flex-start;
  padding: 8px 0;
  border: none;
  background: none;
  color: var(--accent);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.rules-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 60;
}

.rules-card {
  width: 100%;
  max-width: 600px;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--bg-card);
  border-radius: 16px 16px 0 0;
  padding: 16px 18px calc(20px + env(safe-area-inset-bottom, 0));
  box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.3);
}

@media (min-width: 620px) {
  .rules-overlay { align-items: center; }
  .rules-card { border-radius: 16px; }
}

.rules-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  background: var(--bg-card);
  padding-bottom: 6px;
  margin-bottom: 4px;
}

.rules-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  color: var(--text);
}

.rules-close {
  border: none;
  background: none;
  font-size: 28px;
  line-height: 1;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0 6px;
}

.rules-card h3 {
  margin: 16px 0 6px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.rules-intro,
.rules-card li {
  font-size: 15px;
  line-height: 1.55;
  color: var(--text);
}

.rules-intro { margin: 4px 0 8px; color: var(--text-secondary); }

.rules-card ul {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rules-tip {
  margin: 16px 0 4px;
  padding: 10px 12px;
  background: var(--accent-bg);
  border: 1px solid var(--accent);
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text);
}

.rules-done {
  width: 100%;
  margin-top: 16px;
  padding: 13px;
  border: none;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
</style>
