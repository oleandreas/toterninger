// In the local multi-device demo the host may sit on localhost, which phones can't reach
export function shareOrigin(): string {
  const lanHost = import.meta.env.VITE_LAN_HOST as string
  const { hostname, protocol, port, origin } = window.location
  if (lanHost && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return `${protocol}//${lanHost}${port ? `:${port}` : ''}`
  }
  return origin
}
