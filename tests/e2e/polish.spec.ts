import { expect } from '@playwright/test'
import {
  test,
  launch,
  nav,
  button,
  saved,
  backup,
  selectText,
  download,
  restore,
  marked,
} from './helpers'
import { previewZip } from '../../src/io/archive'
import { exportZip } from '../../src/io/export'
import { makeAnchor } from '../../src/domain/model'

test('reading controls, keyboard shortcuts and inspector size survive a reload without changing the workspace', async ({
  page,
}) => {
  await launch(page)
  const width = () => page.locator('.inspector').evaluate((el) => el.getBoundingClientRect().width)
  const before = await width()
  const divider = page.getByRole('separator', { name: 'Resize Inspector' })
  await divider.press('ArrowLeft')
  expect(await width()).toBeCloseTo(before + 16, 0)
  await button(page, 'Appearance').click()
  const settings = page.locator('dialog')
  await button(settings, 'Increase Text Size').click()
  await button(settings, 'Inter').click()
  await button(settings, 'Narrow').click()
  await button(settings, 'Relaxed').click()
  await button(settings, 'Close').click()
  await page.reload()
  await expect(page.locator('.manuscript')).toBeVisible()
  expect(await width()).toBeCloseTo(before + 16, 0)
  await expect(page.locator('.manuscript')).toHaveCSS('font-size', '18.9px')
  await expect(page.locator('.manuscript')).toHaveCSS('font-family', /Inter/)
  await expect(page.locator('.manuscript')).toHaveCSS('max-width', '708px')
  await divider.press('Home')
  expect(await width()).toBeCloseTo(before, 0)
  await page.keyboard.press('?')
  await expect(page.locator('dialog')).toContainText('Keyboard Shortcuts')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+Shift+f')
  await expect(page.locator('.rail')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('.rail')).toBeVisible()
  const zip = await backup(page)
  const { data } = await previewZip(new Blob([new Uint8Array(zip)]))
  // The fresh example starts at revision zero. Display changes do not edit it.
  expect(data.rev).toBe(0)
})

test('page contents, bookmark return, keyboard navigation and a page-only citation keep correct scroll', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Contents').click()
  await page.getByLabel('Find a page').fill('counterexample')
  const chapter = page.locator('.contents-list .result').filter({ hasText: 'Page 3' })
  await chapter.click()
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
  await button(page, 'Bookmark Page').click()
  const reader = page.locator('.pane-scroll')
  await reader.press('ArrowRight')
  await expect(page.getByRole('spinbutton')).toHaveValue('4')
  await reader.evaluate((el) => (el.scrollTop = el.scrollHeight))
  await button(page, 'Bookmarks').click()
  await page.locator('.contents-list .result').filter({ hasText: 'Page 3' }).click()
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
  expect(await reader.evaluate((el) => el.scrollTop)).toBe(0)
  await saved(page)
  await page.reload()
  await expect(button(page, 'Remove Bookmark')).toBeVisible()
})

test('collection filters, favorites and sort can be combined, cleared and used from a keyboard', async ({
  page,
}) => {
  await launch(page)
  await nav(page, 'Library').click()
  const results = page.locator('.resource-line')
  const total = await results.count()
  await button(page, 'Favorites Only').click()
  await expect(results).toHaveCount(2)
  await button(page, 'Filters').click()
  await page.getByLabel('Filter by Type').selectOption('Paper')
  await expect(results).toHaveCount(1)
  await page.getByLabel('Search Library').fill('no-such-entry')
  await expect(results).toHaveCount(0)
  await button(page, 'Clear Search').click()
  await expect(page.getByLabel('Search Library')).toBeFocused()
  await button(page, 'Clear Filters').click()
  await expect(results).toHaveCount(total)
  await page.getByLabel('Sort', { exact: true }).selectOption('Title')
  const titles = await results.locator('.resource-main strong').allTextContents()
  expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)))
  await page.keyboard.press('ControlOrMeta+k')
  await page.locator('dialog input').fill('literature')
  await expect(page.locator('.search-results .result').first().locator('mark').first()).toHaveText(
    'Literature',
  )
  await page.keyboard.press('Enter')
  await expect(page.locator('.cm-content')).toBeVisible()
})

