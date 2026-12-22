import { expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { test, launch, button, saved, marked, restore, backup, download } from './helpers'
import { previewZip } from '../../src/io/archive'

const text = 'One example passage for reading and annotation.'
test('Studio PDF restores on page two, supports pointer selection and stays anchored across zoom and a second restore', async ({
  page,
}) => {
  await launch(page)
  await restore(page, await readFile('docs/fixtures/studio-v1-attachment.zip'))
  await expect(page.locator('.tab')).toHaveCount(4)
  await expect(page.locator('.note-card')).toContainText('Проверка')
  await expect(page.locator('.textLayer')).toContainText('Test page 2')
  await expect.poll(() => marked(page, 'mark-3')).toContain(text)
  await button(page, 'Previous Page').click()
  await expect(page.locator('.textLayer')).toContainText('Test page 1')
  await expect(page.locator('.textLayer')).toContainText(text)
  await expect.poll(() => marked(page, 'mark-3')).toEqual([])
  await button(page, 'Go to Source').click()
  const span = page.locator('.textLayer span').filter({ hasText: text })
  await expect(page.locator('.textLayer')).toContainText('Test page 2')
  await expect(span).toBeVisible()
  const bounds = (await span.boundingBox())!
  await page.mouse.move(bounds.x + 1, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width - 1, bounds.y + bounds.height / 2, { steps: 10 })
  await page.mouse.up()
  await expect(page.locator('.selection-tools')).toBeVisible()
  await button(page, 'Mint').click()
  await button(page.locator('.selection-tools'), 'Add Note').click()
  await expect(page.locator('dialog blockquote')).toHaveText(text)
  await page.getByLabel('Commentary').fill('My PDF annotation on the second page.')
  await button(page, 'Save Note').click()
  await button(page, 'Zoom In').click()
  await expect.poll(() => marked(page, 'mark-1')).toContain(text)
  await saved(page)
  await page.reload()
  await expect(page.locator('.zoom')).toHaveText('110%')
  await expect.poll(() => marked(page, 'mark-1')).toContain(text)
  await button(page, 'Export').click()
  const original = await download(page, button(page, 'Download Original'))
  expect(original.equals(await readFile('docs/fixtures/reading-test.pdf'))).toBe(true)
  await button(page, 'Close').click()
  await button(page.locator('.note-card').first(), 'Insert in Draft').click()
  await button(page, 'Insert with Citation').click()
  await button(page, 'Preview').click()
  await button(page, 'Previous Page').click()
  await expect(page.locator('.textLayer')).toContainText('Test page 1')
  const zip = await backup(page)
  const bundle = await previewZip(new Blob([new Uint8Array(zip)]))
  expect(bundle.data.versions[0].id).toBe('snapshot-1')
  expect(bundle.data.notes[0].anchor).toMatchObject({ page: 2, quote: text })
  expect(Buffer.from(await bundle.files.get('reading2026')!.arrayBuffer()).equals(original)).toBe(
    true,
  )
  await restore(page, zip, 'restored.zip')
  await page.locator('.citation').last().click()
  await expect(page.locator('.textLayer')).toContainText('Test page 2')
  await expect.poll(() => marked(page)).toContain(text)
})

test('PDF scroll is restored after the page has rendered and a page change resets the scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 740 })
  await launch(page)
  await restore(page, await readFile('docs/fixtures/studio-v1-attachment.zip'))
  const text = page.locator('.textLayer span').first()
  await expect(text).toBeVisible()
  const scroller = page.locator('.pane-scroll')
  await scroller.evaluate((el) => {
    el.scrollTop = 250
  })
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some(
          (k) => k.startsWith('ros/view/') && JSON.parse(localStorage.getItem(k)!).preview === 250,
        ),
      ),
    )
    .toBe(true)
  await page.reload()
  await expect(text).toBeVisible()
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(250)
  await button(page, 'Previous Page').click()
  await expect(page.locator('.textLayer')).toContainText('Test page 1')
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(0)
})
