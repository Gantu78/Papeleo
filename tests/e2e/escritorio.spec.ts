import { expect, test } from '@playwright/test'

test.describe('panel de escritorio', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('la LCD queda a la izquierda y los controles a la derecha', async ({ page }) => {
    await page.goto('/')
    const panel = await page.locator('main.carcasa').boundingBox()
    const lcd = await page.locator('.modo .marco').first().boundingBox()
    const disparo = await page.getByRole('button', { name: /galería/i }).boundingBox()
    expect(panel!.width).toBeGreaterThan(1000)
    // Columnas: los controles empiezan a la derecha de la LCD, a la misma altura.
    expect(disparo!.x).toBeGreaterThan(lcd!.x + lcd!.width)
    expect(disparo!.y).toBeLessThan(lcd!.y + lcd!.height)
    expect(lcd!.height).toBeGreaterThan(400)
    // Con espacio, las teclas de modo muestran el nombre completo.
    await expect(page.getByRole('radio', { name: 'Capturar' })).toBeVisible()
    await expect(page.getByText('CAPTURAR', { exact: true })).toBeVisible()
  })
})

test('en el teléfono el panel sigue en una columna', async ({ page }) => {
  await page.goto('/')
  const lcd = await page.locator('.modo .marco').first().boundingBox()
  const disparo = await page.getByRole('button', { name: /galería/i }).boundingBox()
  expect(disparo!.y).toBeGreaterThan(lcd!.y + lcd!.height)
  await expect(page.getByText('CAPT.', { exact: true })).toBeVisible()
})