test('graph connections do not overlap at desktop or mobile widths and support keyboard exploration', async ({
  page,
}) => {
  await launch(page)
  await nav(page, 'Knowledge Graph').click()
  const map = page.locator('.map')
  await expect(map.locator('.neighbour')).toHaveCount(10)
  await expect(page.locator('.graph-heading')).toContainText('11 items · 13 relationships')
  await expect(
    button(map, 'Explore Resource Cited by · Related to Literature Review'),
  ).toBeVisible()
  await button(page, 'Next Connections').press('Enter')
  await expect(map.locator('.hub')).toBeFocused()
  await expect(map.locator('.neighbour')).toHaveCount(1)
  await button(page, 'Previous Connections').press('Enter')
  await expect(map.locator('.hub')).toBeFocused()
  for (const width of [1440, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 810 })
    await expect
      .poll(() =>
        map.evaluate((el) => {
          const root = el.getBoundingClientRect()
          const boxes = Array.from(el.querySelectorAll('button'), (b) => b.getBoundingClientRect())
          return boxes.every(
            (a, i) =>
              a.left >= root.left - 1 &&
              a.right <= root.right + 1 &&
              !boxes
                .slice(i + 1)
                .some(
                  (b) =>
                    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
                ),
          )
        }),
      )
      .toBeTruthy()
  }
  await page.getByLabel('Connection Type').selectOption('Note')
  await expect(map.locator('.neighbour')).toHaveCount(3)
  await map.locator('.neighbour').first().press('Enter')
  await expect(map.locator('.hub')).toHaveAccessibleName(/Open Note/)
  await expect(map.locator('.hub')).toBeFocused()
  await button(page, 'Previous Graph Node').press('Enter')
  await expect(map.locator('.hub')).toHaveAccessibleName(/Open Resource/)
  await expect(map.locator('.hub')).toBeFocused()
})

test('prompt preparation keeps checked content across views, downloads the preview verbatim and clears on reload', async ({
  page,
}) => {
  await launch(page)
  const phrase = 'A protein can bring residues close together in space'
  await selectText(page, page.locator('.manuscript'), phrase)
  await nav(page, 'AI Assistant').click()
  const instructions = page.getByLabel('Instructions')
  const preview = page.locator('.prompt-output pre')
  await expect(preview).toContainText(phrase)
  await instructions.fill('Compare the topology and the features.')
  await page.getByLabel('Search Sources').fill('motivation')
  await button(page, 'Select Matches').click()
  await expect(preview).toContainText('motivation')
  await expect(page.locator('.prompt-actions')).toContainText('2 sources')
  await nav(page, 'Notes').click()
  await nav(page, 'AI Assistant').click()
  await expect(instructions).toHaveValue('Compare the topology and the features.')
  const file = await download(page, button(page, 'Download'))
  expect(file.toString()).toEqual(await preview.textContent())
  expect(file.toString()).toContain(phrase)
  expect(file.toString()).toContain('@ellison2026')
  await button(page, 'Clear Sources').click()
  await expect(preview).toHaveText('Compare the topology and the features.')
  await page.reload()
  await nav(page, 'AI Assistant').click()
  await expect(instructions).toBeEmpty()
  await expect(button(page, 'Copy Prompt')).toBeDisabled()
})

