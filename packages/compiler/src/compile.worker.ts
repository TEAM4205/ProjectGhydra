import { commands } from '@yowasp/clang'
import type { CompileResult, Diag, Progress } from './index.ts'

type Tree = { [name: string]: Tree | string | Uint8Array }
const ctx = self as unknown as { postMessage: (m: unknown) => void; onmessage: ((e: MessageEvent) => void) | null }
const TOOLCHAIN = 'vemu-toolchain-v1', OBJECTS = 'vemu-objects-v1'
const BASE = ['--target=wasm32-wasip1', '-O1', '-fno-exceptions']

// Los ~100 MB del compilador (wasm + sysroot) se piden con fetch: se guardan en la Cache API para no bajarlos otra vez
declare const __YOWASP_VERSION__: string
const BIG = /^(llvm\.core|llvm-resources)(-[^.]*)?\.(wasm|tar)$/ // los dos archivos grandes no van en el build (limite de Cloudflare): salen de jsDelivr
const rawFetch = self.fetch.bind(self)
self.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  let url = new URL(input instanceof Request ? input.url : String(input), self.location.href).href
  const path = new URL(url).pathname
  if (!/\.(wasm|tar)$/.test(path)) return rawFetch(input, init)
  const big = BIG.exec(path.split('/').pop()!)
  if (big && import.meta.env.PROD) { url = `https://cdn.jsdelivr.net/npm/@yowasp/clang@${__YOWASP_VERSION__}/gen/${big[1]}.${big[3]}`; input = url }
  const c = await caches.open(TOOLCHAIN)
  const hit = await c.match(url)
  if (hit) return hit
  const res = await rawFetch(input, init)
  if (res.ok) await c.put(url, res.clone())
  return res
}

// "src/a.cpp" → { src: { 'a.cpp': ... } }
function toTree(files: Record<string, string | Uint8Array>): Tree {
  const root: Tree = {}
  for (const [path, content] of Object.entries(files)) {
    const parts = path.split('/')
    let t = root
    for (const p of parts.slice(0, -1)) t = (t[p] ??= {}) as Tree
    t[parts[parts.length - 1]] = content
  }
  return root
}

const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')

// "src/main.cpp:3:5: error: mensaje" (lo que imprime clang)
function parse(text: string): Diag[] {
  return [...text.matchAll(/^(.+?):(\d+):(\d+): (?:fatal )?(error|warning|note): (.*)$/gm)].map((m) => ({ file: m[1], line: +m[2], col: +m[3], severity: m[4] as Diag['severity'], message: m[5] }))
}

async function build(files: Record<string, string>, extra: string[], progress: (p: Progress) => void): Promise<CompileResult> {
  const t0 = performance.now()
  let log = ''
  const dec = new TextDecoder()
  const opts = { stderr: (b: Uint8Array | null) => { if (b) log += dec.decode(b) }, fetchProgress: (e: { doneLength: number; totalLength: number }) => progress({ phase: 'toolchain', done: e.doneLength, total: e.totalLength }) }
  const fail = (): CompileResult => ({ ok: false, diagnostics: parse(log), log, ms: performance.now() - t0 })
  const tree = toTree(files)
  const sources = Object.keys(files).filter((f) => /\.(c|cc|cpp|cxx)$/.test(f))
  if (!sources.length) return { ok: false, diagnostics: [], log: 'No hay ningún archivo .c o .cpp para compilar', ms: 0 }

  // Un .o depende de su fuente, de los flags y de las cabeceras del proyecto (las del sistema no cambian)
  const headers = Object.keys(files).filter((f) => /\.(h|hh|hpp|hxx)$/.test(f)).sort().map((f) => f + '\0' + files[f]).join('\0')
  const cache = await caches.open(OBJECTS)
  const objs: Record<string, Uint8Array> = {}
  for (const [i, src] of sources.entries()) {
    const cxx = !src.endsWith('.c')
    const flags = [...BASE, ...(cxx ? ['-std=gnu++23'] : []), '-Iinclude', ...extra]
    const key = 'https://vemu.invalid/o/' + (await hex([flags.join(' '), src, files[src], headers].join('\0')))
    const hit = await cache.match(key)
    progress({ phase: 'compile', file: src, i: i + 1, n: sources.length, cached: !!hit })
    if (hit) { objs[`o${i}.o`] = new Uint8Array(await hit.arrayBuffer()); continue }
    try {
      const out = (await commands[cxx ? 'clang++' : 'clang']([...flags, '-c', src, '-o', 'out.o'], tree, opts)) as Tree
      objs[`o${i}.o`] = out['out.o'] as Uint8Array
    } catch { return fail() }
    await cache.put(key, new Response(objs[`o${i}.o`] as BodyInit))
  }

  progress({ phase: 'link' })
  try {
    const out = (await commands['clang++']([...BASE, ...Object.keys(objs), '-o', 'out.wasm'], objs, opts)) as Tree
    return { ok: true, wasm: out['out.wasm'] as Uint8Array, diagnostics: parse(log), log, ms: performance.now() - t0 }
  } catch { return fail() }
}

ctx.onmessage = async (e: MessageEvent<{ id: number; files: Record<string, string>; flags: string[] }>) => {
  const { id, files, flags } = e.data
  const result = await build(files, flags, (progress) => ctx.postMessage({ id, progress })).catch((err): CompileResult => ({ ok: false, diagnostics: [], log: String(err?.stack ?? err), ms: 0 }))
  ctx.postMessage({ id, result })
}
