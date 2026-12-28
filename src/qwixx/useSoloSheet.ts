import { reactive, watch } from 'vue'
import { emptySheet, type Color, type Sheet } from './qwixx'

const STORAGE_KEY = 'toterninger-qwixx-solo'

interface SoloState {
  sheet: Sheet
  closed: Color[] // rows locked by someone else at the table
}

function load(): SoloState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (saved) return { sheet: { ...emptySheet(), ...saved.sheet }, closed: saved.closed ?? [] }
  } catch {}
  return { sheet: emptySheet(), closed: [] }
}

export function useSoloSheet() {
  const state = reactive(load())
  watch(state, () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state)), { deep: true })

  function reset() {
    state.sheet = emptySheet()
    state.closed = []
  }

  return { state, reset }
}
