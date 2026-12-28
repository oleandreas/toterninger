export const COLORS = ['red', 'yellow', 'green', 'blue'] as const
export type Color = typeof COLORS[number]

export const COLOR_NAMES: Record<Color, string> = { red: 'Rød', yellow: 'Gul', green: 'Grønn', blue: 'Blå' }

const ASCENDING = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
export const ROW_NUMBERS: Record<Color, number[]> = {
  red: ASCENDING,
  yellow: ASCENDING,
  green: [...ASCENDING].reverse(),
  blue: [...ASCENDING].reverse(),
}

export const LAST = 10
export const MIN_CROSSES_TO_LOCK = 5
export const MAX_FAILS = 4

/** Each row holds the crossed positions (0–10, left to right) in ascending order. */
export type Sheet = Record<Color, number[]> & { fails: number }

export const emptySheet = (): Sheet => ({ red: [], yellow: [], green: [], blue: [], fails: 0 })

export const hasLocked = (sheet: Sheet, color: Color) => sheet[color].includes(LAST)

export const lastCross = (sheet: Sheet, color: Color) => sheet[color].at(-1) ?? -1

/** The padlock counts as an extra cross. */
export const crossCount = (sheet: Sheet, color: Color) => sheet[color].length + (hasLocked(sheet, color) ? 1 : 0)

export function rowPoints(sheet: Sheet, color: Color) {
  const n = crossCount(sheet, color)
  return n * (n + 1) / 2
}

export const totalPoints = (sheet: Sheet) =>
  COLORS.reduce((sum, color) => sum + rowPoints(sheet, color), 0) - sheet.fails * 5

export const canLock = (sheet: Sheet, color: Color) =>
  !hasLocked(sheet, color) && sheet[color].length >= MIN_CROSSES_TO_LOCK

export const canCross = (sheet: Sheet, color: Color, index: number) =>
  index === LAST ? canLock(sheet, color) : index > lastCross(sheet, color)

export const withCross = (sheet: Sheet, color: Color, index: number): Sheet =>
  ({ ...sheet, [color]: [...sheet[color], index] })

export const withoutLastCross = (sheet: Sheet, color: Color): Sheet =>
  ({ ...sheet, [color]: sheet[color].slice(0, -1) })

export interface RowLock {
  by: string
  ask: string[] // players who may lock too, in table order after `by`
  answers: Record<string, 'lock' | 'pass'>
}

export type Locks = Partial<Record<Color, RowLock>>

export function playersToAsk(
  order: readonly string[],
  by: string,
  color: Color,
  sheets: Record<string, Sheet>,
  claims: Record<string, string>,
): string[] {
  const start = order.indexOf(by)
  return [...order.slice(start + 1), ...order.slice(0, start)]
    .filter(id => claims[id] && sheets[id] && canLock(sheets[id], color))
}

export const nextToAnswer = (lock: RowLock) => lock.ask.find(id => !lock.answers[id]) ?? null

export const closedColors = (locks: Locks) => COLORS.filter(c => locks[c] && !nextToAnswer(locks[c]))

export const isFinished = (sheets: readonly Sheet[], closed: readonly Color[]) =>
  closed.length >= 2 || sheets.some(s => s.fails >= MAX_FAILS)
