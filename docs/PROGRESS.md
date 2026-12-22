# Research OS Public

The starting folder contained the handoff, instructions, tasks and three synthetic fixtures. There was no app or hand-authored `dist/` to replace. This is the local Public edition. The supplied product brief is `Research-OS-Codex-Master-Prompt.md`. The initial implementation and review were local. The subsequent repository handoff was requested separately.

## Baseline and Migration

- Added the App Router shell, strict types, browser-only workspace storage, isolated import previews, the example and blank workspace switcher, and versioned ZIP export.
- `pnpm typecheck` passed. `pnpm test` passed 4 tests including both supplied Studio ZIPs, attachment byte comparison, malformed input, and stale writers in isolated IndexedDB.
- `pnpm dev` served the example. Chrome restored `studio-v1.zip` through Settings and showed 12 resources, 6 notes, 4 projects, and 3 tabs. Inspected the 1440 px and 375 px light reader and 768 px dark page 3.
- Independently restored `studio-v1-attachment.zip` with 13 resources, 7 notes, 4 projects and 4 tabs. Confirmed the PDF on page 2, its bookmark, the Unicode note, and the draft snapshot. Both workspaces round-trip through the v2 ZIP with matching semantic records. The original fixture checksums are unchanged.

## Reading and Writing

- `ROS_URL=http://127.0.0.1:3000 pnpm test:e2e` passed the first workflow test. Page 3 selection, commentary, citation insertion, undo and redo, preview, independent page movement, reload, exact return, Back and a fresh browser context restore were exercised.
- `ROS_URL=http://127.0.0.1:3000 pnpm test:e2e pdf` passed the supplied attachment fixture. Actual mouse selection on page 2 survived zoom, reload and a ZIP transfer. The download and ZIP bytes both matched the supplied PDF.
- `ROS_URL=http://127.0.0.1:3000 pnpm test:e2e import` passed 2 tests covering the file chooser, mixed file errors, stored PDF text and highlights, Python whitespace and CRLF, safe HTML, and EPUB reading order.

## Projects, Records and Resilience

- Added independent project memberships, shared notes, related resources, searchable content, reversible archiving, an experiment form, a relationship graph and list, and prompt preparation with no provider integration.
- Added CSV row navigation, code-line notes, document history, source and BibTeX export, alias-preserving citation-key edits, and the six-node example. Repeated passages use surrounding context. Ambiguous quotes remain visible and can be reattached manually.
- Tested concurrent tabs, browser storage failures, interrupted writes and recovery into a separate workspace. A storage spy confirmed one head write and one record write on a draft edit. Tests interrupted saves after queuing writes and verified full rollback, original files and successful retry.
- Inspected rendered reader, editor, split, inspector and mobile views. Fixed compact toolbar overflow, focus handling, contrast during appearance changes, and invalid page locators. Checked keyboard passage selection and retained caret and scroll after citation navigation.

## Initial Local Verification · 22 December 2026

Node.js 22.14.0 and pnpm 9.15.9 on macOS. Run from the repository root.

- `pnpm install --frozen-lockfile` completed successfully.
- `pnpm dev` served the app on `http://127.0.0.1:3000/`.
- `pnpm check` passed Prettier, ESLint with zero warnings, strict TypeScript, and all 18 unit and integration tests in four files.
- `pnpm build` produced the static export in `out/` without credentials.
- `pnpm test:e2e` passed 21 of 21 tests on the production export in Chrome with zero retries. Playwright used a separate loopback server and isolated browser contexts. The test guard found no browser errors or external HTTP requests on the tested pages. Axe checks sampled the reader, editor, library, notes and settings.
- `pnpm start` returned HTTP 200 on `http://127.0.0.1:3000/`. Reviewed the production reader and split draft at 1440 px and the system dark appearance at 375 px.
- A further Chrome test imported the first Studio archive through Settings and verified the records in a downloaded v2 backup. On the restored graph explorer, eight averaging rounds produced degree 2 and mean 1 on both graphs, with triangle counts 0 and 2.

## Design and Reliability Review · 22 December 2026

The [review notes](REVIEW.md) describe the findings and design choices. The edition remains Public. The preview, files, fonts, PDF worker, search, notes and prompt preparation run locally.

