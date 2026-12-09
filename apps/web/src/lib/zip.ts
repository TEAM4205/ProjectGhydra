import { strToU8, unzipSync, zipSync } from 'fflate'

// UTF-8 válido o null (los binarios no se importan: el proyecto solo guarda texto). ignoreBOM conserva el BOM para que el sha de git no cambie.
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
export function decodeText(bytes: Uint8Array): string | null {
  try { return utf8.decode(bytes) } catch { return null }
}

// Lee un .zip: quita la carpeta raíz común (los zip de GitHub la traen), y deja fuera lo que `keep` rechace y lo que no sea texto.
export function readZip(bytes: Uint8Array, keep: (path: string) => boolean) {
  const all = Object.entries(unzipSync(bytes)).filter(([n]) => !n.endsWith('/') && !n.startsWith('__MACOSX/'))
  const root = all.length && all.every(([n]) => n.includes('/') && n.split('/')[0] === all[0][0].split('/')[0]) ? all[0][0].split('/')[0] + '/' : ''
  const files: Record<string, string> = {}
  let skipped = 0
  for (const [name, data] of all) {
    const path = name.slice(root.length), text = keep(path) ? decodeText(data) : null
    if (text === null) skipped++
    else files[path] = text
  }
  return { files, skipped }
}

export function download(files: Record<string, string>, name: string) {
  const blob = new Blob([zipSync(Object.fromEntries(Object.entries(files).filter(([p]) => !p.endsWith('/.gitkeep')).map(([p, c]) => [p, strToU8(c)])))] as BlobPart[], { type: 'application/zip' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  URL.revokeObjectURL(a.href)
}
