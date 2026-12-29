<script setup lang="ts">
defineProps<{ message: string }>()
defineEmits<{ keep: []; clear: [] }>()
</script>

<template>
  <Teleport to="body">
    <div class="backdrop">
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        <h2 id="reset-title">Nullstille statistikken?</h2>
        <p>{{ message }}</p>
        <div class="actions">
          <button type="button" @click="$emit('keep')">Behold</button>
          <button type="button" class="primary" @click="$emit('clear')">Nullstill</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.55);
}

.dialog {
  width: 100%;
  max-width: 340px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 14px;
  color: var(--text);
  text-align: center;
}

h2 {
  margin: 0 0 8px;
  font-size: 19px;
  color: var(--text);
}

p {
  margin: 0 0 18px;
  font-size: 15px;
  color: var(--text-secondary);
}

.actions {
  display: flex;
  gap: 10px;
}

.actions button {
  flex: 1;
  min-height: 44px;
  background: transparent;
  border: 1px solid var(--accent);
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
}

.actions .primary {
  background: var(--accent);
  color: #fff;
}
</style>
