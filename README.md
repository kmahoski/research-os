# Research OS · Public

Research OS is a single-user reading and writing studio. It opens in a browser on your computer. Projects, files, annotations, drafts, and snapshots stay in that browser profile. No account, cloud project, API key, or model is required.

## Run Locally

Use Node.js 22.14 or later and pnpm 9.15.9. To get a new checkout, run `git clone https://github.com/kmahoski/research-os.git Research-OS` and `cd Research-OS`. From the repository root run the following.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [Research OS](http://127.0.0.1:3000/) in a current browser. Desktop Chrome is the primary development browser. See [verification](#verify) for the other tested engines. Keep the **same address, port, and browser profile** when returning. A different hostname such as `localhost` has a separate storage area. A private browsing session can lose its data when it closes.

Use **Settings → Export Workspace ZIP** regularly. A local save survives a normal reload. Clearing site data, browser eviction, or losing a profile can remove it.

To use the production version, stop the development server first and run the following.

```sh
pnpm build
pnpm start
```

The build writes a static site to `out/`. The preview serves that directory on the same loopback address. Neither command deploys anything. Scripts copy PDF.js resources and third-party notices from installed dependencies. Fonts and the PDF worker are local. The initial dependency install needs a package cache or registry access.

## Try the Reading Studio

1. The first launch opens **Graph Neural Networks for Protein Classification**. The example is fictional. Choose **Settings → Start Blank** for a separate workspace, or **Explore Example** to start a fresh sample. Switch back under Local Workspaces. To remove an inactive workspace, download its backup, check the ZIP was saved, then confirm removal.
2. Enter page 3 and press Enter, or use **Contents** to search pages and revisit bookmarks. Select “Mean pooling averages the final node vectors.” Choose a color and **Add Note**. Write your own commentary. For keyboard selection use **Add Note → Select Passage** and Shift with the arrow keys. **Highlight** saves a passage by itself. Add Note also works on an entire item or scanned page.
3. Choose **Insert in Draft**. Review the excerpt, commentary, attribution, and locator. Choose Literature Review, a different draft, or a new one. Append or use the remembered caret. **Insert with Citation** opens both resources. Undo and Redo include the internal citation link.
4. Choose **Preview** in the draft. Move the source away from page 3. Reload, follow the citation, then use **Back** to restore both panes, including the previous page and draft position. Changing a note later leaves the inserted words intact.
5. Use **Export** on the draft for the source, matching BibTeX, or both as a ZIP. A full backup also includes the originals and locations needed to recover precise links. See [Migration and Recovery](docs/MIGRATION.md).

## Work Across Projects

- **New** creates documents, references, assets, experiments, projects, and standalone Markdown notes. Drop local files on the window or use **Library → Import Files**. The picker reports errors per file. Review the batch before importing.
- Combine **Library → Filters** with text, project scope, favorites and sorting. **Back** returns to the list, including the filters and scroll position. These view preferences last until a reload or workspace change. Choose a highlighted passage in the reader to bring its note to the top of the inspector. This leaves the stored note order intact.
- Use **Details** to edit metadata and project membership or copy a citation key. Link a paper and code through **Related**. An **Undo** action restores an accidentally removed link. Removing a membership leaves the shared resource and its notes intact. Archive shows affected links and can be reversed.
- The project switcher filters the working views. **Cmd/Ctrl+K** searches across projects. Search includes text where available and offers local PDF indexing for older imports. Select a result with the arrow keys and Enter. Escape closes a dialog or exits focus mode.
- **Source / Preview / Split** controls one document. **Split View** in the tab bar opens two resources. Drag either the pane divider or inspector edge, or use the arrow keys on a focused divider. Double-click the divider or press Home to reset. Selecting one of the two grouped tabs changes the active pane and inspector. If the sidebars leave too little space, the same tabs switch between the documents. When space returns, the panes return to their preferred proportions. On narrow screens the bottom switcher keeps the reader, notes, and draft in one column.
- Use **Snapshots** to name a revision. Restoring takes a snapshot of the current draft first. The in-session undo stack is temporary. Snapshots are saved and exported. Narrow editors group history, outline, undo, and redo in **Document Actions**.
- **References** supports manual records, DOI checks, BibTeX import and export, and citing drafts. Changes to a key keep the prior key as an alias. Unsupported entries and conflicts are shown before a BibTeX import. Use the general file import to keep a `.bib` as editable source.
- **Research Assets** holds code, datasets, model metadata, figures, and links. CSV row numbers open row annotations. **Experiments** uses editable sections and linked resources. **Knowledge Graph** groups relationships by connected item. Open a neighbor to explore it, then open the central item to visit it. The list below shows each relationship separately. Open **Graph Explorer** in the example to vary the averaging rounds.
- **AI Assistant** prepares text from the selected passage and checked notes. Filter and check sources, then review the exact preview before copying or downloading. The prompt stays in memory while you move between views. Reloading or switching workspaces clears it. There are no provider requests.

## Reading and Keyboard Controls

**Appearance** includes light, dark, and system themes, control density, reading face, text size, line spacing and page width. The theme travels with the workspace ZIP. Other display preferences, including inspector width and code wrapping, stay in this browser profile. Code wraps by default on narrow screens. The editor footer shows the current line and column. Select that position to jump to another line.

Use Cmd on macOS or Ctrl elsewhere for the modifier below.

| Shortcut                            | Action                                                             |
| ----------------------------------- | ------------------------------------------------------------------ |
| Modifier + K                        | Search across projects. Use the arrows and Enter to open a result. |
| Modifier + comma                    | Open Settings                                                      |
| Modifier + backslash                | Toggle navigation                                                  |
| Modifier + Shift + F                | Toggle Focus Mode in the studio                                    |
| Modifier + F                        | Find and replace in focused source                                 |
| Modifier + Option/Alt + G           | Go to a line in focused source                                     |
| Modifier + Z / Modifier + Shift + Z | Undo or redo in source                                             |
| Left / Right                        | Change page with the reader focused or resize a selected divider   |
| Escape                              | Close the current dialog, menu, or focus mode                      |
| ?                                   | Open keyboard shortcuts outside text entry                         |

On small screens use **Reader**, **Notes**, and **Draft** at the bottom. Open the reader's additional actions for zoom, color, and bookmarks. Use **Studio** in the tab strip to return to the last open document.

## Supported Formats and Limits

- PDF.js displays one page at a time with selectable embedded text. Scanned pages accept page notes. No OCR or password handling is included. Unencrypted EPUBs use text chapters in spine order. HTML preview extracts readable text and omits active content and remote images. Raster image viewing depends on the browser's decoder.
- CodeMirror supports Markdown, LaTeX, plain text, Python, R, Julia, JavaScript, TypeScript, SQL, Bash, HTML, CSS, JSON, CSV, BibTeX, YAML, TOML, and plain configuration files. It preserves extensions and UTF-8 text. Original attachments can be downloaded separately.
- Markdown supports tables, footnotes, fenced code, and math. LaTeX preview covers common sections, basic emphasis, math, and citations. Full TeX compilation, code execution, remote embedding, and model loading are outside this edition. Unrecognized commands remain in source.
- Use `[@ellison2026, p. 3]` or `\cite[p. 3]{ellison2026}` for a single reference. Use the insertion flow for an exact passage link. Arbitrary bibliography macros, compound citation syntax, and full style processing are unsupported. Nonbibliographic items use workspace-local `research:` links.
- Files have a 64 MiB limit each, 4 MiB for text input and EPUB text. The file picker caps original attachments at 192 MiB per workspace. Save BibTeX files as UTF-8. PDF import reads up to 5,000 pages with up to 4 million indexed characters. The CSV table shows 2,000 records. The full text stays editable. ZIP limits and recovery caveats are in the migration guide.
- Each document and note can hold up to 16 million UTF-16 code units. A workspace can contain up to 10,000 resources, 5,000 projects, 50,000 notes and 50,000 snapshots. Available browser storage and the portable ZIP size can impose lower practical limits.

## Verify

```sh
pnpm check
pnpm build
pnpm test:e2e
```

The check runs Prettier, ESLint, strict TypeScript, and Vitest, including isolated IndexedDB and the supplied archives. Browser tests start a separate loopback server for `out/` on port 43751. They use temporary browser profiles and synthetic files. On this Mac they use installed Chrome. On a machine without Chrome, install Playwright's Chromium once with `pnpm exec playwright install chromium`. Use `ROS_TEST_PORT` for a different port, or `ROS_URL=http://127.0.0.1:3000 pnpm test:e2e` to check an already running development server.

For a focused check of layout, keyboard, touch and accessibility, run `pnpm test:e2e accessibility polish` after a build. The **Research OS — Interface Review** VS Code task runs both steps.

You can run the browser suite against Playwright's WebKit and Firefox builds. The following commands keep test engines in an ignored project folder. Installing them requires a one-time download.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/build/test-engines"
pnpm exec playwright install webkit firefox
ROS_ENGINE=webkit pnpm test:e2e
ROS_ENGINE=firefox pnpm test:e2e
pnpm test:transfer
```

The optional transfer test passes an actual backup between clean Chromium, WebKit, Firefox and Chromium profiles. It checks the entire workspace, the Unicode annotation, the PDF highlight, the page 2 bookmark, and the original attachment bytes. The corresponding VS Code task uses the same ignored browser folder. Install all three Playwright engines there if Chrome is unavailable.

VS Code tasks live in [tasks.json](.vscode/tasks.json). See the [review notes](docs/REVIEW.md) for design decisions and [Progress](docs/PROGRESS.md) for actual test results. [Third-party notices](docs/THIRD-PARTY.md) describe the bundled libraries and fonts.

Keep personal archives, browser profiles, and credentials outside the repository. The supplied teaching fixtures are the only sample archives used by tests.
