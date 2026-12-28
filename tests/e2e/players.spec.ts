import { test, expect } from '@playwright/test'

test('Flip 7: players can be added, reordered and removed mid-game', async ({ page }) => {
  await page.goto('/flip7/')
  for (const name of ['Anne', 'Bjørn']) {
    await page.getByPlaceholder('Spillernavn').fill(name)
    await page.getByRole('button', { name: 'Legg til' }).click()
  }
  await page.getByRole('button', { name: 'Start kampen' }).click()
  await page.locator('.entry-input').nth(0).fill('20')
  await page.locator('.entry-input').nth(1).fill('35')
  await page.getByRole('button', { name: 'Lagre runde 1' }).click()

  await page.getByRole('button', { name: 'Endre spillere' }).click()
  await page.getByPlaceholder('Spillernavn').fill('Cato')
  await page.getByRole('button', { name: 'Legg til' }).click()
  await page.getByRole('button', { name: 'Flytt Cato opp' }).click()
  await page.getByLabel('Navn på spiller 1').fill('Anna')
  await page.getByRole('button', { name: 'Ferdig' }).click()

  await expect(page.locator('.entry-name')).toHaveText(['Anna', 'Cato', 'Bjørn'])
  await expect(page.locator('tfoot strong')).toHaveText(['20', '0', '35'])

  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Endre spillere' }).click()
  await page.getByRole('button', { name: 'Fjern Anna' }).click()
  await page.getByRole('button', { name: 'Ferdig' }).click()
  await expect(page.locator('.entry-name')).toHaveText(['Cato', 'Bjørn'])
  await expect(page.locator('tfoot strong')).toHaveText(['0', '35'])
})

test('pass-and-play: editing players keeps the turn, and names are remembered', async ({ page }) => {
  await page.goto('/#/lokal')
  await page.getByPlaceholder('Deltaker 1').fill('Anne')
  await page.getByPlaceholder('Deltaker 2').fill('Bjørn')
  await page.getByRole('button', { name: 'Start spillet' }).click()
  await page.getByRole('button', { name: /Neste: Bjørn/ }).click()

  await page.getByRole('button', { name: 'Endre deltakere' }).click()
  await page.getByRole('button', { name: '+ Legg til deltaker' }).click()
  await page.getByPlaceholder('Deltaker 3').fill('Cato')
  await page.getByRole('button', { name: 'Flytt deltaker 2 opp' }).click()
  await page.getByRole('button', { name: 'Fortsett spillet' }).click()
  await expect(page.locator('.order-chip')).toHaveText(['Bjørn', 'Anne', 'Cato'])
  await expect(page.locator('.turn-name')).toHaveText('Bjørn')

  await page.reload()
  await expect(page.getByPlaceholder('Deltaker 1')).toHaveValue('Bjørn')
  await expect(page.getByPlaceholder('Deltaker 3')).toHaveValue('Cato')
})
