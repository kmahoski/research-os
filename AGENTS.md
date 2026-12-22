# Research OS

- Read `Research-OS-Codex-Master-Prompt.md` before the first implementation session. Use it as the product brief. Read `docs/PROGRESS.md` on later sessions, verify current state, and resume unfinished work. Keep these instructions short as the code evolves.
- Select one edition. Respect explicit user instructions, existing edition boundaries, and the current working tree. This repository implements Public. Public is a local, multi-project browser app. Private uses a separate repository. No automatic publishing, remote changes, or cloud setup.
- Make the primary workflow reliable. Read a source, annotate it, insert a note into a draft, and return from the citation to the correct source passage. Preserve original files and link identities.
- Protect hand-authored code, including a preexisting `dist/` folder. Use synthetic fixtures for tests. Leave real library exports, profile data, and credentials outside Git. Never use real workspaces for destructive tests.
- Work in runnable increments. Verify persistence, migration, exports, and the rendered interface. Update the README, VS Code tasks, and progress log with verified commands and actual test results.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
