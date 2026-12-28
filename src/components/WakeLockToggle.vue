<script setup lang="ts">
import ToggleSwitch from './ToggleSwitch.vue'
import { wakeLockSupported, wakeLockWanted, toggleGameWakeLock } from '../composables/useWakeLock'
</script>

<template>
  <ToggleSwitch v-if="wakeLockSupported" label="Hold skjermen våken" :on="wakeLockWanted" @toggle="toggleGameWakeLock" />
</template>
