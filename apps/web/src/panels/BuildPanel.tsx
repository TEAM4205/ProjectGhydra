import { useState } from 'react'
import { build, sendToBrain, useBuild } from '../store/build.ts'
import { useLayout } from '../store/layout.ts'
import { SLOTS, useProgram } from '../store/programs.ts'

// Compilar el proyecto abierto y enviar el resultado a un slot del Brain
export function BuildPanel() {
  const { status, progress, diagnostics, ms, wasm, project } = useBuild()
  const slots = useProgram((s) => s.slots)
  const reveal = useLayout((s) => s.reveal)
  const [slot, setSlot] = useState(0), [sent, setSent] = useState('')
  const errors = diagnostics.filter((d) => d.severity === 'error').length, warns = diagnostics.filter((d) => d.severity === 'warning').length
  return (
    <div className="pv">
      <button className="dev-type" disabled={status === 'building'} onClick={() => { setSent(''); void build() }}>
        <span className={'codicon codicon-' + (status === 'building' ? 'sync codicon-modifier-spin' : 'tools')} /> Compilar <kbd>Ctrl+Shift+B</kbd>
      </button>
      <div className="dev-note" role="status" aria-live="polite">
        {status === 'idle' && 'Aún no se ha compilado.'}
        {status === 'building' && progress}
        {status === 'ok' && `Compilado "${project}": ${((wasm?.length ?? 0) / 1024).toFixed(0)} KB en ${(ms / 1000).toFixed(1)} s.`}
        {status === 'error' && `Falló: ${errors} errores, ${warns} avisos.`}
      </div>
      {diagnostics.length > 0 && <button className="dev-type" onClick={() => reveal('problems')}><span className="codicon codicon-warning" /> Ver problemas ({diagnostics.length})</button>}

      <div className="pv-h">Enviar al Brain</div>
      <select className="pv-in" value={slot} aria-label="Slot del Brain" onChange={(e) => setSlot(+e.target.value)}>
        {Array.from({ length: SLOTS }, (_, i) => <option key={i} value={i}>Slot {i + 1}{slots[i] ? ` — ${slots[i]!.name} (se reemplaza)` : ' — vacío'}</option>)}
      </select>
      <button className="dev-type" disabled={!wasm} onClick={() => { void sendToBrain(slot).then(() => setSent(`Enviado al slot ${slot + 1}.`)) }}><span className="codicon codicon-cloud-upload" /> Enviar al slot {slot + 1}</button>
      {sent && <div className="dev-note" role="status">{sent} Aparece en User Programs y en la pantalla de programas del Brain.</div>}
      {!wasm && <div className="dev-note">Compila primero: el botón se activa cuando hay un resultado.</div>}
      <div className="dev-note">Ejecutar el programa llegará con el motor (v0.3). El handler de PROS tampoco existe aún: de momento solo compilan programas con <code>int main</code> que no incluyan <code>api.h</code>.</div>
    </div>
  )
}
