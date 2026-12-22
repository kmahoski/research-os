# Research OS · Public Product Brief

This edition of the brief covers the local browser app. Read [Progress](docs/PROGRESS.md) before making changes. The central workflow is to read a paper, develop an idea in a note, use it in a manuscript, and return to the exact evidence months later.

## 1. Public Edition

This revision replaces the original study and claim workflow as the product direction. The primary objects are **resources, notes, and authored documents**. Projects organize them. Evidence reviews and experiments are useful when a researcher chooses them. A user can write a literature review without creating a research question, hypothesis, claim, experiment, or approval record.

- **Public** belongs in `research-os`. Build a complete single-user web app with multiple local projects, samples, and local files. Setup, core features, tests, and production build must work without accounts, secrets, hosted services, or model access.
- Preserve unrelated changes, personal work, historical decisions, file contents, stable IDs, and working links. If an earlier implementation includes claims, evidence, or reviews, retain access and test migration. Keep them secondary to reading and writing.
- Do not initialize a project inside a second project folder. Do not change remotes, make commits, push, deploy, modify live services, create paid resources, or publish anything unless I explicitly request it. Never copy private work, credentials, coursework, hosted site identifiers, or personal profile data into Public.

## 2. Determine What Is Available

The visual reference is **Research OS · Reading & Writing Studio**. A local checkout may have the original browser modules under `dist/`, including `index.html`, `app.js`, `render.js`, `seed.js`, `manuscript.js`, `pdfreader.js`, styles, and licensed local assets. In that layout, `dist/` is hand-authored source. Protect it before running any build or clean command. Use a separate output path. Establish the existing behavior and preserve it incrementally. Retain asset licenses.

If a working app exists, use its healthy stack and extend it. If only this brief, instructions, or test fixtures exist, build in this folder from the requirements below. No hosted login or network access to a private preview is required. The starter fixtures, when present, contain exported data. They do not contain the application.

For a new web project, prefer pnpm, Next.js App Router, React, strict TypeScript, accessible UI primitives, and Tailwind CSS or a small token-based stylesheet. Keep browser APIs in client-side modules and make the Public core entirely browser-local. Use a well-supported editor such as CodeMirror 6, PDF.js for PDFs, a safe Markdown pipeline, and KaTeX for math where useful. Check compatibility, keep the lockfile, and avoid a framework rewrite solely to match these preferences.

## 3. Make This Workflow Work First

1. **Read.** Open the example manuscript or import a PDF. Go to page 3, select a sentence, choose a highlight color, and click **Add Note**. Save the quoted passage and my interpretation separately. Also support a highlight alone and a note without a selection.
2. **Connect.** Open the note in the inspector or global Notes view. Follow it to the same passage. Link the paper to a second project and a code file without duplicating the paper or note.
3. **Write.** Choose **Insert in Draft**, pick **Literature Review** or create a draft, review the passage, commentary, attribution, and locator, then choose **Insert with Citation**. Insert at the remembered caret or offer to append. Leave the source intact and open the source and draft side by side. Make the insertion undoable.
4. **Verify.** Render the draft with math, a citation, and a bibliography. Move the paper to a different page, reload, and follow the citation. It must return to the cited page and, for an anchored insertion, the intended passage. A Back action restores my draft selection and scroll position. Preserve the citation if I later edit my note. Never silently rewrite the manuscript.
5. **Take the work with me.** Download editable source and a matching BibTeX file. Export the entire workspace, restore it in a clean browser profile, and repeat the navigation check.

Treat that sequence as the first release criterion. Prove a complete path early, then implement the remaining features. Prioritize recoverable user work above new screens.

## 4. Organize the Interface Around the Work

Use a quiet desktop workspace with a collapsible navigation rail, document tabs, a central reader or editor, and an optional right inspector with **Notes**, **Details**, and **Related**. Put project context, studio name, save state, appearance, and **New** in a compact header. Include a resizable source-and-draft split and a distraction-free focus mode. Keep source-and-preview within a single document distinct from viewing two resources.

