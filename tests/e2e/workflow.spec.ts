import { expect } from '@playwright/test'
import {
  test,
  launch,
  selectText,
  button,
  saved,
  marked,
  restore,
  backup,
  watchPage,
} from './helpers'
const passage = 'Mean pooling averages the final node vectors.'
test('read, interpret, insert, undo, cite, return, back up and reopen in a clean profile', async ({
  page,
  browser,
  baseURL,
}) => {
  await launch(page)
  await button(page, 'Next Page').click()
  await button(page, 'Next Page').click()
  await selectText(page, page.locator('.manuscript'), passage)
  const tools = page.locator('.selection-tools')
  await button(tools, 'Coral').click()
  await button(tools, 'Add Note').click()
  await expect(page.locator('dialog blockquote')).toHaveText(passage)
  await page.getByLabel('Commentary').fill('Compare average readouts.')
  await button(page, 'Save Note').click()
  const note = page.locator('.note-card').filter({ hasText: 'Compare average readouts.' })
  await expect(note).toBeVisible()
  await expect.poll(() => marked(page, 'mark-4')).toContain(passage)
  await button(note, 'Insert in Draft').click()
  await expect(page.locator('.token-preview')).toHaveText('[@ellison2026, p. 3]')
  await button(page, 'Insert with Citation').click()
  const cm = page.locator('.cm-content')
  await expect(cm).toContainText('Compare average readouts.')
  await expect(page.locator('.pane')).toHaveCount(2)
  await button(page, 'Undo').click()
  await expect(cm).not.toContainText('Compare average readouts.')
  await button(page, 'Redo').click()
  await expect(cm).toContainText('Compare average readouts.')
  await button(page, 'Preview').click()
  await expect(page.locator('.preview .katex')).toHaveCount(1)
  await expect(page.locator('.references li')).toHaveCount(1)
  await button(page, 'Next Page').click()
  await saved(page)
  await page.reload()
  await expect(page.getByRole('spinbutton', { name: 'Page' })).toHaveValue('4')
  await page.locator('.citation').last().click()
  await expect(page.getByRole('spinbutton', { name: 'Page' })).toHaveValue('3')
  await expect.poll(() => marked(page)).toContain(passage)
  await button(page, 'Back').click()
  await expect(page.getByRole('spinbutton', { name: 'Page' })).toHaveValue('4')
  await expect(page.locator('.preview')).toContainText('Compare average readouts.')
  const zip = await backup(page)
  const other = await browser.newPage({ baseURL, viewport: { width: 1440, height: 920 } })
  try {
    const errors = await watchPage(other)
    await launch(other)
    await restore(other, zip)
    await other.locator('.citation').last().click()
    await expect.poll(() => marked(other)).toContain(passage)
    await expect(other.getByRole('spinbutton', { name: 'Page' })).toHaveValue('3')
    expect(errors).toEqual([])
  } finally {
    await other.close()
  }
})
