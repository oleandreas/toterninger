<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { NUMBER_CARDS, BONUS_CARDS, FLIP7_BONUS, scoreRound } from './useFlip7'
import { toHand } from './cardDetection'

const props = defineProps<{ playerName: string; camera: boolean; photo?: File | null }>()
const emit = defineEmits<{ (e: 'confirm', score: number): void; (e: 'cancel'): void }>()

// Per-number accent, echoing the card game's colour-coded number cards
// (6 magenta, 9 orange, 11 periwinkle, …).
const NUM_COLORS = [
  '#3a9188', '#d64545', '#e8792b', '#4a9d4a', '#3d7fb5', '#8e5aa8', '#a03c6e',
  '#c9a227', '#2f8f86', '#e8792b', '#3d7fb5', '#5566b5', '#d64545',
]
function numColor(n: number): string {
  return NUM_COLORS[n] ?? '#3d7fb5'
}

const numbers = ref<Set<number>>(new Set())
const bonuses = ref<Set<number>>(new Set())
const x2 = ref(false)
const bust = ref(false)

function toggleNumber(n: number) {
  if (bust.value) return
  if (numbers.value.has(n)) numbers.value.delete(n)
  else numbers.value.add(n)
  numbers.value = new Set(numbers.value)
}

function toggleBonus(n: number) {
  if (bust.value) return
  if (bonuses.value.has(n)) bonuses.value.delete(n)
  else bonuses.value.add(n)
  bonuses.value = new Set(bonuses.value)
}

function toggleX2() {
  if (bust.value) return
  x2.value = !x2.value
}

function toggleBust() {
  bust.value = !bust.value
  if (bust.value) {
    numbers.value = new Set()
    bonuses.value = new Set()
    x2.value = false
  }
}

// --- Photo ---
const scanning = ref(false)
const preview = ref<string | null>(null)
const scanMessage = ref<string | null>(null)

// Start the download while the player is taking the photo
function preload() {
  import('./cardScanner').then(m => m.preloadScanner()).catch(() => {})
}

function onPhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const photo = input.files?.[0]
  input.value = ''
  if (photo) scan(photo)
}

onMounted(() => {
  if (props.photo) scan(props.photo)
})

async function scan(photo: File) {
  scanning.value = true
  scanMessage.value = null
  preview.value = null
  try {
    const { scanCards } = await import('./cardScanner')
    const result = await scanCards(photo)
    if (!result.detections.length) {
      scanMessage.value = 'Fant ingen kort. Legg kortene ved siden av hverandre og ta bildet rett ovenfra.'
      return
    }
    const hand = toHand(result.detections.map(d => d.card))
    preview.value = result.preview
    bust.value = hand.duplicates.length > 0
    numbers.value = new Set(bust.value ? [] : hand.numbers)
    bonuses.value = new Set(bust.value ? [] : hand.bonuses)
    x2.value = !bust.value && hand.x2
    scanMessage.value = bust.value
      ? `Fant to like tallkort (${hand.duplicates.join(', ')}), så runden er satt til sprakk. Stemmer det?`
      : `Fant ${result.detections.length} kort. Sjekk at alle er med og riktige.`
  } catch {
    scanMessage.value = 'Fikk ikke tolket bildet. Prøv igjen, eller velg kortene selv.'
  } finally {
    scanning.value = false
  }
}

const flip7 = computed(() => numbers.value.size >= 7)

const score = computed(() =>
  scoreRound({
    numbers: Array.from(numbers.value),
    bonuses: Array.from(bonuses.value),
    x2: x2.value,
    bust: bust.value,
  })
)
</script>

<template>
  <div class="calc-overlay" @click.self="emit('cancel')">
    <div class="calc">
      <header class="calc-head">
        <div class="calc-title">
          <span class="calc-for">Runde for</span>
          <strong>{{ playerName }}</strong>
        </div>
        <button class="calc-close" @click="emit('cancel')" aria-label="Lukk">&times;</button>
      </header>

      <div class="calc-score" :class="{ bust }">
        <span class="calc-score-num">{{ score }}</span>
        <span class="calc-score-label">
          <template v-if="bust">Sprakk – 0 poeng</template>
          <template v-else-if="flip7">Flip 7! +{{ FLIP7_BONUS }} bonus</template>
          <template v-else>poeng</template>
        </span>
      </div>

      <section v-if="camera" class="calc-section">
        <label class="photo-btn" :class="{ busy: scanning }" @click="preload">
          {{ scanning ? 'Tolker bildet …' : preview ? '📷 Ta nytt bilde' : '📷 Ta bilde av kortene' }}
          <input type="file" accept="image/*" capture="environment" :disabled="scanning" @change="onPhoto" />
        </label>
        <p v-if="scanMessage" class="scan-message" role="status">{{ scanMessage }}</p>
        <img v-if="preview" :src="preview" class="preview" alt="Bildet med kortene som ble funnet" />
        <p v-if="!preview && !scanMessage && !scanning" class="scan-message">Legg kortene ved siden av hverandre, uten overlapp. Bildet blir på enheten din.</p>
      </section>

      <section class="calc-section">
        <h3>Tallkort <span class="hint">(unike – dubletter sprekker)</span></h3>
        <div class="grid grid-numbers">
          <button
            v-for="n in NUMBER_CARDS"
            :key="n"
            class="card num"
            :class="{ on: numbers.has(n) }"
            :style="{ '--c': numColor(n) }"
            :disabled="bust"
            @click="toggleNumber(n)"
          >{{ n }}</button>
        </div>
      </section>

      <section class="calc-section">
        <h3>Modifikatorer</h3>
        <div class="grid grid-bonus">
          <button
            v-for="b in BONUS_CARDS"
            :key="b"
            class="card bonus"
            :class="{ on: bonuses.has(b) }"
            :disabled="bust"
            @click="toggleBonus(b)"
          >+{{ b }}</button>
          <button
            class="card mult"
            :class="{ on: x2 }"
            :disabled="bust"
            @click="toggleX2"
          >&times;2</button>
        </div>
      </section>

      <section class="calc-section">
        <button class="bust-btn" :class="{ on: bust }" @click="toggleBust">
          {{ bust ? 'Sprakk ✓' : 'Sprakk (0 poeng)' }}
        </button>
      </section>

      <footer class="calc-actions">
        <button class="btn-secondary" @click="emit('cancel')">Avbryt</button>
        <button class="btn-primary" @click="emit('confirm', score)">Lagre {{ score }} poeng</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.photo-btn {
  position: relative;
  display: block;
  padding: 13px;
  border: 1.5px solid var(--accent);
  border-radius: 10px;
  background: var(--accent-bg);
  color: var(--accent);
  font-size: 15px;
  font-weight: 700;
  text-align: center;
  cursor: pointer;
}

