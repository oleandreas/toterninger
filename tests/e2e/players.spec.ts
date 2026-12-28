import { test, expect, type Locator, type Page } from '@playwright/test'

// Real touch input, so that touch-action on the handle is exercised too
async function touchDrag(page: Page, handle: Locator, target: Locator) {
  const [from, to] = [(await handle.boundingBox())!, (await target.boundingBox())!]
  const x = from.x + from.width / 2
  const startY = from.y + from.height / 2
  const endY = to.y + to.height / 2 + Math.sign(to.y - from.y) * 5
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] })
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x, y: startY + ((endY - startY) * i) / 8 }],
    })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

const handle = (page: Page, name: string) => page.getByRole('button', { name: `Flytt ${name}`, exact: true })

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
  await touchDrag(page, handle(page, 'Cato'), handle(page, 'Bjørn'))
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
  await touchDrag(page, handle(page, 'deltaker 1'), handle(page, 'deltaker 3'))
  await expect(page.getByPlaceholder('Deltaker 3')).toHaveValue('Anne')
  await handle(page, 'deltaker 3').press('ArrowUp')
  await page.getByRole('button', { name: 'Fortsett spillet' }).click()
  await expect(page.locator('.order-chip')).toHaveText(['Bjørn', 'Anne', 'Cato'])
  await expect(page.locator('.turn-name')).toHaveText('Bjørn')

  await page.reload()
  await expect(page.getByPlaceholder('Deltaker 1')).toHaveValue('Bjørn')
  await expect(page.getByPlaceholder('Deltaker 3')).toHaveValue('Cato')
})

test('multiplayer: the host drags players into a new order in the lobby', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage()
  const guest = await (await browser.newContext()).newPage()
  await host.goto('/#/session/new')
  await host.getByPlaceholder('Skriv inn navnet ditt').fill('Anne')
  await host.getByRole('button', { name: 'Opprett spill' }).click()
  await expect(host).toHaveURL(/#\/session\/\d{3}-\d{3}-\d{3}$/)
  await guest.goto(host.url())
  await guest.getByPlaceholder('Skriv inn navnet ditt').fill('Bjørn')
  await guest.getByRole('button', { name: 'Bli med' }).click()
  await expect(host.getByText('Spillere (2)')).toBeVisible()

  await handle(host, 'Bjørn').scrollIntoViewIfNeeded()
  await touchDrag(host, handle(host, 'Bjørn'), handle(host, 'Anne'))
  for (const page of [host, guest]) {
    await expect(page.locator('.player-name')).toHaveText([/Bjørn/, /Anne/])
  }
  await expect(handle(guest, 'Anne')).toHaveCount(0)
})

test('the keep-awake switch is shown in every game and does not roll the dice', async ({ page }) => {
  const wake = page.getByRole('switch', { name: 'Hold skjermen våken' })
  await page.goto('/')
  await expect(wake).toBeChecked()
  await wake.click()
  await expect(wake).not.toBeChecked()
  await expect(page.getByText('Trykk for å kaste', { exact: true })).toBeVisible()
  await page.goto('/flip7/')
  await expect(wake).not.toBeChecked()
  await wake.click()
  await expect(wake).toBeChecked()
})
