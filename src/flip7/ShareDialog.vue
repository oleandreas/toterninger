<script setup lang="ts">
import { computed, ref } from 'vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import QRCode from '../components/multiplayer/QRCode.vue'
import { shareOrigin } from '../shareOrigin'
import type { Player } from './useFlip7'

const props = defineProps<{
  sessionId: string | null
  players: Player[]
  claims: Record<string, string>
  error: string | null
  allowCamera: boolean
}>()

const emit = defineEmits<{ close: []; retry: []; disconnect: [playerId: string]; toggleCamera: [] }>()

const url = computed(() => `${shareOrigin()}/flip7/#/${props.sessionId}`)
const copied = ref(false)

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    copied.value = true
  } catch {}
}
</script>

<template>
  <div class="share-overlay" @click.self="emit('close')">
    <div class="share-card" role="dialog" aria-label="La spillerne føre egne poeng">
      <h2>La spillerne føre egne poeng</h2>

      <p v-if="error" class="error">{{ error }}</p>

      <template v-if="sessionId">
        <p>Skann koden, velg navnet ditt og trykk «KLAR!» når poengene for runden er fylt inn.</p>
        <QRCode :url="url" class="qr" />
        <button class="url" @click="copy">
          <span>{{ url }}</span><strong>{{ copied ? 'Kopiert' : 'Kopier' }}</strong>
        </button>

        <ToggleSwitch class="camera" label="Tillat kamera til å lese kort" :on="allowCamera" @toggle="emit('toggleCamera')" />

        <ul>
          <li v-for="p in players" :key="p.id">
            <span class="name">{{ p.name }}</span>
            <template v-if="claims[p.id]">
              <span class="connected">📱 Koblet til</span>
              <button class="disconnect" :aria-label="`Koble fra ${p.name}`" @click="emit('disconnect', p.id)">Koble fra</button>
            </template>
            <span v-else class="waiting">Ikke koblet til</span>
          </li>
        </ul>
        <p>For spillere uten egen enhet fører du poengene selv, som før.</p>
      </template>
      <button v-else-if="error" class="done" @click="emit('retry')">Prøv igjen</button>
      <p v-else>Lager QR-kode …</p>

      <button class="done" @click="emit('close')">Lukk</button>
    </div>
  </div>
</template>

<style scoped>
.share-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
}

.share-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 600px;
  max-height: 92dvh;
  overflow-y: auto;
  padding: 18px 18px calc(20px + env(safe-area-inset-bottom, 0));
  border-radius: 16px 16px 0 0;
  background: var(--bg-card);
}

@media (min-width: 620px) {
  .share-overlay { align-items: center; }
  .share-card { border-radius: 16px; }
}

h2 { margin: 0; font-size: 20px; color: var(--text); }
p { margin: 0; font-size: 14px; line-height: 1.5; color: var(--text-secondary); }
.error { color: var(--danger); }
.qr { align-self: center; flex-shrink: 0; }

.camera { justify-content: space-between; flex-shrink: 0; font-size: 15px; color: var(--text); }

.url {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.url span { flex: 1; word-break: break-all; }
.url strong { color: var(--accent); }

ul { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }

li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  font-size: 15px;
  color: var(--text);
}

.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.connected { color: var(--accent); font-size: 13px; font-weight: 700; }
.waiting { color: var(--text-muted); font-size: 13px; }

.disconnect {
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}

.done {
  flex-shrink: 0;
  padding: 13px;
  border: none;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
</style>
