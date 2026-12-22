import { expect } from '@playwright/test'
import { test, launch, button, saved, nav, backup, download, marked } from './helpers'
import { previewZip } from '../../src/io/archive'
test('new project, shared paper, code line and experiment notes survive membership changes', async ({
  page,
}) => {
  await launch(page)
  await button(page, 'New Project').click()
  await page.getByLabel('Project Name').fill('Second project')
  await button(page, 'Create Project').click()
  await expect(page.locator('.collection-summary')).toContainText('0 resources')
  await page.getByLabel('Add Existing Resource').selectOption('ellison2026')
  await button(page, 'Add to Project').click()
  await expect(page.locator('.collection-summary')).toContainText('1 resource · 3 notes')
  await page.locator('.resource-main').first().click()
  await button(page, 'Details').click()
  await expect(page.getByLabel('Second project', { exact: true })).toBeChecked()
  await expect(
    page.locator('.inspector').getByLabel('Protein Classification', { exact: true }),
  ).toBeChecked()
  await button(page, 'Related').click()
  await expect(page.locator('.related-row')).toContainText(['protein_graph.py'])
  await page.getByLabel('Link a Resource').selectOption('model')
  await expect(page.locator('.related-row')).toContainText(['Mean Pooling Baseline'])
  await button(page.locator('.tabs'), 'protein_graph.py').click()
  const line = page.locator('.cm-line').filter({ hasText: 'def degrees(edges):' })
  await line.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  await button(page, 'Blue').click()
  await button(page.locator('.selection-tools'), 'Add Note').click()
  await expect(page.locator('dialog')).toContainText('line 6')
  await page.locator('dialog textarea').fill('Code note · α')
  await button(page, 'Save Note').click()
  await nav(page, 'Protein Classification').click()
  await nav(page, 'Experiments').click()
  await page.getByText('Ring and Triangle Comparison', { exact: true }).click()
  await button(page, 'Add Note').click()
  await page.locator('dialog input[placeholder*="run"]').fill('run 01')
  await page.locator('dialog textarea').fill('Independent replication')
  await button(page, 'Save Note').click()
  await nav(page, 'Second project').click()
  await button(page, 'Remove from Project').click()
  await expect(page.locator('.collection-summary')).toContainText('0 resources')
  await nav(page, 'Protein Classification').click()
  await nav(page, 'Notes').click()
  await page.getByRole('searchbox').fill('Code note')
  await button(page.locator('.note-card'), 'Go to Source').click()
  await expect(page.locator('.cm-passage')).toContainText('def degrees(edges):')
  const archive = await backup(page)
  const { data } = await previewZip(new Blob([new Uint8Array(archive)]))
  const paper = data.items.find((r) => r.id === 'ellison2026')!
  expect(paper.projects).toEqual(['project-1'])
  expect(paper.related).toContain('model')
  expect(data.items).toHaveLength(12)
  expect(data.notes.filter((n) => n.target === paper.id)).toHaveLength(3)
  expect(
    data.notes.some((n) => n.target === 'comparison' && n.anchor.label === 'run 01'),
  ).toBeTruthy()
  expect(data.notes.some((n) => n.target === 'py' && n.anchor.label === 'line 6')).toBeTruthy()
})
test('reference import, metadata collision warnings, alias preservation and citing drafts', async ({
  page,
}) => {
  await launch(page)
  await nav(page, 'References').click()
  await button(page, 'Import BibTeX').click()
  const bib =
    '@book{martín, title={A {Nested} Title}, author={Martín, Rosa},year=2025,doi={10.1000/abc}}'
  await page
    .getByLabel('Entries', { exact: true })
    .fill(bib + '\n@book{ellison2026, title={Collision}}')
  await button(page, 'Preview Entries').click()
  await expect(page.locator('dialog [role=alert]')).toContainText('Citation key')
  await button(page, 'Import 1').click()
  const output = (await download(page, button(page, 'Export BibTeX'))).toString()
  expect(output).toContain('A {Nested} Title')
  expect(output).toContain('Martín, Rosa')
  await button(page, 'New Reference').click()
  await page.getByLabel('Title', { exact: true }).fill('Another')
  await page.getByLabel('DOI', { exact: true }).fill('https://doi.org/10.1000/ABC')
  await expect(page.locator('dialog [role=alert]')).toContainText('DOI')
  await button(page, 'Cancel').click()
  const row = page.locator('.resource-line').filter({ hasText: 'Graph Neural Networks' })
  await expect(row).toContainText('Literature Review')
  await button(row, 'Edit Details').click()
  await page.getByLabel('Citation Key').fill('ellison-new')
  await button(page, 'Save Changes').click()
  await row.locator('.citing button').first().click()
  await button(page, 'Preview').click()
  await page.locator('.citation').first().click()
  await expect(page.locator('.manuscript')).toBeVisible()
  await button(page, 'Back').click()
  await button(page, 'Export').click()
  expect((await download(page, button(page, 'Matching BibTeX'))).toString()).toContain(
    '@article{ellison2026',
  )
})
test('keyboard search, project graph, local prompts and recoverable archive', async ({ page }) => {
  await launch(page)
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByRole('searchbox').fill('the pooled vector')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
  await nav(page, 'Knowledge Graph').click()
  await expect(page.locator('.edge-list')).toContainText('annotates')
  await expect(page.locator('.edge-list')).toContainText('cites')
  await nav(page, 'AI Assistant').click()
  await page.getByLabel('Instructions').fill('Summarize with sources.')
  await page.locator('.source-choice').first().click()
  const prompt = (await download(page, button(page, 'Download'))).toString()
  expect(prompt).toContain('Summarize with sources.')
  expect(prompt).toContain('ellison2026')
  expect(prompt).toContain('motivation')
  await nav(page, 'Library').click()
  await button(page.locator('.resource-line').first(), 'Archive Resource').click()
  await expect(page.locator('dialog')).toContainText('3 notes')
  await button(page.locator('dialog'), 'Archive').click()
  await button(page, 'Restore Resource').click()
  await button(page, 'Restore').click()
  await saved(page)
  await page.locator('.resource-main').first().click()
  await expect.poll(() => marked(page, 'mark-2')).toHaveLength(1)
})

test('BibTeX file decoding rejects damaged bytes and accepts a corrected file with the same name', async ({
  page,
}) => {
  await launch(page)
  await nav(page, 'References').click()
  await button(page, 'Import BibTeX').click()
  const picker = page.getByLabel('BibTeX File')
  const original = { name: 'conference.bib', mimeType: 'text/plain' }
  await picker.setInputFiles({ ...original, buffer: Buffer.from([0xff, 0xfe, 0xff]) })
  await expect(page.getByRole('alert').filter({ hasText: 'UTF-8' })).toBeVisible()
  await expect(button(page, 'Preview Entries')).toBeDisabled()
  await picker.setInputFiles({
    ...original,
    buffer: Buffer.from(
      '@inproceedings{editor, publisher={Teaching Press}, title={Текст}, booktitle={Research Methods}}',
    ),
  })
  await expect(page.locator('dialog')).toContainText('1 ready to import')
  await button(page, 'Import 1').click()
  await saved(page)
  await page.reload()
  await nav(page, 'References').click()
  const output = (await download(page, button(page, 'Export BibTeX'))).toString()
  expect(output).toContain('title = {Текст}')
  expect(output).toContain('booktitle = {Research Methods}')
  expect(output).toContain('publisher = {Teaching Press}')
})
