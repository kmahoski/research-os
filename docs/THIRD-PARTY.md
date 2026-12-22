# Third-Party Notices

The Public app uses Next.js and React, CodeMirror 6 and Lezer, PDF.js, KaTeX, react-markdown and the remark and rehype plugins, parse5, Papa Parse, zip.js, Immer, idb, and Zod. Package versions and dependency resolutions are in `pnpm-lock.yaml`.

- Inter, Source Serif 4, and JetBrains Mono are served from the Fontsource variable font packages under the SIL Open Font License.
- The navigation icons and the Stack app icon come from Phosphor Icons under the MIT license. The SVG favicon is a static render of the installed Stack icon.
- PDF.js is distributed under Apache 2.0. The worker, CMaps, ICC profiles, WebAssembly modules and standard font files are copied with their bundled notices. The selectable text layer styles in `src/app/reader.css` adapt PDF.js positioning rules.
- The sample records in `src/domain/example.json` are the fictional teaching material from the supplied v1 fixture. The diagram and graph calculation use local code.

`pnpm assets` prepares the local files and writes installed package notices to `public/notices.txt`. Settings → Third-Party Licenses opens that file. Build and development both perform this step. These generated copies are ignored by Git.