test('project archive is cancellable and restores existing shared memberships', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Projects').click()
  const archive = button(page, 'Archive Protein Classification')
  await archive.click()
  const dialog = page.locator('dialog')
  await expect(dialog).toContainText('10 resources')
  await button(dialog, 'Cancel').click()
  await expect(archive).toBeFocused()
  await archive.click()
  await button(dialog, 'Archive Project').click()
  await expect(nav(page, 'Protein Classification')).toHaveCount(0)
  await nav(page, 'Archive').click()
  await button(page, 'Restore Project').click()
  await nav(page, 'Protein Classification').click()
  await expect(page.locator('.collection-summary')).toHaveText('10 resources · 6 notes')
  await button(page, 'Return to Studio').click()
  await expect(page.locator('.manuscript')).toBeVisible()
  await expect(page.locator('.note-card')).toHaveCount(3)
})

test('every destination fits the viewport with compact navigation and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 692 })
  await launch(page)
  const widths = [320, 375, 768]
  async function checkLayout(view: string) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 780 })
      const overflow = await page
        .locator(
          '.studio,.workspace,.topbar,.tab-strip,.page-scroll,.page-body,.toolbar,.editor-tools,.mobile-switch,.pane-scroll,.inspector-scroll',
        )
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
        )
      expect.soft(overflow, view + ' at ' + width + 'px').toEqual([])
    }
  }
  await checkLayout('Reader')
  await button(page.locator('.mobile-switch'), 'Draft').click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await checkLayout('Draft')
  for (const route of [
    'Home',
    'Library',
    'Documents',
    'Notes',
    'References',
    'Research Assets',
    'Experiments',
    'Knowledge Graph',
    'AI Assistant',
    'Projects',
    'Archive',
    'Settings',
  ]) {
    await button(page, 'Open Navigation').click()
    await button(page.locator('.rail'), route).click()
    await expect(page.locator('.page-scroll h1')).toBeVisible()
    await checkLayout(route)
  }
})

test('code status, go to line, wrapping and narrow search controls retain the source', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'protein_graph.py').click()
  const cursor = page.locator('.cursor-position')
  await cursor.click()
  const line = page.locator('.cm-goto-line input')
  await expect(line).toBeFocused()
  await line.fill('6')
  await line.press('Enter')
  await expect(cursor).toHaveText('Ln 6, Col 1')
  await page.keyboard.press('Shift+ArrowRight')
  await expect(cursor).toHaveText('Ln 6, Col 2')
  await expect(page.locator('.selection-size')).toHaveText('1 selected')
  await page.keyboard.press('ArrowLeft')
  const wrap = button(page, 'Wrap Long Lines')
  await expect(wrap).toHaveAttribute('aria-pressed', 'false')
  await wrap.click()
  await page.setViewportSize({ width: 320, height: 720 })
  await expect(page.locator('.cm-content')).toHaveClass(/cm-lineWrapping/)
  await button(page, 'Find').click()
  await expect(button(page, 'Replace All')).toBeInViewport()
  const panel = page.locator('.cm-panels')
  await expect
    .poll(() =>
      panel.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
      ),
    )
    .toBeTruthy()
  await page.keyboard.press('Escape')
  await expect(page.locator('.cm-content')).toBeFocused()
  await expect(cursor).toHaveText('Ln 6, Col 1')
  await saved(page)
  await page.reload()
  await expect(wrap).toHaveAttribute('aria-pressed', 'true')
  await expect(cursor).toHaveText('Ln 6, Col 1')
  await expect(page.locator('.cm-content')).toContainText('def degrees(edges):')
  await button(page, 'Find').click()
  const search = page.locator('.cm-search input[name=search]')
  await search.fill('degrees')
  await search.press('Enter')
  await search.press('Escape')
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('degrees')
})

