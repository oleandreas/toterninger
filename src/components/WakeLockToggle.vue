<script setup lang="ts">
import { wakeLockSupported, wakeLockWanted, toggleGameWakeLock } from '../composables/useWakeLock'
</script>

<template>
  <button
    v-if="wakeLockSupported"
    class="wake-toggle"
    type="button"
    role="switch"
    :aria-checked="wakeLockWanted"
    @click.stop="toggleGameWakeLock"
  >
    <span>Hold skjermen våken</span>
    <span class="track" :class="{ on: wakeLockWanted }"><span class="thumb" /></span>
  </button>
</template>

<style scoped>
.wake-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border: none;
  background: none;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.track {
  position: relative;
  width: 40px;
  height: 22px;
  border-radius: 11px;
  background: var(--border);
  transition: background 0.2s;
  flex-shrink: 0;
}

.track.on { background: var(--accent); }

.thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.track.on .thumb { transform: translateX(18px); }
</style>
