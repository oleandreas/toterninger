<script setup lang="ts">
import { ref } from 'vue'
import DragHandle from '../components/DragHandle.vue'
import { useDragReorder } from '../composables/useDragReorder'
import { moveItem } from '../playerOrder'
import { createQwixxSession, lastQwixxSession } from './qwixxSession'

const NAMES_KEY = 'toterninger-qwixx-names'
const MAX_PLAYERS = 10

function savedNames(): string[] {
  try {
    const names = JSON.parse(localStorage.getItem(NAMES_KEY) ?? '[]')
    return Array.isArray(names) ? names : []
  } catch {
    return []
  }
}

let nextId = 0
const toPlayer = (name: string) => ({ id: String(nextId++), name })

const setup = ref(false)
const players = ref(savedNames().map(toPlayer))
const newName = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const previous = lastQwixxSession()

const { handleProps, rowStyle } = useDragReorder(
  () => players.value.map(p => p.id),
  (from, to) => { players.value = moveItem(players.value, from, to - from) },
)

function open(hash: string) {
  window.location.hash = hash
}

function add() {
  const name = newName.value.trim()
  if (!name || players.value.length >= MAX_PLAYERS) return
  players.value.push(toPlayer(name))
  newName.value = ''
}

async function start() {
  add()
  busy.value = true
  error.value = null
  try {
    const names = players.value.map(p => p.name)
    localStorage.setItem(NAMES_KEY, JSON.stringify(names))
    open(`#/${await createQwixxSession(names)}`)
  } catch {
    error.value = 'Fikk ikke opprettet spillet. Sjekk nettforbindelsen og prøv igjen.'
    busy.value = false
  }
}
</script>

<template>
  <div class="qwixx-page">
    <header class="q-head">
      <a v-if="!setup" class="q-back" href="/#/spill">&larr; Spill</a>
      <a v-else class="q-back" href="#" @click.prevent="setup = false">&larr; Tilbake</a>
      <span class="q-logo">Qwixx</span>
    </header>

    <template v-if="!setup">
      <h1>Hvordan vil du føre poeng?</h1>
      <button class="q-btn" @click="open('#/alene')">✏️ Bare for meg</button>
      <p class="q-text">Ditt eget poengark på denne enheten.</p>
      <button class="q-btn" @click="setup = true">📱 Sammen med de andre</button>
      <p class="q-text">Alle har hvert sitt ark på egen enhet, og får varsel når noen låser en rad.</p>
      <button v-if="previous" class="q-btn" @click="open(`#/${previous}`)">Fortsett forrige fellesspill</button>
    </template>

    <template v-else>
      <h1>Hvem er med?</h1>
      <p class="q-text">Legg inn alle, også deg selv, i den rekkefølgen dere sitter rundt bordet (mot venstre).</p>
      <form class="add" @submit.prevent="add">
        <input v-model="newName" type="text" placeholder="Spillernavn" maxlength="20" />
        <button class="q-btn" type="submit">Legg til</button>
      </form>
      <ul data-drag-list>
        <li v-for="(p, i) in players" :key="p.id" :style="rowStyle(i)">
          <DragHandle :label="`Flytt ${p.name}`" v-bind="handleProps(i)" />
          <span class="name">{{ p.name }}</span>
          <button class="remove" :aria-label="`Fjern ${p.name}`" @click="players.splice(i, 1)">&times;</button>
        </li>
      </ul>
      <button class="q-btn primary" :disabled="busy || players.length < 2" @click="start">Start spill</button>
      <p v-if="error" class="q-error" role="alert">{{ error }}</p>
    </template>
  </div>
</template>

<style scoped>
.add { display: flex; gap: 8px; }

input {
  flex: 1;
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text);
  font-size: 16px;
}

ul { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: 6px; }
.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 16px; }

.remove {
  width: 38px;
  height: 42px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 22px;
  cursor: pointer;
}
</style>