| Destination | What I Can Do |
| --- | --- |
| Home | Resume reading and writing, revisit recent notes, and open favorites. |
| Library | Browse and import papers, articles, books, files, and web references. Filter by type, project, tag, author, or reading status. |
| Documents | Create and revise literature reviews, papers, articles, reports, chapters, technical notes, and source files. |
| Notes | Search standalone and linked notes, filter highlights, open the original location, and insert material into drafts. |
| References | Edit bibliographic records, check duplicates, manage citation keys, see citing drafts, and import or export BibTeX. |
| Research Assets | Organize applications, datasets, models, code, repositories, figures, plots, and other supporting material. |
| Experiments | Record a question, inputs, configuration, method, outcomes, and limitations. Link datasets, code, models, results, and figures. |
| Knowledge Graph | Explore real resource, note, citation, and project relationships. Provide a keyboard-accessible list of the same connections. |
| AI Assistant | Prepare a prompt from selected passages and notes. Preview sources and copy or download the prompt locally. |
| Projects | See a filtered workspace across all the above. Add or remove project membership independently from deletion. |

Provide project shortcuts in the sidebar, Settings, contextual creation, global search with Cmd/Ctrl+K, and a clear path back to the active document. Search titles, authors, identifiers, tags, notes, and indexed text. Show honest coverage when attachment text is unavailable. Build secondary destinations after the primary workflow. Hide unfinished controls until functional.

Open the example directly in the Reading Studio. Offer **Start Blank** and **Explore Example** without replacing user content. Resume the last real workspace on return. Keep sample data separable and removable. Use a neutral local profile for Public. Leave software delivery, repositories as projects, roadmaps, and publishing schedules to Project OS. A related link is sufficient for integration.

### Visual Direction

- Use Inter for controls, Source Serif 4 or a similar book face for reading, and JetBrains Mono for source. Use Title Case headings and consistent line icons. Aim for 65–80 characters per prose line. Keep headings, footnotes, equations, tables, captions, and figures typographically distinct.
- Match the studio's dark ink `#171C30`, indigo actions `#5046DF`, pale canvas `#EEF1F6`, white paper, and subtle dividers `#E3E6EF`. Support light, dark, and system appearance. Use labeled yellow, mint, lilac, blue, and coral highlights. Keep text legible on every highlight in both themes.
- On wide screens start near 230 px for navigation and 340 px for the inspector. Let the document use the remaining width. Collapse the inspector first, then the rail. On phones switch between reader, notes, and draft in one column while retaining location and unsaved edits. Keep the document's actions reachable by touch.
- Support keyboard-only use, visible focus, focus return, Escape, accessible names, non-color status cues, reduced motion, and useful loading, empty, conflict, and error states. Avoid marketing panels, decorative metrics, excessive cards, and emoji navigation.

## 5. Define the Content and Editing Rules

**One library.** Give each resource a stable ID, type, title, timestamps, revision, and optional metadata, body, attachments, project memberships, tags, and relationships. Keep content type, file format, and authorship independent. A published paper may have a PDF, a bibliography record, and multiple notes. A paper I am writing can be a Markdown or LaTeX draft. Use shared records across all views. Protect backlinks when editing, archiving, or removing an item. Show affected links and offer recovery.

**Every resource accepts notes.** Provide standalone Markdown notes and notes attached to whole items or precise locations. Store target ID, source revision, locator, excerpt, surrounding text, offsets or equivalent location data, color, and my commentary. Use PDF page and text position, EPUB chapter, document section or range, code lines and revision, or figure, dataset row, or run ID as appropriate. Reopen reliably after reflow or zoom. When anchoring is ambiguous, keep the excerpt, mark it for review, and offer reattachment. Never silently select the first repeated phrase. Allow page-level notes on scanned PDFs.

