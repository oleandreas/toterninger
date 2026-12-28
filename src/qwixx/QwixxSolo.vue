<script setup lang="ts">
import { computed } from 'vue'
import FullscreenButton from '../components/FullscreenButton.vue'
import WakeLockToggle from '../components/WakeLockToggle.vue'
import { useGameWakeLock } from '../composables/useWakeLock'
import ScoreSheet from './ScoreSheet.vue'
import { COLORS, LAST, hasLocked, isFinished, totalPoints, withCross, withoutLastCross, type Color } from './qwixx'
import { useSoloSheet } from './useSoloSheet'

useGameWakeLock()
const { state, reset } = useSoloSheet()

const closed = computed(() => COLORS.filter(c => state.closed.includes(c) || hasLocked(state.sheet, c)))
const finished = computed(() => isFinished([state.sheet], closed.value))

function toggleClosed(color: Color) {
  state.closed = state.closed.includes(color) ? state.closed.filter(c => c !== color) : [...state.closed, color]
}

function onReset() {
  if (confirm('Starte på et nytt ark? Kryssene slettes.')) reset()
}
</script>

<template>
  <div class="qwixx-page q-game">
    <header class="q-head">
      <a class="q-back" href="#/">&larr; Tilbake</a>
      <span class="q-logo">Qwixx</span>
      <WakeLockToggle />
      <FullscreenButton />
    </header>
    <p v-if="finished" class="q-text q-result" role="status"><strong>Spillet er over!</strong> Du fikk {{ totalPoints(state.sheet) }} poeng.</p>
    <ScoreSheet
      :sheet="state.sheet"
      :closed="closed"
      can-close
      @change="state.sheet = $event"
      @lock="state.sheet = withCross(state.sheet, $event, LAST)"
      @unlock="state.sheet = withoutLastCross(state.sheet, $event)"
      @toggle-closed="toggleClosed"
    />
    <div class="q-side">
      <p class="q-text">Trykk på siste kryss i en rad for å angre. Trykk på hengelåsen når en annen spiller låser raden.</p>
      <button class="q-btn" @click="onReset">Nytt ark</button>
    </div>
  </div>
</template>
