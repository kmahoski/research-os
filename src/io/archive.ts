import { BlobReader, BlobWriter, ZipReader, ZipWriter } from '@zip.js/zip.js'
import { decodeWorkspace } from './migration'
import { type AttachmentMap } from '../domain/model'

export const MiB = 1024 * 1024
export const limits = {
  one: 64 * MiB,
  expanded: 256 * MiB,
  entries: 4096,
  manifest: 32 * MiB,
  text: 4 * MiB,
}
export function safePath(name: string) {
  const parts = name.replace(/\/$/, '').split('/')
  return (
    name.length < 512 &&
    !/[\p{Cc}\\:]/u.test(name) &&
    parts.every((p) => p && p !== '.' && p !== '..')
  )
}
export async function unpack(blob: Blob, kind: 'workspace' | 'book' = 'workspace') {
  if (blob.size > limits.expanded) throw new Error('Archive exceeds 256 MiB.')
  const reader = new ZipReader(new BlobReader(blob), {
    useWebWorkers: false,
    strictness: 'strict',
    checkSignature: true,
    checkOverlappingEntry: true,
  })
  const names = new Set<string>()
  const parts = new Map<string, Blob>()
  let bytes = 0
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      const path = entry.filename
      if (!safePath(path) || names.has(path) || entry.symlink)
        throw new Error('Unsafe or duplicate ZIP path.')
      if (entry.encrypted) throw new Error('Encrypted archives are unsupported.')
      names.add(path)
      if (names.size > limits.entries) throw new Error('Too many ZIP entries.')
      bytes += entry.uncompressedSize
      if (
        bytes > limits.expanded ||
        entry.uncompressedSize > (path === 'workspace.json' ? limits.manifest : limits.one)
      )
        throw new Error('Expanded size exceeds the import limit.')
      if (entry.directory) continue
      if (kind === 'workspace' && path !== 'workspace.json' && !path.startsWith('files/')) continue
      // Bound the actual decompressed stream too. A forged directory size cannot grow this buffer.
      const data = new Uint8Array(entry.uncompressedSize)
      let filled = 0
      await entry.getData(
        new WritableStream<Uint8Array>({
          write(chunk) {
            if (filled + chunk.length > data.length)
              throw new Error('Expanded entry exceeds declared size.')
            data.set(chunk, filled)
            filled += chunk.length
          },
        }),
      )
      if (filled !== data.length) throw new Error('Incomplete entry ' + path)
      parts.set(path, new Blob([data]))
    }
    return parts
  } finally {
    await reader.close()
  }
}
export async function pack(parts: Map<string, Blob>) {
  const writer = new ZipWriter(new BlobWriter('application/zip'), {
    useWebWorkers: false,
    level: 0,
  })
  for (const [path, blob] of parts) {
    if (!safePath(path)) throw new Error('Invalid filename')
    await writer.add(path, new BlobReader(blob))
  }
  return writer.close()
}
export async function previewZip(blob: Blob, name = 'Imported Workspace') {
  const parts = await unpack(blob)
  const manifest = parts.get('workspace.json')
  if (!manifest) throw new Error('Missing workspace.json')
  const files: AttachmentMap = new Map()
  for (const [path, data] of parts) {
    if (path === 'workspace.json') continue
    if (!/^files\/[^/]+$/.test(path)) throw new Error('Invalid attachment path')
    files.set(path.slice(6), data)
  }
  const raw = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(await manifest.arrayBuffer()),
  )
  return decodeWorkspace(raw, name, files)
}