test.describe('touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })
  test('tap through the inspector, insertion, preview and exact source return in one column', async ({
    page,
  }) => {
    await launch(page)
    const mobile = page.locator('.mobile-switch')
    await button(mobile, 'Notes').tap()
    const note = page.locator('.note-card').first()
    await expect(note).toBeVisible()
    await page.setViewportSize({ width: 375, height: 720 })
    await expect(note).toBeVisible()
    await button(note, 'Insert in Draft').tap()
    const insert = button(page, 'Insert with Citation')
    await expect(insert).toBeInViewport()
    const dialog = page.locator('.dialog-body')
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      .toBeTruthy()
    await expect(page.getByLabel('Locator')).toHaveValue('p. 1')
    await insert.tap()
    await expect(page.locator('.cm-content')).toBeVisible()
    await button(page, 'Preview').tap()
    await button(mobile, 'Source').tap()
    const pair = page.getByRole('group', { name: 'Split Documents' })
    await button(pair, 'Literature Review').tap()
    await expect(page.locator('.preview')).toBeVisible()
    await button(pair, 'Graph Neural Networks for Protein Classification').tap()
    await button(page, 'Next Page').tap()
    await button(mobile, 'Draft').tap()
    await page.locator('.citation').last().tap()
    await expect(page.getByRole('spinbutton')).toHaveValue('1')
    await expect
      .poll(() => page.evaluate(() => CSS.highlights.get('visited-passage')?.size))
      .toBe(1)
    await button(page, 'Back').tap()
    await expect(page.locator('.preview')).toBeVisible()
  })
  test('creating from Notes opens a writable document in place of the phone inspector', async ({
    page,
  }) => {
    await launch(page)
    await button(page, 'Notes').tap()
    await button(page, 'New').tap()
    await button(page, 'Document').tap()
    await page.locator('dialog').getByLabel('Title', { exact: true }).fill('Working notes')
    await button(page, 'Create Document').tap()
    const editor = page.locator('.cm-content')
    await expect(editor).toBeVisible()
    await expect(editor).toBeFocused()
    await expect(button(page, 'Close Working notes')).toBeInViewport({ ratio: 0.99 })
    await page.keyboard.type('Ready for writing')
    await expect(editor).toContainText('Ready for writing')
    await saved(page)
    await page.reload()
    await expect(editor).toContainText('Ready for writing')
    await button(page.locator('.mobile-switch'), 'Notes').tap()
    await button(page, 'New').tap()
    await button(page, 'Import Files').tap()
    await page.getByLabel('Choose Files', { exact: true }).setInputFiles({
      name: 'reading.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('A new page'),
    })
    await button(page, 'Import 1').tap()
    await expect(editor).toBeVisible()
    await expect(editor).toContainText('A new page')
  })
  test('long project names and searchable experiment links stay usable at 320 pixels', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 675 })
    await launch(page)
    await button(page, 'New').tap()
    await button(page, 'Project').tap()
    const name = 'LongProject'.repeat(10)
    await page.getByLabel('Project Name').fill(name)
    await button(page, 'Create Project').tap()
    const section = page.locator('.page-scroll')
    await expect(section.getByRole('heading', { name })).toBeVisible()
    expect(await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy()
    await button(page, 'New').tap()
    await button(page, 'Experiment').tap()
    await page.getByLabel('Title', { exact: true }).fill('Sample experiment')
    const create = button(page, 'Create Experiment')
    await expect(create).toBeInViewport()
    const search = page.getByRole('searchbox', { name: 'Search Linked Resources' })
    await search.fill('protein_graph')
    await search.press('Enter')
    await expect(create).toBeVisible()
    await page.locator('dialog').getByLabel('protein_graph.py').check()
    await expect(create).toBeInViewport()
    await create.tap()
    await expect(page.locator('.cm-content')).toContainText('Sample experiment')
    await button(page.locator('.mobile-switch'), 'Notes').tap()
    await button(page, 'Related').tap()
    await expect(page.locator('.related-row')).toContainText('protein_graph.py')
  })
})

