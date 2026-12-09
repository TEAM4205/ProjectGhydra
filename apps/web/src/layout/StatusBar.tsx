import { useBuild } from '../store/build.ts'
import { useLayout } from '../store/layout.ts'
import { PROJECT_TYPES, activeProject, useProject } from '../store/project.ts'

// Cada dato es un botón que abre su vista
export function StatusBar() {
  const p = useProject((s) => activeProject(s)), { status, diagnostics } = useBuild()
  const { show, reveal, side, bottom, sim, set } = useLayout()
  const errors = diagnostics.filter((d) => d.severity === 'error').length, warns = diagnostics.filter((d) => d.severity === 'warning').length
  const text = { idle: 'Sin compilar', building: 'Compilando…', ok: 'Compilado', error: 'Compilación fallida' }[status]
  return (
    <footer className="status">
      <button onClick={() => show('projects')} title="Proyectos"><i className="codicon codicon-folder-opened" /> {p.name} · {PROJECT_TYPES[p.type].label}</button>
      <button onClick={() => show('github')} title="GitHub"><i className="codicon codicon-git-branch" /> {p.github ? `${p.github.owner}/${p.github.repo}@${p.github.branch}` : 'Sin vincular'}</button>
      <button onClick={() => show('build')} title="Compilación"><i className={'codicon codicon-' + (status === 'building' ? 'sync codicon-modifier-spin' : status === 'ok' ? 'check' : status === 'error' ? 'error' : 'tools')} /> <span aria-live="polite">{text}</span></button>
      <button onClick={() => reveal('problems')} title="Problemas"><i className="codicon codicon-error" /> {errors} <i className="codicon codicon-warning" /> {warns}</button>
      <span className="spacer" />
      <button className={side ? 'on' : ''} aria-pressed={side} onClick={() => set({ side: !side })} title="Barra lateral (Ctrl+B)"><i className="codicon codicon-layout-sidebar-left" /></button>
      <button className={bottom ? 'on' : ''} aria-pressed={bottom} onClick={() => set({ bottom: !bottom })} title="Panel inferior (Ctrl+J)"><i className="codicon codicon-layout-panel" /></button>
      <button className={sim ? 'on' : ''} aria-pressed={sim} onClick={() => set({ sim: !sim })} title="Simulación (Ctrl+Alt+B)"><i className="codicon codicon-layout-sidebar-right" /></button>
    </footer>
  )
}
