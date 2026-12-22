import { test as base, expect, type Page, type Locator } from '@playwright/test'
import { readFile } from 'node:fs/promises'
export const button = (page: Page | Locator, name: string) =>
  page.getByRole('button', { name, exact: true })
export const nav = (page: Page, name: string) => page.locator('.nav-link').filter({ hasText: name })
export async function watchPage(page: Page) {
  const errors: string[] = []
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error('Blocked by content policy', event.violatedDirective, event.blockedURI)
    })
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !/^https?:\/\/(127\.0\.0\.1|localhost):/.test(r.url()))
      errors.push('External request ' + r.url())
  })
  return errors
}
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const errors = await watchPage(page)
      await use()
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})
export async function launch(page: Page) {
  await page.goto('/')
  await expect(page.locator('.manuscript h1')).toHaveText(
    'Graph Neural Networks for Protein Classification',
  )
  await page.evaluate(() => document.fonts.ready)
}
export async function saved(page: Page) {
  await expect(page.locator('.save-state')).toHaveAttribute('aria-label', 'Saved Locally')
}
export async function restore(page: Page, buffer: Buffer, name = 'workspace.zip') {
  await nav(page, 'Settings').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name, mimeType: 'application/zip', buffer })
  await expect(page.locator('.import-preview')).toBeVisible()
  await button(page, 'Restore to New Workspace').click()
  await expect(page.locator('.settings')).not.toBeVisible()
}
export async function download(page: Page, btn: Locator) {
  const event = page.waitForEvent('download')
  await btn.click()
  const file = await event
  return readFile(await file.path())
}
export async function backup(page: Page) {
  await saved(page)
  if (!(await page.locator('.rail').count())) await button(page, 'Open Navigation').click()
  await nav(page, 'Settings').click()
  return download(page, button(page, 'Export Workspace ZIP'))
}
export async function selectText(page: Page, root: Locator, text: string, occurrence = 0) {
  await root.evaluate(
    (el, { text, occurrence }) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = w.nextNode(); node; node = w.nextNode()) {
        const body = node.textContent || ''
        for (let index = body.indexOf(text); index >= 0; index = body.indexOf(text, index + 1)) {
          if (occurrence-- > 0) continue
          const range = document.createRange()
          range.setStart(node, index)
          range.setEnd(node, index + text.length)
          const s = window.getSelection()!
          s.removeAllRanges()
          s.addRange(range)
          return
        }
      }
      throw new Error('Text not found: ' + text)
    },
    { text, occurrence },
  )
  await expect(page.locator('.selection-tools')).toBeVisible()
}
export function marked(page: Page, name = 'visited-passage') {
  return page.evaluate(
    (n) => Array.from(CSS.highlights.get(n) ?? [], (range) => range.toString()),
    name,
  )
}