test('Back restores collected results, the selected filter and position without saving search terms', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1360, height: 660 })
  await launch(page)
  await nav(page, 'Library').click()
  const list = page.locator('.page-scroll')
  await page.getByLabel('Filter by Project').selectOption('')
  await page.getByLabel('Sort', { exact: true }).selectOption('Title')
  await button(page, 'Filters').click()
  await list.evaluate((el) => (el.scrollTop = 315))
  const row = page.locator('.resource-main').nth(4)
  await expect(row).toBeInViewport()
  const top = await list.evaluate((el) => el.scrollTop)
  await row.click()
  await button(page, 'Back').click()
  await expect(page.getByLabel('Sort', { exact: true })).toHaveValue('Title')
  await expect(button(page, 'Filters')).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeCloseTo(top, 0)
  await nav(page, 'Notes').click()
  await page.getByLabel('Search Notes').fill('motivation')
  await expect(page.locator('.note-card')).toHaveCount(1)
  await button(page, 'Go to Source').click()
  await button(page, 'Back').click()
  await expect(page.getByLabel('Search Notes')).toHaveValue('motivation')
  await saved(page)
  await page.reload()
  await nav(page, 'Notes').click()
  await expect(page.getByLabel('Search Notes')).toHaveValue('')
})

test('inspector links can be undone in order, citation keys copy and the New menu supports arrow keys', async ({
  page,
}) => {
  await launch(page)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          Reflect.set(window, 'copiedForTest', value)
        },
      },
      configurable: true,
    })
  })
  await button(page, 'Details').click()
  await button(page, 'Copy Citation Key').click()
  expect(await page.evaluate(() => Reflect.get(window, 'copiedForTest'))).toBe('ellison2026')
  await button(page, 'Related').click()
  const links = page.locator('.related-row strong')
  const before = await links.allTextContents()
  await button(page, 'Unlink protein_graph.py').click()
  await expect(links).toHaveCount(before.length - 1)
  await button(page.locator('.inspector'), 'Undo').click()
  await expect(links).toHaveText(before)
  await saved(page)
  await page.reload()
  await button(page, 'Related').click()
  await expect(links).toHaveText(before)
  await button(page, 'New').press('Enter')
  await expect(button(page, 'Document')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(button(page, 'Project')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('dialog')).toContainText('New Document')
  await page.keyboard.press('Escape')
  await expect(button(page, 'New')).toBeFocused()
})

test('narrow desktop splits keep both resources reachable without squeezing the toolbar or losing edits', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'Split View').click()
  await page
    .locator('.search-results button')
    .filter({ hasText: 'Literature Review' })
    .first()
    .click()
  const divider = page.getByRole('separator', { name: 'Resize Source and Draft' })
  for (let i = 0; i < 9; i++) await divider.press('ArrowLeft')
  await expect(divider).toHaveAttribute('aria-valuenow', '25')
  const source = page.locator('.cm-content')
  await source.press('ControlOrMeta+Home')
  await page.keyboard.type('Before resizing ')
  await page.setViewportSize({ width: 924, height: 768 })
  const widths = () =>
    page
      .locator('.pane')
      .evaluateAll((panes) => panes.map((pane) => Math.floor(pane.getBoundingClientRect().width)))
  await expect.poll(async () => Math.min(...(await widths()))).toBeGreaterThanOrEqual(320)
  await button(page, 'Open Navigation').click()
  await expect(divider).toBeVisible()
  await expect.poll(async () => Math.min(...(await widths()))).toBeGreaterThanOrEqual(320)
  await button(page, 'Show Inspector').click()
  const picker = page.getByRole('group', { name: 'Split Documents' })
  await expect(picker).toBeVisible()
  await expect(divider).toBeHidden()
  await expect(source).toContainText('Before resizing')
  const paper = button(picker, 'Graph Neural Networks for Protein Classification')
  await paper.press('Enter')
  await expect(paper).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.tab-name[aria-current]')).toHaveCount(1)
  await expect(nav(page, 'Library')).toHaveAttribute('aria-current', 'page')
  await button(page, 'Next Page').click()
  await expect(page.getByRole('spinbutton')).toHaveValue('2')
  await button(picker, 'Literature Review').click()
  await expect(nav(page, 'Documents')).toHaveAttribute('aria-current', 'page')
  await expect(source).toContainText('Before resizing')
  await button(page, 'Hide Inspector').click()
  await button(page, 'Collapse Navigation').click()
  await page.setViewportSize({ width: 1440, height: 920 })
  await expect(divider).toHaveAttribute('aria-valuenow', '25')
  await expect(page.getByRole('spinbutton')).toHaveValue('2')
  await expect(source).toContainText('Before resizing')
  await expect
    .poll(() =>
      page
        .locator('.toolbar')
        .evaluateAll((tools) => tools.every((t) => t.scrollWidth <= t.clientWidth)),
    )
    .toBe(true)
})

