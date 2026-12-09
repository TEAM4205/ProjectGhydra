// Compilador de VEMU: C/C++ → wasm32-wasip1 (Clang + LLD de @yowasp/clang) en un Worker, y un runner mínimo del .wasm.
// La app solo habla con los workers por mensajes (PLAN §3): nada de aquí depende de la UI.
export type Diag = { file: string; line: number; col: number; severity: 'error' | 'warning' | 'note'; message: string }
export type Progress =
  | { phase: 'toolchain'; done: number; total: number } // descarga del compilador (solo la primera vez: luego sale de la Cache API)
  | { phase: 'compile'; file: string; i: number; n: number; cached: boolean }
  | { phase: 'link' }
export type CompileResult = { ok: boolean; wasm?: Uint8Array; diagnostics: Diag[]; log: string; ms: number }
export type CompileOptions = { flags?: string[]; onProgress?: (p: Progress) => void }

type Req = { id: number; files: Record<string, string>; flags: string[] }
type Msg = { id: number } & ({ progress: Progress } | { result: CompileResult })

let worker: Worker | undefined
let seq = 0
const pending = new Map<number, { resolve: (r: CompileResult) => void; onProgress?: (p: Progress) => void }>()

// files: ruta → contenido ("src/main.cpp", "include/main.h"). Compila cada .c/.cpp por separado (con caché) y enlaza.
export function compile(files: Record<string, string>, opts: CompileOptions = {}): Promise<CompileResult> {
  if (!worker) {
    worker = new Worker(new URL('./compile.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<Msg>) => {
      const p = pending.get(e.data.id)
      if (!p) return
      if ('progress' in e.data) p.onProgress?.(e.data.progress)
      else { pending.delete(e.data.id); p.resolve(e.data.result) }
    }
  }
  const id = ++seq
  return new Promise((resolve) => {
    pending.set(id, { resolve, onProgress: opts.onProgress })
    worker!.postMessage({ id, files, flags: opts.flags ?? [] } satisfies Req)
  })
}

export type RunHandlers = { stdout: (text: string) => void; stderr: (text: string) => void; exit: (code: number, error?: string) => void }
// Ejecuta un .wasm en su propio worker; `stop()` lo mata (no hay preempción: un bucle sin fin solo se corta así).
export function run(wasm: Uint8Array, h: RunHandlers) {
  const w = new Worker(new URL('./run.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<{ out: 1 | 2; text: string } | { exit: number; error?: string }>) => {
    if ('out' in e.data) (e.data.out === 1 ? h.stdout : h.stderr)(e.data.text)
    else { w.terminate(); h.exit(e.data.exit, e.data.error) }
  }
  w.postMessage(wasm)
  return { stop: () => { w.terminate(); h.exit(-1, 'detenido') } }
}
