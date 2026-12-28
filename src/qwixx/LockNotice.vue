<script setup lang="ts">
import { computed } from 'vue'
import { COLOR_NAMES, nextToAnswer, type Color, type RowLock } from './qwixx'
import type { QwixxPlayer } from './qwixxSession'

const props = defineProps<{
  color: Color
  lock: RowLock
  players: QwixxPlayer[]
  meId: string
  isHost: boolean
  busy: boolean
  error: string | null
}>()
const emit = defineEmits<{ answer: [playerId: string, answer: 'lock' | 'pass']; undo: []; close: [] }>()

const nameOf = (id: string) => id === props.meId ? 'Du' : props.players.find(p => p.id === id)?.name ?? '?'
const next = computed(() => nextToAnswer(props.lock))
const rowName = computed(() => `${COLOR_NAMES[props.color].toLowerCase()} rad`)

function status(id: string) {
  const answer = props.lock.answers[id]
  if (answer) return answer === 'lock' ? '🔒 Låser også' : 'Låser ikke'
  return id === next.value ? 'Velger nå …' : 'Venter'
}
</script>

<template>
  <div class="q-overlay">
    <div class="q-dialog lock" :class="`q-${color}`" role="alertdialog" :aria-label="`${COLOR_NAMES[color]} rad låses`">
      <h2>🔒 {{ nameOf(lock.by) }} låser {{ rowName }}!</h2>

      <ul v-if="lock.ask.length">
        <li v-for="id in lock.ask" :key="id" :class="{ current: id === next }">
          <span>{{ nameOf(id) }}</span><span>{{ status(id) }}</span>
        </li>
      </ul>

      <template v-if="next === meId">
        <p class="q-text">Du har nok kryss. Vil du også låse raden med de hvite terningene?</p>
        <button class="q-btn primary" :disabled="busy" @click="emit('answer', meId, 'lock')">Ja, jeg låser også</button>
        <button class="q-btn" :disabled="busy" @click="emit('answer', meId, 'pass')">Nei</button>
      </template>
      <template v-else-if="next">
        <p class="q-text">Venter på {{ nameOf(next) }}.</p>
        <button v-if="isHost || lock.by === meId" class="q-btn" :disabled="busy" @click="emit('answer', next, 'pass')">Hopp over {{ nameOf(next) }}</button>
      </template>
      <template v-else>
        <p class="q-text">Raden er stengt for alle. Ta den fargede terningen ut av spill.</p>
        <button class="q-btn primary" @click="emit('close')">OK</button>
      </template>

      <button v-if="lock.by === meId" class="q-btn" :disabled="busy" @click="emit('undo')">Angre låsingen</button>
      <p v-if="error" class="q-error" role="alert">{{ error }}</p>
    </div>
  </div>
</template>

<style scoped>
.lock { border-top: 10px solid var(--row); }
ul { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; }
li { display: flex; justify-content: space-between; padding: 8px 10px; border-radius: 8px; font-size: 15px; color: var(--text-secondary); }
li.current { background: var(--accent-bg); color: var(--text); font-weight: 700; }
</style>