test('laptop windows show the example project shortcuts and landscape navigation can scroll as a whole', async ({
  page,
}) => {
  await launch(page)
  for (const height of [720, 768, 786, 820, 900]) {
    await page.setViewportSize({ width: 1280, height })
    await expect(nav(page, 'Time Series')).toBeInViewport({ ratio: 0.99 })
    await expect(nav(page, 'Settings')).toBeInViewport({ ratio: 0.99 })
  }
  await page.setViewportSize({ width: 667, height: 375 })
  await button(page, 'Open Navigation').click()
  await expect(button(page, 'Close Navigation')).toBeFocused()
  await nav(page, 'Settings').press('Enter')
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await button(page, 'Open Navigation').click()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Open Navigation')).toBeFocused()
})

test('an older highlight opens past the inspector limit and expanded note collections survive Back', async ({
  page,
}) => {
  await launch(page)
  const bundle = await previewZip(new Blob([new Uint8Array(await backup(page))]))
  const w = bundle.data
  const paper = w.items.find((item) => item.id === w.active)!
  const highlight = w.notes.find((n) => n.id === 'n1')!
  highlight.text = ''
  w.notes.unshift(
    ...Array.from({ length: 90 }, (_, index) => ({
      ...highlight,
      id: 'many-' + index,
      text: 'Reading log ' + index,
      anchor: makeAnchor(paper),
    })),
  )
  await restore(page, Buffer.from(await (await exportZip(bundle)).arrayBuffer()))
  const cards = page.locator('.inspector .note-card')
  await expect(cards).toHaveCount(48)
  await page.getByLabel('Filter Notes').selectOption('Commentary')
  await expect(page.locator('#note-n1')).toHaveCount(0)
  await expect.poll(() => marked(page, 'mark-0')).toContain(highlight.anchor.quote)
  const point = await page.evaluate(() => {
    const range = Array.from(CSS.highlights.get('mark-0')!)[0] as Range
    const box = range.getClientRects()[0]
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  await page.mouse.click(point.x, point.y)
  await expect(cards.first()).toHaveAttribute('id', 'note-n1')
  await expect(cards.first()).toHaveAttribute('aria-current', 'true')
  await expect(cards.first()).toBeInViewport()
  await expect(page.getByLabel('Filter Notes')).toHaveValue('All Pages')
  await nav(page, 'Notes').click()
  await expect(page.locator('.all-notes .note-card')).toHaveCount(48)
  await button(page, 'Show More Notes').click()
  const earlier = page.locator('#note-many-72')
  await button(earlier, 'Go to Source').click()
  await button(page, 'Back').click()
  await expect(earlier).toBeInViewport()
  await page.getByLabel('Search Notes').fill(paper.author)
  await expect(earlier).toContainText('Reading log 72')
  await nav(page, 'Knowledge Graph').click()
  await expect(page.locator('.edge-list li')).toHaveCount(80)
  await page.getByRole('button', { name: /Show More Connections/ }).click()
  await expect(page.locator('.edge-list li')).toHaveCount(103)
  const exported = await previewZip(new Blob([new Uint8Array(await backup(page))]))
  expect(exported.data.notes).toEqual(w.notes)
})
