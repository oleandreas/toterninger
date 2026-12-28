import { createApp } from 'vue'
import '../style.css'
import './flip7-theme.css'
import { useSettings } from '../composables/useSettings'
import '../composables/useWakeLock' // side-effect: applies the keep-awake settings
import Flip7App from './Flip7App.vue'
import Flip7Player from './Flip7Player.vue'

// Reuse the shared theme (light / dark / neon) chosen on the main app.
useSettings()

const sessionId = window.location.hash.match(/^#\/(\d{3}-\d{3}-\d{3})$/)?.[1]
const app = sessionId ? createApp(Flip7Player, { sessionId }) : createApp(Flip7App)
app.mount('#app')

window.addEventListener('hashchange', () => window.location.reload())
