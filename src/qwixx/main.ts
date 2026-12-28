import { createApp } from 'vue'
import '../style.css'
import './qwixx.css'
import { useSettings } from '../composables/useSettings'
import '../composables/useWakeLock' // side-effect: applies the keep-awake settings
import QwixxShared from './QwixxShared.vue'
import QwixxSolo from './QwixxSolo.vue'
import QwixxStart from './QwixxStart.vue'

useSettings()

const hash = window.location.hash
const sessionId = hash.match(/^#\/(\d{3}-\d{3}-\d{3})$/)?.[1]
const app = sessionId
  ? createApp(QwixxShared, { sessionId })
  : createApp(hash === '#/alene' ? QwixxSolo : QwixxStart)
app.mount('#app')

window.addEventListener('hashchange', () => window.location.reload())