.photo-btn.busy { opacity: 0.6; cursor: default; }
.photo-btn input { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
.photo-btn:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.scan-message { margin: 8px 0 0; font-size: 13px; line-height: 1.4; color: var(--text-secondary); }
.preview { display: block; width: 100%; margin-top: 8px; border-radius: 8px; }

.calc-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 50;
  padding: 0;
}

.calc {
  width: 100%;
  max-width: 600px;
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--bg-card);
  border-radius: 16px 16px 0 0;
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0));
  box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.3);
}

@media (min-width: 620px) {
  .calc-overlay { align-items: center; }
  .calc { border-radius: 16px; }
}

.calc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.calc-title { display: flex; flex-direction: column; line-height: 1.2; }
.calc-for { font-size: 12px; color: var(--text-muted); }
.calc-title strong { font-size: 18px; color: var(--text); }

.calc-close {
  border: none;
  background: none;
  font-size: 28px;
  line-height: 1;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0 6px;
}

.calc-score {
  display: flex;
  align-items: baseline;
  gap: 10px;
  justify-content: center;
  padding: 10px;
  margin-bottom: 12px;
  background: var(--accent-bg);
  border: 1px solid var(--accent);
  border-radius: 12px;
}

.calc-score.bust {
  background: var(--danger-bg);
  border-color: var(--danger);
}

.calc-score-num { font-size: 34px; font-weight: 800; color: var(--accent); }
.calc-score.bust .calc-score-num { color: var(--danger); }
.calc-score-label { font-size: 13px; color: var(--text-secondary); }

.calc-section { margin-bottom: 14px; }

.calc-section h3 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.hint {
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  color: var(--text-faint);
}

.grid { display: grid; gap: 8px; }
.grid-numbers { grid-template-columns: repeat(7, 1fr); }
.grid-bonus { grid-template-columns: repeat(6, 1fr); }

.card {
  aspect-ratio: 3 / 4;
  border: 1.5px solid var(--border);
  background: var(--bg-card);
  color: var(--c, var(--text));
  border-radius: 9px;
  font-size: 18px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: inset 0 0 0 2px var(--bg-card), inset 0 0 0 3px var(--border-light);
  transition: transform 0.08s, background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
}

.card:active { transform: scale(0.94); }
.card:disabled { opacity: 0.35; cursor: not-allowed; }

.card.num.on {
  background: var(--c, var(--accent));
  border-color: var(--c, var(--accent));
  color: #fff;
  box-shadow: inset 0 0 0 2px var(--c), inset 0 0 0 3px rgba(255, 255, 255, 0.55);
  transform: translateY(-2px);
}

.card.bonus.on {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
  box-shadow: inset 0 0 0 2px var(--danger), inset 0 0 0 3px rgba(255, 255, 255, 0.55);
  transform: translateY(-2px);
}

.card.mult.on {
  background: var(--warning);
  border-color: var(--warning);
  color: #fff;
  box-shadow: inset 0 0 0 2px var(--warning), inset 0 0 0 3px rgba(255, 255, 255, 0.55);
  transform: translateY(-2px);
}

.card.bonus { color: var(--danger); }
.card.mult { color: var(--warning); }

.bust-btn {
  width: 100%;
  padding: 12px;
  border: 1.5px solid var(--danger);
  background: transparent;
  color: var(--danger);
  border-radius: 10px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.bust-btn.on {
  background: var(--danger);
  color: #fff;
}

.calc-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.btn-secondary,
.btn-primary {
  flex: 1;
  padding: 13px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid var(--border);
}

.btn-secondary { background: var(--bg-subtle); color: var(--text-secondary); }
.btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
</style>
