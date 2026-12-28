import { test, expect, type Page } from '@playwright/test'

const shots = process.env.SHOT_DIR

const cross = async (page: Page, color: string, numbers: number[]) => {
  for (const n of numbers) {
    const cell = page.getByRole('button', { name: `${color} ${n}`, exact: true })
    await cell.click()
    await expect(cell).toHaveAttribute('aria-pressed', 'true')
  }
}

test('solo sheet scores, undoes, locks and survives a reload', async ({ page }) => {
  await page.goto('/#/spill')
  await page.getByRole('link', { name: /Qwixx/ }).click()
  await page.getByRole('button', { name: /Bare for meg/ }).click()
  await cross(page, 'Rød', [2, 3, 5, 6])
  await expect(page.getByRole('button', { name: 'Rød 4', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Rød 12', exact: true })).toBeDisabled()
  await cross(page, 'Rød', [7])
  await page.getByRole('button', { name: 'Feilkast 1' }).click()
  await expect(page.getByLabel('Totalt')).toHaveText('10')
  await cross(page, 'Rød', [12])
  await expect(page.getByLabel('Totalt')).toHaveText('23')
  await page.reload()
  await expect(page.getByLabel('Totalt')).toHaveText('23')
  await page.getByRole('button', { name: 'Rød 12', exact: true }).click()
  await expect(page.getByLabel('Totalt')).toHaveText('10')
  await page.getByRole('button', { name: 'Blå låst av en annen' }).click()
  await cross(page, 'Rød', [12])
  await expect(page.getByText('Spillet er over!')).toBeVisible()
  if (shots) await page.screenshot({ path: `${shots}/q1.png` })
})

test('linked game: a lock is announced and goes round the table', async ({ browser }) => {
  const newPage = async () => (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage()
  const [anne, bjorn, cato] = [await newPage(), await newPage(), await newPage()]
  await anne.goto('/qwixx/')
  await anne.getByRole('button', { name: /Sammen med de andre/ }).click()
  for (const name of ['Anne', 'Bjørn', 'Cato']) {
    await anne.getByPlaceholder('Spillernavn').fill(name)
    await anne.getByRole('button', { name: 'Legg til' }).click()
  }
  await anne.getByRole('button', { name: 'Start spill' }).click()
  await expect(anne.getByAltText('QR-kode')).toBeVisible()
  if (shots) await anne.screenshot({ path: `${shots}/q2.png` })
  await anne.getByRole('button', { name: 'Anne' }).click()
  await expect(anne.getByText('Du er Anne')).toBeVisible()
  const url = anne.url()
  for (const [page, name] of [[bjorn, 'Bjørn'], [cato, 'Cato']] as const) {
    await page.goto(url)
    await expect(page.getByRole('button', { name: /Anne/ })).toBeDisabled()
    await page.getByRole('button', { name }).click()
    await expect(page.getByText(`Du er ${name}`)).toBeVisible()
  }

  await cross(anne, 'Grønn', [12, 11, 10, 9, 8])
  await cross(bjorn, 'Grønn', [11, 10, 9, 8, 7])
  await cross(cato, 'Grønn', [12])
  await expect(anne.locator('.ranking')).toContainText('Bjørn15')

  // Anne locks with the white dice: Bjørn may lock too, Cato is only told
  await anne.getByRole('button', { name: 'Grønn 2', exact: true }).click()
  await anne.getByRole('button', { name: 'Med de to hvite terningene' }).click()
  await expect(cato.getByText('Anne låser grønn rad!')).toBeVisible()
  await expect(cato.getByText('Venter på Bjørn.')).toBeVisible()
  if (shots) {
    await bjorn.getByText('Ja, jeg låser også').waitFor()
    await bjorn.screenshot({ path: `${shots}/q3.png` })
  }
  await bjorn.getByRole('button', { name: 'Ja, jeg låser også' }).click()
  for (const page of [anne, bjorn, cato]) {
    await expect(page.getByText('Raden er stengt for alle')).toBeVisible()
    await page.getByRole('button', { name: 'OK' }).click()
  }
  await expect(cato.locator('.ranking')).toContainText('Bjørn28')
  if (shots) await cato.screenshot({ path: `${shots}/q4.png` })

  // A coloured die closes the second row at once, which ends the game
  await cross(cato, 'Rød', [2, 3, 4, 5, 6])
  await cato.getByRole('button', { name: 'Rød 12', exact: true }).click()
  await cato.getByRole('button', { name: 'Med hvit + farget terning' }).click()
  await expect(bjorn.getByText('Cato låser rød rad!')).toBeVisible()
  await bjorn.getByRole('button', { name: 'OK' }).click()
  await expect(bjorn.getByText('Spillet er over!')).toBeVisible()

  await bjorn.reload()
  await expect(bjorn.getByText('Du er Bjørn')).toBeVisible()
  await expect(bjorn.getByRole('alertdialog')).toHaveCount(0)
  await anne.getByRole('button', { name: 'OK' }).click()
  anne.once('dialog', d => d.accept())
  await anne.getByRole('button', { name: 'Nytt spill' }).click()
  await expect(bjorn.getByLabel('Totalt')).toHaveText('0')
})
