<script setup lang="ts">
import { ref } from 'vue'
import { useFlip7 } from './useFlip7'
import DragHandle from '../components/DragHandle.vue'
import { useDragReorder } from '../composables/useDragReorder'

const { state, addPlayer, removePlayer, renamePlayer, movePlayer } = useFlip7()

const { handleProps, rowStyle } = useDragReorder(
  () => state.players.map(p => p.id),
  (from, to) => movePlayer(state.players[from].id, to - from),
)

const newName = ref('')

function onAdd() {
  addPlayer(newName.value)
  newName.value = ''
}

function onRename(id: string, e: Event) {
  const input = e.target as HTMLInputElement
  renamePlayer(id, input.value)
  input.value = state.players.find(p => p.id === id)?.name ?? ''
}

function onRemove(id: string, name: string) {
  if (state.rounds.length && !confirm(`Fjerne ${name}? Poengene til spilleren slettes.`)) return
  removePlayer(id)
}
</script>

<template>
  <div class="player-editor">
    <form class="add-row" @submit.prevent="onAdd">
      <input type="text" v-model="newName" placeholder="Spillernavn" maxlength="20" />
      <button class="add-btn" type="submit">Legg til</button>
    </form>

    <ul v-if="state.players.length" class="players" data-drag-list>
      <li v-for="(p, i) in state.players" :key="p.id" :style="rowStyle(i)">
        <DragHandle :label="`Flytt ${p.name}`" v-bind="handleProps(i)" />
        <input
          class="name"
          type="text"
          maxlength="20"
          :value="p.name"
          :aria-label="`Navn på spiller ${i + 1}`"
          @change="onRename(p.id, $event)"
        />
        <button
          class="remove"
          :disabled="state.started && state.players.length === 1"
          :aria-label="`Fjern ${p.name}`"
          @click="onRemove(p.id, p.name)"
        >&times;</button>
      </li>
    </ul>
    <p v-else class="empty">Ingen spillere ennå.</p>
  </div>
</template>

<style scoped>
.player-editor { display: flex; flex-direction: column; gap: 14px; }

.add-row { display: flex; gap: 8px; }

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

.add-btn {
  padding: 0 18px;
  border: none;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.players {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.players li { display: flex; align-items: center; gap: 6px; }

.remove {
  flex: 0 0 auto;
  width: 38px;
  height: 42px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.remove:disabled { opacity: 0.3; cursor: default; }

.empty { color: var(--text-muted); font-size: 14px; margin: 0; }
</style>
