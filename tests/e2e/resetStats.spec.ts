import { test, expect, type Page } from '@playwright/test'

const HOUR = 3_600_000
const rollCount = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('toterninger-stats') ?? '{"rolls":[]}').rolls.length)

async function openWithRoll(page: Page, age: number) {
  await page.goto('/')
  await page.evaluate(timestamp => localStorage.setItem('toterninger-stats', JSON.stringify({
    rolls: [{ die1: 3, die2: 4, sum: 7, timestamp, rollNumber: 1 }],
  })), Date.now() - age)
  await page.reload()
}

test('asks to reset statistics when the last roll is over two hours old', async ({ page }) => {
  await openWithRoll(page, 3.5 * HOUR)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Siste kast var for 3 timer siden')
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/stale.png` })
  await dialog.getByRole('button', { name: 'Nullstill' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => rollCount(page)).toBe(0)
})

test('keeping the statistics is remembered, and rolling continues them', async ({ page }) => {
  await openWithRoll(page, 30 * HOUR)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('et døgn')
  await dialog.getByRole('button', { name: 'Behold' }).click()
  await page.reload()
  await expect(page.locator('.dice-roller')).toBeVisible()
  await expect(dialog).toBeHidden()
  await page.locator('.dice-container').click()
  await expect.poll(() => rollCount(page)).toBe(2)
})

test('does not ask within two hours, but asks before a roll once they have passed', async ({ page }) => {
  await page.clock.install()
  await openWithRoll(page, 1.9 * HOUR)
  await expect(page.locator('.dice-roller')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.clock.fastForward(0.2 * HOUR)
  await page.locator('.dice-container').click()
  await expect(page.getByRole('dialog')).toContainText('2 timer')
  expect(await rollCount(page)).toBe(1)
})

test('statistics can be reset from the dice view', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Nullstill statistikk' })
  await expect(page.locator('.dice-roller')).toBeVisible()
  await expect(button).toBeHidden()
  await page.locator('.dice-container').click()
  await expect(page.locator('.sum-number')).not.toHaveText('?')

  await button.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('1 kast blir slettet')
  await dialog.getByRole('button', { name: 'Behold' }).click()
  await expect(dialog).toBeHidden()
  expect(await rollCount(page)).toBe(1)
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/dice.png` })

  await button.click()
  await dialog.getByRole('button', { name: 'Nullstill' }).click()
  await expect.poll(() => rollCount(page)).toBe(0)
  await expect(button).toBeHidden()
  await expect(page.locator('.sum-number')).toHaveText('?')
})
