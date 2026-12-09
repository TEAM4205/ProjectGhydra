import { set as idbSet } from 'idb-keyval'
import { create } from 'zustand'
import { compile, type Diag } from '@vemu/compiler'
import { log } from './console.ts'
import { useEditor } from './editor.ts'
import { activeFiles, activeProject, useProject } from './project.ts'
import { useProgram } from './programs.ts'

type S = {
  status: 'idle' | 'building' | 'ok' | 'error'
  progress: string
  diagnostics: Diag[]
  ms: number
  wasm: Uint8Array | null
  project: string // nombre del proyecto del que sale `wasm`
}
export const useBuild = create<S>()(() => ({ status: 'idle', progress: '', diagnostics: [], ms: 0, wasm: null, project: '' }))

const mb = (n: number) => (n / 1048576).toFixed(0)

// Compila el proyecto abierto (con lo que hay en el editor, guardado o no)
export async function build() {
  if (useBuild.getState().status === 'building') return
  const p = activeProject(useProject.getState())
  const files = { ...activeFiles(), ...useEditor.getState().drafts }
  useBuild.setState({ status: 'building', progress: 'Preparando…', diagnostics: [], wasm: null })
  log('system', `── Compilando ${p.name} ──`)
  const r = await compile(files, {
    onProgress: (e) => useBuild.setState({ progress: e.phase === 'toolchain' ? `Descargando el compilador: ${mb(e.done)} / ${mb(e.total)} MB (solo la primera vez)` : e.phase === 'compile' ? `Compilando ${e.file} (${e.i}/${e.n})${e.cached ? ' · de la caché' : ''}` : 'Enlazando…' }),
  })
  r.diagnostics.forEach((d) => log(d.severity === 'error' ? 'stderr' : 'system', `${d.file}:${d.line}:${d.col}: ${d.severity}: ${d.message}`))
  if (!r.ok || !r.wasm) {
    if (!r.diagnostics.length) log('stderr', r.log)
    if (r.diagnostics.some((d) => /'api\.h' file not found/.test(d.message))) log('system', 'Aviso: el handler de PROS (v0.3) aún no aporta api.h; por ahora solo compilan programas con `int main` que no incluyan PROS.')
    log('stderr', `Compilación fallida (${(r.ms / 1000).toFixed(1)} s)`)
    useBuild.setState({ status: 'error', progress: '', diagnostics: r.diagnostics, ms: r.ms })
    return
  }
  log('system', `Compilado: ${(r.wasm.length / 1024).toFixed(0)} KB en ${(r.ms / 1000).toFixed(1)} s`)
  useBuild.setState({ status: 'ok', progress: '', diagnostics: r.diagnostics, ms: r.ms, wasm: r.wasm, project: p.name })
}

// Instala lo compilado en un slot del Brain (el motor de v0.3 lo leerá de IndexedDB al ejecutarlo)
export async function sendToBrain(slot: number) {
  const { wasm, project } = useBuild.getState()
  if (!wasm) return
  await idbSet(`vemu-slot-${slot}`, wasm)
  useProgram.getState().load(slot, { icon: '921', name: project, desc: '', type: 'PROS' })
  log('system', `Enviado al slot ${slot + 1} del Brain`)
}
