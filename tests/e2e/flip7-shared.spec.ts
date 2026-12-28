import { test, expect, type Page } from '@playwright/test'

const shots = process.env.SHOT_DIR

const submit = async (page: Page, score: string) => {
  await page.getByLabel('Dine poeng denne runden').fill(score)
  await page.getByRole('button', { name: 'KLAR!' }).click()
}

test('players choose how to enter points, and the GM decides whether the camera is allowed', async ({ browser }) => {
  const newPage = async () => (await browser.newContext()).newPage()
  const [gm, anne] = [await newPage(), await newPage()]
  await gm.goto('/flip7/')
  await gm.getByPlaceholder('Spillernavn').fill('Anne')
  await gm.getByRole('button', { name: 'Legg til' }).click()
  await gm.getByRole('switch', { name: 'Tillat kamera' }).click()
  await gm.getByRole('button', { name: 'Start spill' }).click()
  await expect(gm.getByLabel('Ta bilde av kortene til Anne')).toHaveCount(0)
  await gm.getByRole('button', { name: '🃏 Kort' }).click()
  await expect(gm.getByText('Ta bilde av kortene')).toHaveCount(0)
  await gm.getByRole('button', { name: 'Avbryt' }).click()
  await gm.getByRole('button', { name: /La spillerne føre egne poeng/ }).click()

  await anne.goto((await gm.locator('.url span').textContent())!)
  await anne.getByRole('button', { name: 'Anne' }).click()
  await expect(anne.getByRole('button', { name: 'Velg kort' })).toBeVisible()
  await expect(anne.getByText('Bruk kamera')).toHaveCount(0)
  await gm.getByRole('switch', { name: 'Tillat kamera' }).click()
  await expect(anne.getByText('Bruk kamera')).toBeVisible()
  await expect(gm.getByRole('img', { name: 'Ta bilde av kortene til Anne' })).toHaveCount(1)
  if (shots) {
    await anne.screenshot({ path: `${shots}/k1.png` })
    await gm.screenshot({ path: `${shots}/k2.png` })
  }

  await anne.getByRole('button', { name: 'Skriv inn' }).click()
  await expect(anne.getByLabel('Dine poeng denne runden')).toBeFocused()

  await anne.getByRole('button', { name: 'Velg kort' }).click()
  await expect(anne.getByText('Ta bilde av kortene')).toHaveCount(0)
  for (const card of ['12', '5', '+4', '×2']) await anne.getByRole('button', { name: card, exact: true }).click()
  await anne.getByRole('button', { name: 'Lagre 38 poeng' }).click()
  await anne.getByRole('button', { name: 'KLAR!' }).click()
  await expect(gm.locator('tfoot strong')).toHaveText(['38'])
})

test('players enter their own scores and the GM leaderboard updates', async ({ browser }) => {
  const newPage = async () => (await browser.newContext()).newPage()
  const [gm, anne, bjorn] = [await newPage(), await newPage(), await newPage()]

  await gm.goto('/flip7/')
  for (const name of ['Anne', 'Bjørn', 'Cato']) {
    await gm.getByPlaceholder('Spillernavn').fill(name)
    await gm.getByRole('button', { name: 'Legg til' }).click()
  }
  await gm.getByRole('button', { name: 'Start spill' }).click()
  await gm.getByRole('button', { name: /La spillerne føre egne poeng/ }).click()
  await expect(gm.getByAltText('QR-kode')).toBeVisible()
  const url = (await gm.locator('.url span').textContent())!

  await anne.goto(url)
  await anne.getByRole('button', { name: 'Anne' }).click()
  await expect(anne.getByText('Du er Anne')).toBeVisible()
  await bjorn.goto(url)
  await expect(bjorn.getByRole('button', { name: /Anne/ })).toBeDisabled()
  if (shots) await bjorn.screenshot({ path: `${shots}/s1.png` })
  await bjorn.getByRole('button', { name: 'Bjørn' }).click()
  await expect(gm.getByText('📱 Koblet til')).toHaveCount(2)
  if (shots) await gm.screenshot({ path: `${shots}/s2.png` })
  await gm.getByRole('button', { name: 'Lukk' }).click()

  // One KLAR updates the leaderboard at once, without finishing the round
  await submit(anne, '30')
  await expect(gm.locator('.player-card').first()).toContainText('Anne+3030/200')
  await expect(gm.getByRole('heading', { name: 'Runde 1' })).toBeVisible()
  await expect(anne.getByText('Venter på Bjørn, Cato')).toBeVisible()
  if (shots) {
    await gm.screenshot({ path: `${shots}/s3.png` })
    await anne.screenshot({ path: `${shots}/s4.png` })
    await bjorn.screenshot({ path: `${shots}/s5.png` })
  }

  // Anne corrects the score; the GM enters it for Cato, who has no device
  await anne.getByRole('button', { name: 'Endre poeng' }).click()
  await expect(gm.locator('.pc-pending')).toHaveCount(0)
  await submit(anne, '25')
  await expect(gm.locator('.pc-pending')).toHaveText('+25')
  await gm.locator('.entry-input').nth(2).fill('10')
  await gm.locator('.entry-input').nth(2).blur()

  // The last KLAR finishes the round on every device
  await submit(bjorn, '40')
  await expect(gm.locator('tfoot strong')).toHaveText(['25', '40', '10'])
  for (const page of [gm, anne, bjorn]) {
    await expect(page.getByRole('heading', { name: 'Runde 2' })).toBeVisible()
  }

  // The GM reloads while a player submits; a player reloads and is still connected
  await gm.goto('about:blank')
  await submit(anne, '5')
  await anne.reload()
  await expect(anne.getByText('Du er klar med 5 poeng')).toBeVisible()
  await gm.goto('/flip7/')
  await expect(gm.locator('.pc-pending')).toHaveText('+5')

  gm.once('dialog', d => d.accept())
  await gm.getByRole('button', { name: 'Lagre runde 2' }).click()
  await expect(gm.locator('tfoot strong')).toHaveText(['30', '40', '10'])
  await expect(bjorn.getByRole('heading', { name: 'Runde 3' })).toBeVisible()

  gm.once('dialog', d => d.accept())
  await gm.getByRole('button', { name: 'Meny' }).click()
  await gm.getByRole('button', { name: 'Nullstill alt' }).click()
  await expect(anne.getByText('Spillet er avsluttet.')).toBeVisible()
})
