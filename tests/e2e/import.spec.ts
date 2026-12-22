import { expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { test, launch, button, saved, download, nav, selectText, marked, backup } from './helpers'
import { pack, previewZip } from '../../src/io/archive'

test('Studio v1 restores separately, exports the expected records and runs the six-node example', async ({
  page,
}) => {
  await launch(page)
  await nav(page, 'Settings').click()
  await page.locator('input[type=file]').setInputFiles('docs/fixtures/studio-v1.zip')
  await expect(page.locator('.import-preview')).toContainText(
    '12 resources · 6 notes · 4 projects · 3 tabs',
  )
  await button(page, 'Restore to New Workspace').click()
  await expect(page.locator('.manuscript h1')).toHaveText(
    'Graph Neural Networks for Protein Classification',
  )
  await expect(page.locator('.tab')).toHaveCount(3)
  const archive = await backup(page)
  const { data, files } = await previewZip(new Blob([new Uint8Array(archive)]))
  expect(data).toMatchObject({
    schemaVersion: 2,
    active: 'ellison2026',
    draft: 'review',
    tabs: ['ellison2026', 'review', 'py'],
  })
  expect(data.items).toHaveLength(12)
  expect(data.notes).toHaveLength(6)
  expect(data.projects).toHaveLength(4)
  expect(files.size).toBe(0)
  await expect(page.locator('.work-row')).toHaveCount(2)
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByRole('searchbox').fill('Graph Explorer')
  await page.keyboard.press('Enter')
  const explorer = page.locator('.explorer')
  await expect(explorer.getByRole('img')).toHaveAccessibleName(/six-node ring/)
  await button(explorer, 'Two Triangles').press('Enter')
  await expect(explorer.getByRole('img')).toHaveAccessibleName(/disconnected triangles/)
  await explorer.getByRole('slider').press('End')
  await expect(explorer.locator('caption')).toContainText('8 rounds')
  await expect(explorer.locator('tbody tr').first().locator('td')).toHaveText(['2', '1', '0'])
  await expect(explorer.locator('tbody tr').last().locator('td')).toHaveText(['2', '1', '2'])
})

test('file chooser accepts a batch with one unsupported item and keeps original bytes', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'New').click()
  await button(page, 'Import Files').click()
  const event = page.waitForEvent('filechooser')
  await page.locator('dialog .drop-zone').click()
  const chooser = await event
  expect(chooser.isMultiple()).toBeTruthy()
  const buffer = await readFile('docs/fixtures/reading-test.pdf')
  const code = Buffer.from('print("one")\r\nprint("two")  \r\n')
  await chooser.setFiles([
    { name: 'reading-test.pdf', mimeType: 'application/pdf', buffer },
    { name: 'broken.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('invalid') },
    { name: 'whitespace.py', mimeType: 'text/plain', buffer: code },
  ])
  await expect(page.locator('dialog [role=alert]')).toContainText('Unsupported file type')
  await button(page, 'Import 2').click()
  await expect(page.locator('.textLayer')).toContainText('Test page 1')
  await button(page, 'Next Page').click()
  await expect(page.locator('.textLayer')).toContainText('Test page 2')
  await selectText(page, page.locator('.textLayer'), 'passage for reading')
  await button(page, 'Highlight').click()
  await saved(page)
  await page.reload()
  await expect(page.locator('.textLayer')).toContainText('Test page 2')
  await expect.poll(() => marked(page, 'mark-0')).toContain('passage for reading')
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Download Original'))).equals(buffer)).toBe(true)
  await button(page, 'Close').click()
  await nav(page, 'Library').click()
  await page.getByText('whitespace.py', { exact: true }).last().click()
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Download Source'))).equals(code)).toBe(true)
})
test('hostile HTML and ordered EPUB chapters have no remote side effects', async ({ page }) => {
  await launch(page)
  const markup =
    '<h1>Sample</h1><script>throw new Error("executed")</script><iframe src="https://example.invalid/"></iframe><img src="https://example.invalid/a.jpg"><p>Body &amp; text</p>'
  await button(page, 'New').click()
  await button(page, 'Import Files').click()
  const book = await pack(
    new Map([
      [
        'META-INF/container.xml',
        new Blob([
          '<container><rootfiles><rootfile full-path="Content/package.opf"/></rootfiles></container>',
        ]),
      ],
      [
        'Content/package.opf',
        new Blob([
          '<package><manifest><item id="a" href="first.xhtml"/><item id="b" href="next.xhtml"/></manifest><spine><itemref idref="b"/><itemref idref="a"/></spine></package>',
        ]),
      ],
      ['Content/first.xhtml', new Blob(['<p>Second chapter</p>'])],
      ['Content/next.xhtml', new Blob(['<p>First chapter</p>' + markup])],
    ]),
  )
  await page.locator('dialog input[type=file]').setInputFiles([
    { name: 'hostile.html', mimeType: 'text/html', buffer: Buffer.from(markup) },
    {
      name: 'ordered.epub',
      mimeType: 'application/epub+zip',
      buffer: Buffer.from(await book.arrayBuffer()),
    },
  ])
  await button(page, 'Import 2').click()
  await expect(page.locator('.preview')).toContainText('Body & text')
  await expect(page.locator('.preview')).not.toContainText('executed')
  await expect(page.locator('.preview script,.preview iframe,.preview img')).toHaveCount(0)
  await nav(page, 'Library').click()
  await page.getByText('ordered.epub', { exact: true }).last().click()
  await expect(page.locator('.paper-sheet')).toContainText('First chapter')
  await button(page, 'Next Page').click()
  await expect(page.locator('.paper-sheet')).toContainText('Second chapter')
})
