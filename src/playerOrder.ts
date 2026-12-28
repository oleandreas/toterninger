export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
  const result = [...list]
  const target = index + delta
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return result
  result.splice(target, 0, ...result.splice(index, 1))
  return result
}

/** Index in `after` of whoever has the turn; if they left, the next remaining player takes over. */
export function turnIndexAfterEdit(
  before: readonly { id: string }[],
  currentIndex: number,
  after: readonly { id: string }[],
): number {
  for (let i = 0; i < before.length; i++) {
    const candidate = before[(currentIndex + i) % before.length]
    const index = after.findIndex(p => p.id === candidate.id)
    if (index !== -1) return index
  }
  return 0
}
