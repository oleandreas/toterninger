import { ref, readonly } from 'vue'

export interface RouteHome { name: 'home' }
export interface RouteSession { name: 'session'; sessionId: string }
export interface RouteLocal { name: 'local' }
export interface RouteGames { name: 'games' }
export type Route = RouteHome | RouteSession | RouteLocal | RouteGames

const route = ref<Route>(parseHash())

function parseHash(): Route {
  const hash = window.location.hash
  const match = hash.match(/^#\/session\/(\d{3}-\d{3}-\d{3})$/)
  if (match) {
    return { name: 'session', sessionId: match[1] }
  }
  if (hash === '#/lokal') {
    return { name: 'local' }
  }
  if (hash === '#/spill') {
    return { name: 'games' }
  }
  return { name: 'home' }
}

window.addEventListener('hashchange', () => {
  route.value = parseHash()
})

export function useRouter() {
  function navigate(r: Route) {
    if (r.name === 'home') {
      window.location.hash = ''
    } else if (r.name === 'local') {
      window.location.hash = '/lokal'
    } else if (r.name === 'games') {
      window.location.hash = '/spill'
    } else {
      window.location.hash = `/session/${r.sessionId}`
    }
  }

  return { route: readonly(route), navigate }
}

export function generateSessionId(): string {
  const part = () => String(Math.floor(Math.random() * 1000)).padStart(3, '0')
  return `${part()}-${part()}-${part()}`
}
