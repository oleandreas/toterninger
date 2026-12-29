import { onMounted, onUnmounted, ref } from 'vue'
import { useStatistics } from './useStatistics'

export const STALE_AFTER_MS = 2 * 60 * 60 * 1000
const KEPT_KEY = 'toterninger-stats-kept'

export function timeAgo(ms: number): string {
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 24) return `${hours} ${hours === 1 ? 'time' : 'timer'}`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'et døgn' : `${days} dager`
}

export function useStaleStats(enabled: boolean) {
  const { stats, reset } = useStatistics()
  const staleFor = ref<string | null>(null)

  const lastRollAt = () => stats.rolls[stats.rolls.length - 1]?.timestamp

  function check(): boolean {
    if (!enabled) return false
    const last = lastRollAt()
    const stale = last !== undefined
      && Date.now() - last > STALE_AFTER_MS
      && localStorage.getItem(KEPT_KEY) !== String(last)
    staleFor.value = stale ? timeAgo(Date.now() - last) : null
    return stale
  }

  function keep() {
    localStorage.setItem(KEPT_KEY, String(lastRollAt()))
    staleFor.value = null
  }

  function clear() {
    reset()
    staleFor.value = null
  }

  function onVisible() {
    if (document.visibilityState === 'visible') check()
  }

  onMounted(() => {
    check()
    document.addEventListener('visibilitychange', onVisible)
  })
  onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))

  return { staleFor, check, keep, clear }
}
