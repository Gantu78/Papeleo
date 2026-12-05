import { expect, test } from '@playwright/test'

test('el panel carga y muestra la marca', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'PAPELEO' })).toBeVisible()
})

test('no hace peticiones a otros dominios', async ({ page, baseURL }) => {
  const origen = new URL(baseURL!).origin
  const externas: string[] = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (url.protocol.startsWith('http') && url.origin !== origen) externas.push(req.url())
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(externas).toEqual([])
})
