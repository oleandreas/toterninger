<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const supported = !!document.fullscreenEnabled
const active = ref(!!document.fullscreenElement)

const update = () => { active.value = !!document.fullscreenElement }
onMounted(() => document.addEventListener('fullscreenchange', update))
onUnmounted(() => document.removeEventListener('fullscreenchange', update))

async function toggle() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {}
}
</script>

<template>
  <button v-if="supported" class="fullscreen" type="button" :aria-label="active ? 'Avslutt fullskjerm' : 'Fullskjerm'" @click="toggle">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path :d="active ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'" />
    </svg>
  </button>
</template>

<style scoped>
.fullscreen {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--accent);
  cursor: pointer;
}
</style>