- Refined the rail, grouped document tabs, toolbars, inspector, dialogs, tables and empty states around shared light and dark tokens. Added display preferences, a searchable contents list, keyboard shortcuts, adjustable panes, focus return and a one-document layout when sidebars leave too little room.
- Kept list position, expanded note rows, filters and graph history across navigation. Grouped connections to the same item, labeled the item and relationship counts separately and moved keyboard focus to the central item after traversal. Added project controls, relationship undo, prompt selection and preview, code status and line navigation. Corrected position loss after PDF rendering, page-only jumps and rapid focus changes in the editor.
- Clicking a highlighted passage reveals the corresponding note even when a previous inspector filter would exclude it. Larger note lists render in batches, and queries resolve note membership with a single resource index.
- Preserved mixed line endings in documents and snapshots, long filename extensions, prior citation keys and additional BibTeX publication fields. Tightened size checks, revision checks, failure rollback, workspace removal and recovery of interrupted file imports.
- Reproduced a WebKit storage issue with binary records. New files use byte buffers, while previous Blob records remain readable. Resolved a Firefox content policy warning by disabling the schema validator's dynamic compilation probe. The browser suite monitors uncaught errors, console errors, policy violations and outside HTTP requests on the tested pages, including the second writer and fresh restore contexts.
- Inspected the rendered reader, inspector, split editor, graph, prompt builder, collections, projects and settings at desktop and narrow widths. Sampled 320, 375, 768, 924, 1280 and 1440 px widths, phone landscape, light and dark themes, and compact controls. Chrome's separate axe target-size scan reported no violations across 24 sampled states.
- In a fresh Chrome profile a batch of 1,000 synthetic references showed 60 entries in the preview, expanded to 120, and retained a searchable final entry after save and reload. A WebKit stress check preserved the line 6 caret through ten rapid wrap, resize, Find, Escape and reload cycles. Four repeated WebKit editor tests also passed with a pasted query and selected match.
- Restored both supplied archives separately. The first retained 12 resources, 6 notes, 4 projects and 3 tabs. The second retained 13 resources, 7 notes, 4 projects, 4 tabs and the saved draft revision. The PDF opened on page 2, its bookmark and selection survived zoom and reload, and the original download and restored ZIP matched the fixture bytes.

### Verification

- `pnpm check` passed formatting, zero-warning lint, strict TypeScript and 33 tests in six Vitest files.
- `pnpm build` produced the static site. `pnpm start` returned HTTP 200 for the app, app icon, PDF worker and license notices on `http://127.0.0.1:3000/`.
- `pnpm test:e2e` passed 41 of 41 tests in Chrome 159.0.8154.113. With `PLAYWRIGHT_BROWSERS_PATH="$PWD/build/test-engines"` exported, `ROS_ENGINE=webkit pnpm test:e2e` passed 41 of 41 in Playwright WebKit 27.2, and `ROS_ENGINE=firefox pnpm test:e2e` passed 41 of 41 in Firefox 162.0.1. The three runs used zero retries. The browser guard reported no uncaught exceptions, console errors, content policy violations or external HTTP requests during these tests.
- `pnpm test:e2e accessibility polish` also passed all 20 focused Chrome checks. These include the larger note collection, graph navigation and sampled axe rules through WCAG 2.2 AA. Browser automation provides partial accessibility coverage.
- `pnpm test:transfer` passed with the [optional browser setup](../README.md#verify). Chrome exported the attachment fixture to WebKit, then to Firefox and back to a fresh Chrome context. Each hop loaded an actual downloaded ZIP and verified all workspace records, the Unicode note, the exact highlight and bookmark on page 2, the saved snapshot and all 2,113 bytes of the original PDF.

## Repository Handoff · 22 December 2026

- The tested Public client is the baseline for the new `research-os` repository. The app remains browser-local. The source checkout does not contain a saved browser workspace.
- Public starts at `http://127.0.0.1:3000/`. A folder change leaves existing data on the same origin. To back up, use **Settings → Export Workspace ZIP** and keep the backup outside the checkout.
- From the new Public checkout, `pnpm install --frozen-lockfile --offline` reused all 542 packages. `pnpm check` passed 33 tests, `pnpm build` succeeded and `ROS_TEST_PORT=43753 pnpm test:e2e` passed all 41 Chrome tests. The app, tests, scripts and fixtures matched the original verified tree.
- Only the three immutable synthetic fixtures accompany the source. Dependency installs, PDF.js copies, compiled output, screenshots, browser profiles and temporary test engines are excluded.
- The focused interaction tests for graph focus and the larger collection passed in Chrome, WebKit and Firefox. The collection test adds 90 notes, selects an older passage, returns to a previously expanded list, shows over 80 relationships and compares all exported notes to the original order.

## Next Session

Return to the same origin and browser profile for your own work. For a separate library, choose **Settings → Start Blank** or follow [Migration and Recovery](MIGRATION.md) with a copy of an exported workspace. Keep the original and an independent backup.

Physical phones, the installed Safari app and screen readers still merit hands-on verification. Start with keyboard passage selection and the page 2 PDF citation round trip, using synthetic data. Public includes no OCR, full TeX compiler, code execution, cross-device sync or live AI.
