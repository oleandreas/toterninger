<script setup lang="ts">
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ photo: [file: File] }>()

// Start the download while the player is taking the photo
function preload() {
  import('./cardScanner').then(m => m.preloadScanner()).catch(() => {})
}

function onChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('photo', file)
}
</script>

<template>
  <label class="photo-button" @click="preload">
    <slot />
    <input type="file" accept="image/*" capture="environment" :disabled="disabled" @change="onChange" />
  </label>
</template>

<style scoped>
.photo-button { position: relative; cursor: pointer; }
.photo-button:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
input { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
</style>
