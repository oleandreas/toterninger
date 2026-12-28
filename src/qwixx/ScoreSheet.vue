<script setup lang="ts">
import {
  COLORS, COLOR_NAMES, LAST, MAX_FAILS, ROW_NUMBERS, canCross, crossCount, hasLocked, lastCross, rowPoints,
  totalPoints, withCross, withoutLastCross, type Color, type Sheet,
} from './qwixx'

const props = defineProps<{ sheet: Sheet; closed: Color[]; canClose?: boolean }>()
const emit = defineEmits<{ change: [sheet: Sheet]; lock: [color: Color]; unlock: [color: Color]; toggleClosed: [color: Color] }>()

const isClosed = (color: Color) => props.closed.includes(color)

const enabled = (color: Color, index: number) =>
  index === lastCross(props.sheet, color) ||
  (canCross(props.sheet, color, index) && !(index === LAST && isClosed(color)))

function onCell(color: Color, index: number) {
  const { sheet } = props
  if (index === lastCross(sheet, color)) {
    if (index === LAST) emit('unlock', color)
    else emit('change', withoutLastCross(sheet, color))
    return
  }
  if (index === LAST) return emit('lock', color)
  // Someone may lock the row before a slower player has entered a cross from the same throw
  if (isClosed(color) && !confirm(`${COLOR_NAMES[color]} rad er stengt. Gjelder krysset et kast før den ble låst?`)) return
  emit('change', withCross(sheet, color, index))
}

function onFail(n: number) {
  emit('change', { ...props.sheet, fails: n === props.sheet.fails ? n - 1 : props.sheet.fails + 1 })
}
</script>

<template>
  <div class="sheet">
    <div v-for="color in COLORS" :key="color" class="row" :class="[`q-${color}`, { closed: isClosed(color) }]" role="group" :aria-label="`${COLOR_NAMES[color]} rad`">
      <button
        v-for="(n, i) in ROW_NUMBERS[color]"
        :key="n"
        class="cell"
        :class="{ crossed: sheet[color].includes(i), skipped: i < lastCross(sheet, color) && !sheet[color].includes(i) }"
        :disabled="!enabled(color, i)"
        :aria-label="`${COLOR_NAMES[color]} ${n}`"
        :aria-pressed="sheet[color].includes(i)"
        @click="onCell(color, i)"
      >{{ n }}</button>
      <button
        class="cell padlock"
        :class="{ crossed: hasLocked(sheet, color) }"
        :disabled="!canClose || hasLocked(sheet, color)"
        :aria-label="`${COLOR_NAMES[color]} låst av en annen`"
        :aria-pressed="isClosed(color)"
        @click="emit('toggleClosed', color)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
          <path :d="isClosed(color) || hasLocked(sheet, color) ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M15 11V6a4 4 0 0 1 8 0v2'" />
        </svg>
      </button>
    </div>

    <div class="summary">
      <div class="fails">
        <span>Feilkast (−5)</span>
        <button
          v-for="n in MAX_FAILS"
          :key="n"
          class="fail"
          :class="{ crossed: n <= sheet.fails }"
          :disabled="n !== sheet.fails && n !== sheet.fails + 1"
          :aria-label="`Feilkast ${n}`"
          :aria-pressed="n <= sheet.fails"
          @click="onFail(n)"
        />
      </div>

      <div class="totals">
        <span v-for="color in COLORS" :key="color" class="part" :class="`q-${color}`" :title="`${crossCount(sheet, color)} kryss`">{{ rowPoints(sheet, color) }}</span>
        <span class="part minus">−{{ sheet.fails * 5 }}</span>
        <strong class="total" aria-label="Totalt">{{ totalPoints(sheet) }}</strong>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sheet { display: flex; flex: 1; flex-direction: column; gap: 5px; }

.row {
  display: grid;
  flex: 1;
  min-height: 34px;
  max-height: 68px;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 2px;
  padding: 4px;
  border-radius: 8px;
  background: var(--row);
}

.row.closed { opacity: 0.6; }

.cell {
  position: relative;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: #fff;
  color: color-mix(in srgb, var(--row) 80%, #000);
  font-family: inherit;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
}

.cell:disabled { cursor: default; }
.cell:disabled:not(.crossed):not(.padlock) { background: rgba(255, 255, 255, 0.6); }
.cell.skipped { text-decoration: line-through; opacity: 0.6; }
.padlock { display: grid; place-items: center; border-radius: 50%; }

.crossed::after {
  content: '✕';
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #111;
  font-size: 28px;
  line-height: 1;
}

.summary { display: flex; flex-direction: column; gap: 5px; }
.fails { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 0 4px; font-size: 14px; color: var(--text-secondary); }

.fail {
  position: relative;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 2px solid var(--text-muted);
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  touch-action: manipulation;
}

.fail:disabled:not(.crossed) { opacity: 0.45; }

.totals { display: flex; align-items: stretch; gap: 6px; }

.part, .total {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 34px;
  border: 2.5px solid var(--row, var(--text-muted));
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 16px;
}

.total { flex: 1.8; border-color: var(--text); font-size: 22px; }

@media (orientation: landscape) and (max-height: 560px) {
  .summary { flex-direction: row; align-items: center; }
  .totals { flex: 1; }
  .fails { gap: 5px; font-size: 12px; }
}
</style>
