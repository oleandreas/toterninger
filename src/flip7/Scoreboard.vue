<script setup lang="ts">
import { computed } from 'vue'
import { computeTotals, computeWinners, type Player, type Round } from './useFlip7'

const props = defineProps<{
  players: Player[]
  rounds: Round[]
  target: number
  pending: Record<string, number>
  meId?: string
}>()

const totals = computed(() => computeTotals(props.players, props.rounds))
const winners = computed(() => computeWinners(props.players, totals.value, props.target))

const rows = computed(() =>
  props.players
    .map(p => ({ ...p, pending: props.pending[p.id], total: totals.value[p.id] + (props.pending[p.id] ?? 0) }))
    .sort((a, b) => b.total - a.total),
)
</script>

<template>
  <section class="board">
    <div v-if="winners.length" class="winner-banner">
      🏆
      <template v-if="winners.length === 1">
        <strong>{{ winners[0].name }}</strong> vant med {{ totals[winners[0].id] }} poeng!
      </template>
      <template v-else>
        Uavgjort på topp: <strong>{{ winners.map(w => w.name).join(', ') }}</strong>
      </template>
    </div>

    <div v-for="(p, i) in rows" :key="p.id" class="player-card" :class="{ leader: i === 0 && p.total > 0 }">
      <div class="pc-top">
        <span class="pc-rank" :class="`rank-${i + 1}`">{{ ['🥇', '🥈', '🥉'][i] ?? i + 1 }}</span>
        <span class="pc-name">{{ p.name }}<span v-if="p.id === meId" class="pc-me"> (deg)</span></span>
        <span v-if="p.pending !== undefined" class="pc-pending">+{{ p.pending }}</span>
        <span class="pc-total"><span class="pc-total-num">{{ p.total }}</span><span class="pc-total-max">/{{ target }}</span></span>
      </div>
      <div class="pc-bar"><div class="pc-bar-fill" :style="{ width: Math.min(100, (p.total / target) * 100) + '%' }"></div></div>
    </div>
  </section>
</template>

<style scoped>
.winner-banner {
  padding: 14px;
  margin-bottom: 10px;
  background: var(--warning-bg);
  border: 1px solid var(--warning);
  border-radius: 12px;
  text-align: center;
  font-size: 16px;
  color: var(--text);
}

.board { display: flex; flex-direction: column; gap: 8px; }

.player-card {
  padding: 12px 14px;
  background: var(--bg-card);
  border: 1.5px solid var(--border);
  border-radius: 12px;
  box-shadow: inset 0 0 0 3px var(--bg-card), inset 0 0 0 4px var(--border-light);
}

.player-card.leader {
  border-color: var(--warning);
  box-shadow: inset 0 0 0 3px var(--bg-card), inset 0 0 0 4px var(--warning), 0 2px 12px rgba(201, 162, 39, 0.3);
}

.pc-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.pc-rank {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  border: 1.5px solid var(--border);
  border-radius: 50%;
  font-size: 13px;
  font-weight: 800;
}

.pc-rank.rank-1,
.pc-rank.rank-2,
.pc-rank.rank-3 {
  background: transparent;
  border: none;
  font-size: 22px;
  width: 28px;
}

.pc-name { flex: 1; font-size: 16px; font-weight: 700; color: var(--text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.pc-total {
  flex: 0 0 auto;
  margin-left: auto;
  padding-left: 8px;
  display: flex;
  align-items: baseline;
  gap: 1px;
  white-space: nowrap;
}

.pc-total-num { font-size: 22px; font-weight: 900; color: var(--text); }
.pc-total-max { font-size: 12px; font-weight: 700; color: var(--text-muted); }

.pc-bar { height: 6px; background: var(--bar-track); border-radius: 3px; overflow: hidden; }
.pc-bar-fill { height: 100%; background: var(--bar-fill); border-radius: 3px; transition: width 0.3s; }

.pc-me { font-weight: 400; color: var(--text-muted); }

.pc-pending {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-bg);
  color: var(--accent);
  font-size: 13px;
  font-weight: 700;
}
</style>
