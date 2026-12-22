# Migration and Recovery

## Move From the Original Studio

1. In the **original browser profile and origin**, use Settings → Export Workspace ZIP. Save an untouched original outside this repository. The old IndexedDB database is `research-os-studio-v1`, store `workspace`, key `data`. Public leaves it alone. A different origin cannot read that store.
2. Open the local Public app. Choose **Settings → Import Workspace ZIP** and select a copy. Check the preview for the format, counts, and warnings. Rename the destination if helpful.
3. Choose **Restore to New Workspace**. Each restore gets a separate storage key. Repeat for the other archive if needed. There is no merge or in-place overwrite. Canceling the preview or failing validation leaves the current workspace intact.
4. Compare tabs, page and bookmarks, projects, notes, snapshots, and draft source. Download an original attachment and compare it with the original bytes. Move the reader to another page, reload, then use a citation or note to test navigation. Keep the old data until the results are satisfactory.
5. Create a new backup after migration. **Settings → Local Workspaces** switches between copies. To remove a workspace, switch away from it, select its trash button and choose **Download Backup**. Verify the ZIP was saved before checking the box and choosing **Remove Workspace**. Cancel if the download failed. Pending recovery copies or a change in the saved revision block removal.

Backups contain readable, unencrypted research material. Keep copies somewhere private and independent of the browser profile.

## Formats

A Studio v1 archive is unversioned and identified by the object in `workspace.json`. The importer translates project names to IDs, maps item `project` arrays to memberships, keeps citation keys and related IDs, and preserves one-based positions, bookmarks, manuscript blocks, open tabs, recent items, theme, draft, and revision. It resolves note targets from `r` and page from `p`. It keeps IDs, quotes, section labels, numeric colors, commentary, and version bodies and dates. The bytes of every attached item come from `files/<id>`. The importer ignores the convenience exports when creating records.

Public writes a ZIP with the following paths.

| Path                        | Contents                                                                                                                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workspace.json`            | UTF-8 JSON with `schemaVersion` equal to 2, ordered records, identifiers, memberships, citation links, note locations, snapshots, reading positions, open tabs, split state, appearance, and workspace revision |
| `files/<id>`                | Original attachment bytes, independent of edits                                                                                                                                                                 |
| `documents/<id>-<filename>` | Editable copies of resource sources                                                                                                                                                                             |
| `notes.md`                  | Human-readable note and passage export                                                                                                                                                                          |
| `references.bib`            | Bibliographic records with current keys                                                                                                                                                                         |

The actual schemas are in [model.ts](../src/domain/model.ts). [migration.ts](../src/io/migration.ts) checks identity and relationships. The destination's internal workspace ID is new. Record IDs stay stable within that workspace. Source text and exact-passage links are stored separately. Source and snapshot records can include `eol` and `breaks` to retain CRLF, CR, or mixed line endings. The editor uses LF when calculating offsets and restores the stored endings on export. Each internal citation position must be unique. A document-only ZIP has the source and matching BibTeX. A full backup carries the anchors, snapshots, and originals needed to restore the studio.

Paths must be relative and free of traversal and duplicate entries. Encrypted ZIPs, symlinks, unsupported versions, malformed records, missing files, duplicate IDs or citation keys, unknown targets and invalid page positions are rejected. The reader checks entry sizes, actual output length, and CRC for extracted entries. Limits are 4,096 entries, 256 MiB archived and expanded, 64 MiB per entry, and 32 MiB for the manifest. Bibliography macros and duplicate entries are reported separately during BibTeX import. External links require an explicit click. Only HTTP and HTTPS addresses without embedded credentials can be opened.

## Local Writes and Conflicts

Public stores a head record and separate resource, project, note, version and file records in `research-os-public` version 1. An IndexedDB transaction checks the previous head revision and commits only changed records plus new files and the new head. New binary records contain an ArrayBuffer and media type so they also work in WebKit. The reader accepts the earlier Blob representation. Binary files stay separate when writing text. **Saved Locally** appears after the transaction completes.

The browser also attempts to keep pending changes and per-item positions in local storage. On interruption, a surviving journal can be restored as a separate workspace. Open **Settings → Review Recovery Copies** in the original workspace if you closed the recovery dialog. Exact scroll, caret, control density, and text display options stay in the browser profile. Undo history lasts for the current session. All are outside the portable ZIP.

- On **Unsaved**, keep the tab open. Use **Retry or Recover**. Free space and retry, download a recovery ZIP, or save a new workspace.
- If another tab saved a newer revision, compare the two versions after choosing **Save as New Workspace**. There is no automatic conflict merge.
- After an interrupted file import, use **Choose Originals**. New entries compare file size and a SHA-256 checksum, so an unchanged file can have a different name. Older entries without a checksum can only compare the name and size. Verify the recovered attachment before relying on it.
- **Recover Without Missing Files** creates a separate copy of the available text, notes, links and matched files. Return to the original workspace to try the missing files again. **Dismiss Copy → Discard Recovery Copy** permanently removes that pending journal.
- If storage is unavailable or full, the browser may reject the recovery journal too. Keep the tab open until a successful save or download. Journals contain no binary attachments. A journal only covers changes submitted to the workspace, so unsaved form fields and in-memory prompt drafts are outside recovery.
- A citation keeps a copy of its anchor at insertion. Editing the note leaves that copy and the manuscript alone. Precise text anchors are scoped to a page or chapter. Repeated text requires unique surrounding context. For a changed or ambiguous passage, select the intended text and use **Note Actions → Reattach Selection**. Keep or replace earlier draft citations deliberately.
- If backups reach a size limit, download individual sources, notes, BibTeX, and original files. A collection of individual exports does not contain all workspace metadata.

## Synthetic Acceptance Data

| Archive                    | Resources | Notes | Projects | Tabs | Initial view                                                                        |
| -------------------------- | --------: | ----: | -------: | ---: | ----------------------------------------------------------------------------------- |
| `studio-v1.zip`            |        12 |     6 |        4 |    3 | Graph Neural Networks for Protein Classification                                    |
| `studio-v1-attachment.zip` |        13 |     7 |        4 |    4 | A Test of Local Reading, page 2, bookmark 2, and a saved Literature Review snapshot |

The second archive contains `files/reading2026`. Its bytes must match the two-page `reading-test.pdf`. Both pages have the same sentence. Tests use these files in place and create isolated temporary browser contexts.

To check for accidental fixture changes from the project root, run `shasum -a 256 docs/fixtures/*`. The original digests are below.

```text
ed616a9270211980cd95902655f91f5423dea429e64b64efce7b1588a21ccfb6  docs/fixtures/reading-test.pdf
7ec28ca17669685519214de50207072031344622f9bd894d3c6d282cb72eeb42  docs/fixtures/studio-v1-attachment.zip
840d9948d2fe0b745547fe2ea798620725dfb24e54475efb36ce06185a498c0c  docs/fixtures/studio-v1.zip
```
