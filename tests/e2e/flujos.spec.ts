import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const fixture = (nombre: string) => new URL(`../fixtures/${nombre}`, import.meta.url).pathname

/** Galería: la entrada de archivos sin `capture` (no abre la cámara). */
const galeria = (page: Page) => page.locator('input[type=file][accept="image/*"]:not([capture])')

/** La tecla verde grande del modo visible (SIGUIENTE o COPIAR). */
const teclaVerde = (page: Page) => page.locator('.modo .boton.copiar').first()

/** Vigila que no haya peticiones fuera del origen (regla 1: cero red). */
function vigilarRed(page: Page, baseURL: string) {
  const origen = new URL(baseURL).origin
  const externas: string[] = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (url.protocol.startsWith('http') && url.origin !== origen) externas.push(req.url())
  })
  return externas
}

test('carné: frente y reverso en una hoja Carta al 150 %, hasta el PDF', async ({
  page,
  baseURL,
}) => {
  const externas = vigilarRed(page, baseURL!)
  await page.goto('/')

  await galeria(page).setInputFiles(fixture('carne-frente.jpg'))
  await expect(page).toHaveURL(/#ajustar$/)
  await expect(page.getByText('FALTA EL REVERSO')).toBeVisible()
  await teclaVerde(page).click()

  // Sin reverso, vuelve a Capturar con REVERSO elegido.
  await expect(page).toHaveURL(/#capturar$/)
  await galeria(page).setInputFiles(fixture('carne-reverso.jpg'))
  await expect(page).toHaveURL(/#ajustar$/)
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#mejorar$/)
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#maquetar$/)
  await page.getByRole('radio', { name: '150%' }).check()
  // Las dos caras ya tienen su imagen recortada en la vista previa.
  await expect(page.locator('.maquetar svg.hoja image')).toHaveCount(2)
  await expect(page.getByText('12,84 × 8,10 CM')).toBeVisible()
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#copiar$/)
  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'DESCARGAR PDF' }).click(),
  ])
  expect(descarga.suggestedFilename()).toBe('papeleo-carne.pdf')
  const pdf = await readFile((await descarga.path())!)
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  // Carta vertical: 612 × 792 pt. La geometría en mm la cubren las pruebas del adaptador PDF.
  expect(pdf.toString('latin1')).toMatch(/MediaBox \[\s*0 0 612 792\s*\]/)

  // El botón Atrás del navegador cambia de modo en lugar de salir.
  await page.goBack()
  await expect(page).toHaveURL(/#maquetar$/)
  expect(externas).toEqual([])
})

test('documento: dos páginas a un PDF A4 y BORRAR TODO lo vacía', async ({ page, baseURL }) => {
  const externas = vigilarRed(page, baseURL!)
  await page.goto('/')

  await page.getByRole('radio', { name: /documento de una o varias/i }).check()
  await galeria(page).setInputFiles([fixture('pagina.jpg'), fixture('pagina.jpg')])
  await expect(page).toHaveURL(/#ajustar$/)
  await expect(page.getByText('PÁG. 1/2')).toBeVisible()
  await teclaVerde(page).click()
  await expect(page.getByText('PÁG. 2/2')).toBeVisible()
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#mejorar$/)
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#maquetar$/)
  await page.getByRole('radio', { name: 'A4' }).check()
  await expect(page.getByText('2 PÁGINAS')).toBeVisible()
  await teclaVerde(page).click()

  await expect(page).toHaveURL(/#copiar$/)
  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'DESCARGAR PDF' }).click(),
  ])
  expect(descarga.suggestedFilename()).toBe('papeleo-documento.pdf')
  const texto = (await readFile((await descarga.path())!)).toString('latin1')
  expect(texto.match(/\/Type \/Page\b/g)).toHaveLength(2)

  await page.getByRole('button', { name: 'BORRAR TODO', exact: true }).click()
  await page.getByRole('button', { name: /SEGURO/ }).click()
  await expect(page).toHaveURL(/#capturar$/)
  await expect(page.getByText('TOMA UNA FOTO')).toBeVisible()
  await expect(page.getByRole('radio', { name: /ajustar bordes/i })).toBeDisabled()
  expect(externas).toEqual([])
})
