import { expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { test, launch, button, saved, nav } from './helpers'
async function axe(page: Page, label = 'Studio') {
  // Audit the final layout, including dialogs opened just before the scan.
  await page.locator('dialog[open]').evaluateAll(async (dialogs) => {
    await Promise.allSettled(dialogs.flatMap((d) => d.getAnimations().map((a) => a.finished)))
  })
  const report = await new AxeBuilder({ page })
    .include('.studio')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect
    .soft(
      report.violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      ]),
      label,
    )
    .toEqual([])
}
test('keyboard focus, appearance, visible workspaces and split controls', async ({ page }) => {
  await launch(page)
  await axe(page)
  await button(page, 'New').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'New')).toBeFocused()
  await button(page, 'Focus Mode').click()
  await expect(page.locator('.rail')).not.toBeVisible()
  await expect(page.locator('.inspector')).not.toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.rail')).toBeVisible()
  await button(page, 'Appearance').click()
  await button(page, 'Dark').click()
  await axe(page)
  await button(page, 'Literature Review').click()
  await axe(page)
  await button(page, 'Appearance').click()
  await button(page, 'Light').click()
  await button(page, 'Find').click()
  await expect(page.locator('.cm-search input[name=search]')).toBeFocused()
  await page.keyboard.press('Escape')
  await button(page, 'Split View').click()
  await page.locator('.search-results button').first().click()
  const divider = page.getByRole('separator', { name: 'Resize Source and Draft' })
  await divider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(divider).toHaveAttribute('aria-valuenow', '53')
  const box = (await divider.boundingBox())!
  await page.mouse.move(box.x + 4, box.y + 50)
  await page.mouse.down()
  await page.mouse.move(box.x + 110, box.y + 50, { steps: 6 })
  await page.mouse.up()
  expect(Number(await divider.getAttribute('aria-valuenow'))).toBeGreaterThan(55)
  await saved(page)
  await page.reload()
  await expect(divider).toBeVisible()
  expect(Number(await divider.getAttribute('aria-valuenow'))).toBeGreaterThan(55)
  await button(page, 'Close Split').click()
  await button(page, 'Open Navigation').click()
  await nav(page, 'Library').click()
  await axe(page)
  await nav(page, 'Notes').click()
  await axe(page)
  await nav(page, 'Settings').click()
  await axe(page)
})
for (const width of [375, 768]) {
  test(
    width + ' px · mobile navigation maintains position, edits and accessible actions',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 812 })
      await launch(page)
      await expect(page.locator('.rail')).not.toBeVisible()
      const toolbar = page.locator('.toolbar')
      expect(await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await button(page, 'Next Page').click()
      await button(page, 'Next Page').click()
      await button(page, 'Add Note').click()
      await page.locator('dialog textarea').fill('Mobile note')
      await button(page, 'Save Note').click()
      await button(page.locator('.mobile-switch'), 'Notes').click()
      await expect(page.locator('.inspector')).toContainText('Mobile note')
      await button(page.locator('.mobile-switch'), 'Reader').click()
      await expect(page.getByRole('spinbutton')).toHaveValue('3')
      await button(page.locator('.mobile-switch'), 'Draft').click()
      await expect(page.locator('.editor-tools')).toBeVisible()
      expect(
        await page.locator('.editor-tools').evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true)
      await expect(button(page, 'Export')).toBeInViewport()
      await page.locator('.cm-content').click()
      await page.keyboard.insertText('From the phone')
      await button(page.locator('.mobile-switch'), 'Source').click()
      await expect(page.getByRole('spinbutton')).toHaveValue('3')
      await button(page.locator('.mobile-switch'), 'Draft').click()
      await expect(page.locator('.cm-content')).toContainText('From the phone')
      await saved(page)
      await page.reload()
      await expect(page.locator('.cm-content')).toContainText('From the phone')
      await button(page, 'Open Navigation').click()
      await nav(page, 'Notes').click()
      await expect(page.locator('.all-notes')).toContainText('Mobile note')
      expect(
        await page.locator('.page-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true)
    },
  )
}

test('dark appearance stays accessible across graph, projects, prompts, search and dialogs', async ({
  page,
}) => {
  test.setTimeout(120000)
  await launch(page)
  await button(page, 'Appearance').click()
  await button(page, 'Dark').click()
  const inspect = (label: string) => axe(page, label)
  await button(page, 'Appearance').click()
  await inspect('Appearance')
  await page.keyboard.press('Escape')
  await button(page, 'Search').click()
  await page.getByRole('searchbox').fill('protein')
  await inspect('Search')
  await page.keyboard.press('Escape')
  await nav(page, 'Knowledge Graph').click()
  await inspect('Knowledge Graph')
  await button(page, 'Projects').click()
  await inspect('Projects')
  await nav(page, 'AI Assistant').click()
  await page.locator('.source-choice').first().click()
  await inspect('AI Assistant')
  await button(page, 'New').click()
  await button(page, 'Reference').click()
  await inspect('Reference')
  await button(page, 'Cancel').click()
  await button(page, 'protein_graph.py').click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await button(page, 'Find').click()
  await inspect('Source search')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 375, height: 768 })
  await button(page, 'Open Navigation').click()
  await inspect('Navigation')
})
