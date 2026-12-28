<script setup lang="ts">
import type { Player } from '../../composables/useSession'
import DragHandle from '../DragHandle.vue'
import { useDragReorder } from '../../composables/useDragReorder'
import { moveItem } from '../../playerOrder'

const props = defineProps<{
  players: Player[]
  currentPlayerIndex?: number
  reorderable?: boolean
  myPlayerId?: string
  awayPlayerIds?: Set<string>
  canRemove?: boolean
}>()

const emit = defineEmits<{
  reorder: [players: Player[]]
  remove: [playerId: string]
}>()

const { handleProps, rowStyle } = useDragReorder(
  () => props.players.map(p => p.id),
  (from, to) => emit('reorder', moveItem(props.players, from, to - from)),
)
</script>

<template>
  <div class="player-list" data-drag-list>
    <div
      v-for="(player, i) in players"
      :key="player.id"
      class="player-item"
      :style="rowStyle(i)"
      :class="{
        current: currentPlayerIndex !== undefined && currentPlayerIndex === i,
        me: player.id === myPlayerId,
        away: awayPlayerIds?.has(player.id),
      }"
    >
      <DragHandle v-if="reorderable" :label="`Flytt ${player.name}`" v-bind="handleProps(i)" />
      <span class="player-index">{{ i + 1 }}.</span>
      <span class="player-name">
        {{ player.name }}
        <span v-if="player.id === myPlayerId" class="me-tag">(deg)</span>
        <span v-if="awayPlayerIds?.has(player.id)" class="away-tag">borte</span>
      </span>
      <button
        v-if="canRemove && awayPlayerIds?.has(player.id) && player.id !== myPlayerId"
        class="remove-btn"
        @click.stop="emit('remove', player.id)"
      >Fjern</button>
    </div>
  </div>
</template>

<style scoped>
.player-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.player-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--bg-subtle);
  color: var(--text);
  border-radius: 8px;
  border: 2px solid transparent;
  transition: all 0.2s;
}

.player-item.current {
  border-color: var(--accent);
  background: var(--accent-bg);
}

.player-item.me .player-name {
  font-weight: 700;
}

.player-index {
  color: var(--text-muted);
  font-size: 13px;
  width: 20px;
}

.player-name {
  flex: 1;
  font-size: 15px;
}

.me-tag {
  color: var(--accent);
  font-size: 12px;
  font-weight: 400;
}

.player-item.away {
  opacity: 0.6;
}

.away-tag {
  font-size: 11px;
  color: var(--warning);
  font-weight: 600;
  margin-left: 4px;
}

.remove-btn {
  padding: 3px 10px;
  border: 1px solid var(--danger);
  border-radius: 4px;
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.remove-btn:hover {
  background: var(--danger);
  color: #fff;
}
</style>
