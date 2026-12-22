import { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { test, launch, button, saved, nav, download, watchPage } from './helpers'

async function failWrites(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'heads')
        throw new DOMException('Storage limit in test', 'QuotaExceededError')
      return put.apply(this, args)
    }
    Object.assign(window, {
      restoreWrites: () => {
        IDBObjectStore.prototype.put = put
      },
    })
  })
}
async function typeDraft(page: Page, body: string) {
  const editor = page.locator('.cm-content')
  await editor.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(body)
  await expect(editor).toContainText(body)
}
test('quota failure shows Unsaved, supports retry, and preserves a recovery copy after interruption', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  await saved(page)
  await failWrites(page)
  await typeDraft(page, 'Recovery test')
  await expect(page.locator('.save-state')).toHaveAttribute('aria-label', 'Unsaved')
  await button(page, 'Retry or Recover').click()
  await page.evaluate(() => Reflect.get(window, 'restoreWrites')())
  await button(page, 'Retry').click()
  await saved(page)
  await page.reload()
  await expect(page.locator('.cm-content')).toContainText('Recovery test')
  await failWrites(page)
  await typeDraft(page, 'Unsaved draft after interruption.')
  await expect(page.locator('.save-warning')).toBeVisible()
  await page.reload()
  await expect(page.locator('dialog')).toContainText('Recovery Copies')
  await button(page, 'Recover as New Workspace').click()
  await expect(page.locator('.profile')).toContainText('Recovered')
  await expect(page.locator('.cm-content')).toContainText('Unsaved draft after interruption.')
  await nav(page, 'Settings').click()
  await page
    .locator('.work-row')
    .filter({ hasText: /^Example Workspace/ })
    .getByText('Open')
    .click()
  await expect(page.locator('.cm-content')).toContainText('Recovery test')
})
test('two real tabs cannot overwrite each other and the second can save an isolated copy', async ({
  page,
  context,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  await saved(page)
  const second = await context.newPage()
  const errors = await watchPage(second)
  await second.goto('/')
  await expect(second.locator('.cm-content')).toBeVisible()
  await typeDraft(page, 'Author A')
  await saved(page)
  await typeDraft(second, 'Author B')
  await expect(second.locator('.save-warning')).toContainText('changed in another tab')
  await button(second, 'Retry or Recover').click()
  await button(second, 'Save as New Workspace').click()
  await expect(second.locator('.profile')).toContainText('Recovered')
  await expect(second.locator('.cm-content')).toContainText('Author B')
  await saved(second)
  await nav(second, 'Settings').click()
  await second
    .locator('.work-row')
    .filter({ hasText: /^Example Workspace/ })
    .getByText('Open')
    .click()
  await expect(second.locator('.cm-content')).toContainText('Author A')
  await second.close()
  expect(errors).toEqual([])
})
test('cancellation and malformed ZIP leave the saved workspace usable', async ({ page }) => {
  await launch(page)
  await button(page, 'Next Page').click()
  await saved(page)
  await nav(page, 'Settings').click()
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles({
    name: 'studio.zip',
    mimeType: 'application/zip',
    buffer: await readFile('docs/fixtures/studio-v1.zip'),
  })
  await expect(page.locator('.import-preview')).toContainText('12 resources')
  await button(page, 'Cancel').click()
  await expect(page.locator('.work-row')).toHaveCount(1)
  await picker.setInputFiles({
    name: 'malformed.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('broken'),
  })
  await expect(page.locator('.settings [role=alert]')).toBeVisible()
  await expect(page.locator('.work-row')).toHaveCount(1)
  await page.reload()
  await expect(page.getByRole('spinbutton')).toHaveValue('2')
})

test('after an interrupted import a text copy is available and only the original bytes can reconnect the file', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'New').click()
  await button(page, 'Import Files').click()
  const source = {
    name: 'saved.py',
    mimeType: 'text/plain',
    buffer: Buffer.from('print("café")\r\n'),
  }
  await page.getByLabel('Choose Files', { exact: true }).setInputFiles(source)
  await expect(button(page, 'Import 1')).toBeEnabled()
  await failWrites(page)
  await button(page, 'Import 1').click()
  await expect(page.locator('dialog')).toContainText('Unsaved Changes')
  await page.reload()
  const dialog = page.locator('dialog')
  await expect(dialog).toContainText('saved.py')
  await button(page, 'Recover Without Missing Files').click()
  await expect(page.locator('.cm-content')).toContainText('café')
  await button(page, 'Export').click()
  await expect(button(page, 'Download Original')).toHaveCount(0)
  expect(await download(page, button(page, 'Download Source'))).toEqual(source.buffer)
  await page.keyboard.press('Escape')
  await nav(page, 'Settings').click()
  await page
    .locator('.work-row')
    .filter({ hasText: /^Example Workspace/ })
    .getByText('Open')
    .click()
  await expect(dialog).toContainText('Recovery Copies')
  await page.keyboard.press('Escape')
  await nav(page, 'Settings').click()
  await button(page, 'Review Recovery Copies (1)').click()
  const original = dialog.locator('input[type=file]')
  await original.setInputFiles({ ...source, buffer: Buffer.alloc(source.buffer.length, 33) })
  await expect(dialog.getByRole('alert')).toContainText('No original matched')
  await original.setInputFiles({ ...source, name: 'renamed.py' })
  await expect(dialog).toContainText('All files matched')
  await button(dialog, 'Recover as New Workspace').click()
  await expect(page.locator('.cm-content')).toContainText('café')
  await button(page, 'Export').click()
  expect(await download(page, button(page, 'Download Original'))).toEqual(source.buffer)
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith('ros/recover/')),
    ),
  ).toEqual([])
})
