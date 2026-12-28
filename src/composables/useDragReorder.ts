import { computed, nextTick, ref, watch, type CSSProperties } from 'vue'

/**
 * Drag-to-reorder for a vertical list. The parent element of the rows needs `data-drag-list`,
 * each row gets `rowStyle(i)` and its DragHandle gets `handleProps(i)`.
 * Rows are only shifted visually while dragging; `onMove` fires once, on drop.
 */
export function useDragReorder(ids: () => string[], onMove: (from: number, to: number) => void) {
  const from = ref(-1)
  const to = ref(-1)
  const offset = ref(0)
  const dragging = computed(() => from.value !== -1)

  let pointerId = -1
  let startY = 0
  let rowStep = 0
  let centers: number[] = []

  function reset() {
    from.value = -1
    to.value = -1
    offset.value = 0
    pointerId = -1
  }

  // In multiplayer the list can change under the finger, which makes the indexes stale
  watch(() => ids().join('\n'), reset)

  function onPointerdown(e: PointerEvent, index: number) {
    if (e.button !== 0 || dragging.value) return
    const handle = e.currentTarget as HTMLElement
    const list = handle.closest('[data-drag-list]')
    if (!list) return
    const rects = Array.from(list.children, row => row.getBoundingClientRect())
    if (rects.length < 2) return
    centers = rects.map(r => r.top + r.height / 2)
    rowStep = rects[1].top - rects[0].top
    startY = e.clientY
    pointerId = e.pointerId
    from.value = index
    to.value = index
    handle.setPointerCapture(e.pointerId)
  }

  function onPointermove(e: PointerEvent) {
    if (!dragging.value || e.pointerId !== pointerId) return
    offset.value = e.clientY - startY
    const center = centers[from.value] + offset.value
    to.value = centers.filter((c, i) => i !== from.value && c < center).length
  }

  function onPointerup(e: PointerEvent) {
    if (!dragging.value || e.pointerId !== pointerId) return
    const [source, target] = [from.value, to.value]
    reset()
    if (source !== target) onMove(source, target)
  }

  function onPointercancel(e: PointerEvent) {
    if (e.pointerId === pointerId) reset()
  }

  async function onKeydown(e: KeyboardEvent, index: number) {
    const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!delta || dragging.value) return
    e.preventDefault()
    const target = index + delta
    if (target < 0 || target >= ids().length) return
    const handle = e.currentTarget as HTMLElement
    onMove(index, target)
    await nextTick()
    handle.focus()
  }

  function handleProps(index: number) {
    return {
      onPointerdown: (e: PointerEvent) => onPointerdown(e, index),
      onPointermove,
      onPointerup,
      onPointercancel,
      onKeydown: (e: KeyboardEvent) => onKeydown(e, index),
    }
  }

  function rowStyle(index: number): CSSProperties | undefined {
    if (!dragging.value) return undefined
    if (index === from.value) {
      return { transform: `translateY(${offset.value}px) scale(1.02)`, position: 'relative', zIndex: 1, transition: 'none' }
    }
    let shift = 0
    if (index > from.value && index <= to.value) shift = -rowStep
    else if (index < from.value && index >= to.value) shift = rowStep
    return { transform: `translateY(${shift}px)`, transition: 'transform 0.15s' }
  }

  return { handleProps, rowStyle }
}