**Reading.** Import actual local files through the file picker and drag-and-drop. Support PDF navigation, selectable text, zoom, bookmarks, and saved position. Add text chapters for unprotected EPUB, safe HTML, Markdown, plain text, and image viewing. Make the limits of scanned, locked, unsupported, or oversize inputs clear. Preserve original attachments and allow download. Handle individual errors within a batch.

**Writing.** Provide editable raw source, preview, and split modes. Support Markdown with math, tables, footnotes, and fenced code. Support LaTeX source, common sections, citations, and math preview. Label the limits of the preview and preserve unsupported commands verbatim. Retain unmodified source on preview, export, and reopen. Provide undo, redo, find, word count, outline, independent tab state, autosave, named snapshots, and safe restoration with a pre-restore snapshot.

**Code and research assets.** Support syntax-aware reading and editing of Python, R, Julia, JavaScript, TypeScript, SQL, Bash, HTML, CSS, JSON, CSV, and BibTeX. Preserve whitespace and extensions. Offer a table view for CSV and a text view for configuration files. Store links and metadata for external apps, model artifacts, and repositories. Allow first-party interactive examples. Keep arbitrary code execution, model loading, full TeX compilation, and remote embedding outside the initial release.

**References and citations.** Support manual entry, normalized DOI duplicate checks, authors, title, year, venue, URL, and stable unique citation keys. Round-trip common BibTeX entries, including accented names and nested braces. Warn on unsupported input or key collisions. Preserve both portable text and internal source links. For page 3 use Markdown `[@ellison2026, p. 3]` or LaTeX `\cite[p. 3]{ellison2026}`. Render a deduplicated bibliography in citation order. Resolve page locators independently of current reading position. Highlight missing sources explicitly. Do not interpret code fences or literal examples as citations. For a nonbibliographic asset use a meaningful link to the resource and locator. Never fabricate authors, page numbers, or publication metadata.

**Assistance.** Prepare prompts locally and show the exact passages, notes and attributions before copy or download. Keep every workflow usable without a model. Never simulate a response or send work to a provider.

## 6. Make Migration and Recovery Dependable

Use separate domain, storage, import, editor, citation, and export modules. Validate data at runtime and version schemas. In Public use IndexedDB, transactional writes, per-record revisions, and separate binary storage so a keystroke never rewrites the PDF library. Show Saving, Saved Locally, Unsaved, and Retry accurately. Preserve a recoverable draft after quota failures, interrupted writes, or concurrent edits. Never report success before persistence completes.

The existing studio stores one workspace under IndexedDB database `research-os-studio-v1`, store `workspace`, key `data`. This is only accessible on the original origin. A localhost app needs **Settings → Export Workspace ZIP** from the hosted studio followed by a new **Import Workspace ZIP** action. The current demo supports export. Implement restore early. Leave the old data untouched until migration is verified.

- Recognize an unversioned studio archive by its structure. The authoritative `workspace.json` has `items`, `notes`, `projects`, `active`, `tabs`, `draft`, `recent`, `theme`, `versions`, and `rev`. Projects are names. Item `project` is an array, `related` contains resource IDs, `key` is the citation key, `pos` is the page, and `marks` holds bookmarks. Keep manuscript page blocks, including figures, math, and tables.
- Resolve notes by `r` and one-based `p`, retaining `id`, `quote`, `text`, `section`, and numeric `color`. Preserve version records with `id`, `r`, `body`, and `date`. Restore original bytes from `files/<id>` for every `attached: true` record. Treat `references.bib`, `notes.md`, and `documents/` as convenience exports. Do not reimport them as duplicates.
- Validate paths, counts, expanded sizes, IDs, relationships, binary presence, and schema versions before writes. Treat imported markup and URLs as untrusted. Block active content, automatic remote requests, unsafe protocols, and archive traversal. Preview the import, report issues, and restore to an isolated workspace by default. Require confirmation and a backup before replacing data. Cancellation or failure must leave the previous workspace usable.
- Export a documented, versioned ZIP containing the complete data, links, snapshots, files, and human-readable source. Verify by restoring into a fresh profile and comparing semantic records and exact attachment bytes. Provide individual document, notes, and bibliography exports too. Keep private exports outside version control.

