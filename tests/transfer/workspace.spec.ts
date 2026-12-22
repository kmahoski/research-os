import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { previewZip } from '../../src/io/archive'
import type { Workspace } from '../../src/domain/model'
import { backup, button, launch, marked, restore, watchPage } from '../e2e/helpers'

test('transfer Studio v1 through fresh Chrome, WebKit, Firefox and Chrome profiles', async ({
  browser,
  baseURL,
  playwright,
}) => {
  test.setTimeout(120_000)
  const original = await readFile('docs/fixtures/reading-test.pdf')
  let archive: Buffer = await readFile('docs/fixtures/studio-v1-attachment.zip')
  let baseline: Workspace | undefined
  // Use the preceding browser's actual download at every hop. Even the last
  // Chromium hop gets an entirely new context with no preexisting IndexedDB.
  for (const target of [null, playwright.webkit, playwright.firefox, null]) {
    await test.step(target?.name() ?? 'chromium', async () => {
      // Only the primary browser uses the configured local Chrome channel.
      const client = target ? await target.launch({ channel: undefined }) : browser
      try {
        const context = await client.newContext({
          baseURL,
          viewport: { width: 1440, height: 920 },
          acceptDownloads: true,
        })
        try {
          const page = await context.newPage()
          const errors = await watchPage(page)
          await launch(page)
          await restore(page, archive, 'Transfer.zip')
          await expect(page.locator('.textLayer')).toContainText('Test page 2')
          await expect(button(page, 'Remove Bookmark')).toBeVisible()
          await expect
            .poll(() => marked(page, 'mark-3'))
            .toContain('One example passage for reading and annotation.')
          await expect(page.locator('.note-card')).toContainText('Проверка')
          archive = await backup(page)
          await expect(page.locator('.workspace-summary')).toContainText('1 snapshot · 1 file')
          const { data, files, legacy } = await previewZip(new Blob([new Uint8Array(archive)]))
          expect(legacy).toBe(false)
          expect(data.items).toHaveLength(13)
          expect(data.notes).toHaveLength(7)
          expect(data.projects).toHaveLength(4)
          expect(data.tabs).toHaveLength(4)
          expect(data.active).toBe('reading2026')
          expect(data.versions[0].id).toBe('snapshot-1')
          expect(Buffer.from(await files.get('reading2026')!.arrayBuffer())).toEqual(original)
          if (baseline) expect(data).toEqual(baseline)
          else baseline = data
          expect(errors).toEqual([])
        } finally {
          await context.close()
        }
      } finally {
        if (target) await client.close()
      }
    })
  }
})
