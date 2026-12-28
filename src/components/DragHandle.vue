<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <button class="drag-handle" type="button" :aria-label="label" title="Dra for å flytte">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="5" r="2" /><circle cx="15" cy="5" r="2" />
      <circle cx="9" cy="12" r="2" /><circle cx="15" cy="12" r="2" />
      <circle cx="9" cy="19" r="2" /><circle cx="15" cy="19" r="2" />
    </svg>
  </button>
</template>

<style scoped>
.drag-handle {
  flex: 0 0 auto;
  width: 36px;
  height: 40px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: none;
  color: var(--text-muted);
  cursor: grab;
  touch-action: none; /* otherwise the browser scrolls and cancels the drag */
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.drag-handle:active { cursor: grabbing; color: var(--accent); }
</style>