## 7. Use a Realistic Example

Use original synthetic teaching material with fictional attribution, visibly labeled throughout. Start with **Graph Neural Networks for Protein Classification** open beside the **Literature Review** Markdown tab and `protein_graph.py`. Include a five-page sample paper, a diagram, equations, highlights with commentary, **Methods and Notation** in LaTeX, a CSV dataset, a model configuration, and a related experiment. Add small independent examples for Bayesian statistics and irregular time series. Keep all examples removable.

Compare a six-node ring with two disconnected triangles. Both have degree two at every node. With constant unit node features and neighbor averaging, both mean readouts remain one. Their triangle counts are zero and two. Provide a small accessible interactive graph and a table showing the calculation. Make clear that this is an illustrative baseline. Never present fictional papers or measurements as published findings.

If supplied, use these synthetic inputs under `docs/fixtures/` for repeatable testing. Keep the original test archives immutable.

| Input | Expected Result |
| --- | --- |
| `studio-v1.zip` | 12 resources, 6 notes, 4 projects, 3 open tabs, and the sample paper active. |
| `studio-v1-attachment.zip` | 13 resources, 7 notes, 4 projects, 4 tabs, a saved draft snapshot, and a two-page PDF active on page 2. |
| `reading-test.pdf` | Identical sentence on both pages. The second-page annotation must survive a reload, zoom change, and export/import. |

The archives represent separate workspaces. Import each into a fresh destination. If fixtures are absent, create equivalent synthetic test data and proceed. Never use real private research as sample data.

## 8. Verify Before Handing Back

Implement in this order. Maintain a runnable state and record test results after each pass.

1. Establish the baseline, safe storage, example and blank workspaces, and legacy ZIP import. Confirm isolation and recovery.
2. Complete reading, annotation, draft insertion, citation navigation, persistence, and export.
3. Complete remaining formats, reference management, resource notes, search, projects, history, experiments, graph, and prompt preparation.
4. Run formatting, lint, type checks, unit tests, integration tests, browser tests, and a production build. Use the repository's existing equivalents where appropriate. Review actual rendered screens and fix issues. Do not stop with the first passing path.

Include these acceptance checks in addition to the main workflow.

- Exercise the real file chooser, multi-file import, and an unsupported file. Verify selectable text and reload a PDF from stored bytes. Test duplicate phrases on a single page as well as across pages. Change surrounding text and verify ambiguous anchors remain recoverable.
- Create a blank project, attach one resource to two projects, annotate a code line and an experiment, remove one membership, and confirm the shared records survive. Edit a Markdown draft and a LaTeX draft, follow their citations, inspect downloaded sources and bibliography, and restore an earlier revision.
- Test keyboard navigation, selection, focus return, split resizing, dark and light themes, and mobile layouts near 375, 768, and 1440 px. Look for clipped actions, lost scroll or caret state, inaccessible figures, and console errors.
- Test Unicode, broken links, hostile HTML, malformed ZIPs, absent attachments, duplicate keys, canceled import, failed saves, and concurrent tabs. Confirm no provider or analytics requests occur in Public. Verify clean startup and a production build without secrets.

## 9. Leave a Maintainable VS Code Project

Maintain a concise root `AGENTS.md`, verified setup and usage in `README.md`, data migration notes, and `docs/PROGRESS.md`. Merge VS Code tasks for development, checks, tests, and build without overwriting user settings. Keep runtime requirements, sample instructions, backup steps, and real limitations current. Avoid committing user data or local exports. Preserve third-party attribution.

For each change, record the actual validation results and remaining limitations in the project log.
