import { expect, type Page } from '@playwright/test'
import { test, launch, button, download, saved, selectText, marked, nav } from './helpers'
import { unpack } from '../../src/io/archive'

async function replace(page: Page, text: string) {
  const editor = page.locator('.cm-content')
  await editor.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
  await expect(editor).toContainText(text.split('\n').filter(Boolean).at(-1)!)
  await saved(page)
}
test('Markdown and TeX sources, citations, matching bibliography and snapshots', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  const markdown = [
    '# Study notes',
    '',
    'First [@ellison2026, p. 3] and again [@ellison2026, p. 1].',
    '',
    '| One | Two |',
    '| --- | --- |',
    '| 1 | 2 |',
    '',
    'Literal \x60[@ignored]\x60 and $a^2$.',
    '',
    '~~~js',
    'console.log("[@ignored]")',
    '~~~',
    '',
    'Footnote[^a].',
    '',
    '[^a]: Доказ.',
    '',
    'Unknown [@lost2027].',
  ].join('\n')
  await replace(page, markdown)
  await button(page, 'Snapshots').click()
  await page.getByLabel('Snapshot Name').fill('Reviewed')
  await button(page, 'Save Snapshot').click()
  await button(page, 'Close').click()
  await replace(page, 'Newer source to preserve.')
  await button(page, 'Snapshots').click()
  await page.getByText('Reviewed', { exact: true }).click()
  await button(page, 'Restore Snapshot').click()
  await expect(page.locator('.cm-content')).toContainText('Study notes')
  await button(page, 'Snapshots').click()
  await expect(page.locator('dialog')).toContainText('Before restoring Reviewed')
  await button(page, 'Close').click()
  await button(page, 'Split').click()
  await expect(page.locator('.editing .cm-content')).toBeVisible()
  await expect(page.locator('.preview table')).toBeVisible()
  await expect(page.locator('.preview .footnotes')).toContainText('Доказ')
  await expect(page.locator('.preview .citation')).toHaveCount(2)
  await expect(page.locator('.missing-citation')).toHaveText('Missing source · lost2027')
  await expect(page.locator('.references li')).toHaveCount(1)
  await page.locator('.citation').first().click()
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
  await button(page, 'Back').click()
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Download Source'))).toString()).toBe(markdown)
  const zip = await download(page, button(page, 'Source and BibTeX ZIP'))
  const files = await unpack(new Blob([new Uint8Array(zip)]), 'book')
  expect(await files.get('Literature Review.md')!.text()).toBe(markdown)
  const bib = await files.get('references.bib')!.text()
  expect(bib).toContain('@article{ellison2026,')
  expect(bib.match(/@article/g)).toHaveLength(1)
  await button(page, 'Close').click()
  await nav(page, 'Documents').click()
  await page.getByText('Methods and Notation', { exact: true }).click()
  const tex =
    '\\section{Test}\nExtra café $x^2$ \\cite[p. 3]{ellison2026}\n\\unknown{preserve}\n\\begin{verbatim}\n\\cite{example}\n\\end{verbatim}\n'
  await replace(page, tex)
  await button(page, 'Preview').click()
  await expect(page.locator('.preview h1')).toHaveText('Test')
  await expect(page.locator('.preview .citation')).toHaveCount(1)
  await expect(page.locator('.preview .katex')).toBeVisible()
  await page.locator('.citation').click()
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
  await button(page, 'Back').click()
  await saved(page)
  await page.reload()
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Download Source'))).toString()).toBe(tex)
  expect((await download(page, button(page, 'Matching BibTeX'))).toString()).toContain(
    'ellison2026',
  )
})
test('an invalid typed locator cannot change the saved page or strand the editor', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  await replace(page, 'Invalid page [@ellison2026, p. 0].')
  await button(page, 'Preview').click()
  await page.locator('.citation').click()
  await expect(page.locator('.toast')).toContainText('Cited page unavailable')
  await expect(page.locator('.preview')).toBeVisible()
  await button(page.locator('.tabs'), 'Graph Neural Networks for Protein Classification').click()
  await expect(page.getByRole('spinbutton')).toHaveValue('1')
})
test('selection and scroll survive a citation return, and note edits leave inserted text intact', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  const lines = Array.from({ length: 70 }, (_, i) => 'Paragraph ' + i + '. This is a line.').join(
    '\n\n',
  )
  await replace(page, lines)
  await page.locator('.cm-scroller').evaluate((el) => (el.scrollTop = 900))
  await page.locator('.cm-line').filter({ hasText: 'Paragraph 19.' }).click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await button(page.locator('.tabs'), 'Graph Neural Networks for Protein Classification').click()
  const note = page.locator('.note-card').first()
  await button(note, 'Insert in Draft').click()
  await page.locator('dialog select').nth(1).selectOption('cursor')
  await button(page, 'Insert with Citation').click()
  await button(page, 'Close Split').click()
  await button(page, 'Export').click()
  const body = (await download(page, button(page, 'Download Source'))).toString()
  expect(body).toContain('Pa\n\n“Graph neural networks')
  expect(body).toContain('p. 1]\n\nragraph 19.')
  await button(page, 'Close').click()
  await button(page, 'Split').click()
  await page.locator('.cm-line').filter({ hasText: 'Paragraph 20.' }).click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  const offset = await page.locator('.cm-scroller').evaluate((el) => el.scrollTop)
  await page.locator('.citation').click()
  await expect
    .poll(() => marked(page))
    .toContain(
      'Graph neural networks can capture both local residue interactions and global structural patterns.',
    )
  await button(page, 'Back').click()
  await expect
    .poll(() => page.locator('.cm-scroller').evaluate((el) => el.scrollTop))
    .toBeCloseTo(offset, 0)
  await page.locator('.cm-content').focus()
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('Pa')
  await button(page.locator('.tabs'), 'Graph Neural Networks for Protein Classification').click()
  if (!(await page.locator('.inspector').isVisible())) await button(page, 'Show Inspector').click()
  await button(page.locator('.note-card').first(), 'Edit Note').click()
  await page.locator('dialog textarea').fill('Changed later.')
  await button(page, 'Save Note').click()
  await button(page, 'Literature Review').click()
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Download Source'))).toString()).toBe(body)
})
test('repeated quote on one page resolves with context and can be reattached after an ambiguous edit', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Literature Review').click()
  await replace(page, 'A repeated phrase.\n\nB repeated phrase.')
  await button(page, 'Preview').click()
  await selectText(page, page.locator('.preview'), 'repeated phrase', 1)
  await button(page, 'Highlight').click()
  await saved(page)
  await page.reload()
  await expect.poll(() => marked(page, 'mark-0')).toEqual(['repeated phrase'])
  expect(
    await page.evaluate(() =>
      [...CSS.highlights.get('mark-0')!].map((range) => range.startContainer.textContent),
    ),
  ).toEqual(['B repeated phrase.'])
  await button(page, 'Source').click()
  await replace(page, 'C repeated phrase.\n\nD repeated phrase.')
  await button(page, 'Preview').click()
  await button(page.locator('.note-card').first(), 'Go to Source').click()
  await expect(page.locator('.toast')).toContainText('needs review')
  expect(await marked(page)).toEqual([])
  await selectText(page, page.locator('.preview'), 'repeated phrase', 0)
  await button(page.locator('.note-card').first(), 'Note Actions').click()
  await button(page, 'Reattach Selection').click()
  await button(page.locator('.note-card').first(), 'Go to Source').click()
  await expect.poll(() => marked(page)).toEqual(['repeated phrase'])
})
