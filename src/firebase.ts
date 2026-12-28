import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore, initializeFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyB547mzjjTtAc8KyOStq4KBMe3qhND4Rz8',
  authDomain: 'toterninger-no.firebaseapp.com',
  projectId: 'toterninger-no',
  storageBucket: 'toterninger-no.firebasestorage.app',
  messagingSenderId: '457193424606',
  appId: '1:457193424606:web:7a42784d0cb32c7a64e44f',
}

// Local Firestore emulator (see .env.emulator / .env.demo and vitest.config.ts):
//   'proxy'     → talk to the emulator through the Vite dev server (same origin, so it
//                 works from phones on the LAN and over HTTPS without mixed-content errors)
//   'host:port' → connect straight to the emulator (Node tests)
// A demo-* project id guarantees the SDK can never reach the production database.
const emulator = import.meta.env.VITE_FIRESTORE_EMULATOR as string | undefined

export const usingEmulator = !!emulator

const app = initializeApp(
  emulator ? { projectId: 'demo-toterninger', apiKey: 'demo-key' } : firebaseConfig,
)

function createDb() {
  if (emulator === 'proxy') {
    return initializeFirestore(app, {
      host: window.location.host,
      ssl: window.location.protocol === 'https:',
    })
  }
  const db = getFirestore(app)
  if (emulator) {
    const [host, port] = emulator.split(':')
    connectFirestoreEmulator(db, host, Number(port))
  }
  return db
}

export const db = createDb()
