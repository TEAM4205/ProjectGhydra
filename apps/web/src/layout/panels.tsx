import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Brain } from '../brain/Brain.tsx'
import { Console } from '../console/Console.tsx'
import { FileTree } from '../editor/FileTree.tsx'
import { BuildPanel } from '../panels/BuildPanel.tsx'
import { CompSwitchPanel } from '../panels/CompSwitchPanel.tsx'
import { ConfigPanel } from '../panels/ConfigPanel.tsx'
import { DevicePanel } from '../panels/DevicePanel.tsx'
import { GitHubPanel } from '../panels/GitHubPanel.tsx'
import { ProblemsPanel } from '../panels/ProblemsPanel.tsx'
import { ProjectsPanel } from '../panels/ProjectsPanel.tsx'
import { UserProgramsPanel } from '../panels/UserProgramsPanel.tsx'
import { useBrain } from '../store/brain.ts'
import { useBuild } from '../store/build.ts'
import { useLayout, type GroupId, type PanelId, type View } from '../store/layout.ts'

// Registro de paneles: título, icono (codicon) y contenido. Un panel nuevo = una entrada aquí.
type Entry = { title: string; icon: string; body: ReactNode }
export const VIEWS: Record<View, Entry> = {
  explorer: { title: 'Explorador', icon: 'files', body: <FileTree /> },
  projects: { title: 'Proyectos', icon: 'project', body: <ProjectsPanel /> },
  github: { title: 'GitHub', icon: 'github', body: <GitHubPanel /> },
  build: { title: 'Compilación', icon: 'tools', body: <BuildPanel /> },
}
export const PANELS: Record<PanelId, Entry> = {
  brain: { title: 'Brain', icon: 'circuit-board', body: <Brain /> },
  device: { title: 'Dispositivo', icon: 'plug', body: <DevicePanel /> },
  config: { title: 'Configuración', icon: 'settings-gear', body: <ConfigPanel /> },
  comp: { title: 'Competition Switch', icon: 'chip', body: <CompSwitchPanel /> },
  problems: { title: 'Problemas', icon: 'warning', body: <ProblemsPanel /> },
  console: { title: 'Consola', icon: 'terminal', body: <Console /> },
  programs: { title: 'User Programs', icon: 'layers', body: <UserProgramsPanel /> },
}

// Pestaña que se está arrastrando (de dónde viene); el estado visual de cada grupo es local
let drag: { id: PanelId; from: GroupId } | null = null

// Grupo de pestañas: ←/→ para moverse; se pueden arrastrar a otro grupo o reordenar. Solo el panel activo se ve,
// los demás siguen montados para no perder su estado (al cambiar de grupo sí se vuelve a montar).
export function PanelGroup({ id, extra }: { id: GroupId; extra?: ReactNode }) {
  const { groups, active, setActive, moveTab } = useLayout()
  const comp = useBrain((s) => s.comp), problems = useBuild((s) => s.diagnostics.length)
  const [over, setOver] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const items = groups[id].filter((p) => p !== 'comp' || comp)
  const act = items.includes(active[id]) ? active[id] : items[0]
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = items[(items.indexOf(act) + d + items.length) % items.length]
    setActive(id, next)
    list.current?.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
  }
  const allowed = () => !!drag && (drag.from === id || groups[drag.from].length > 1) // un grupo no se queda vacío
  return (
    <div className={'dock' + (over ? ' over' : '')}
      onDragOver={(e) => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = allowed() ? 'move' : 'none'; setOver(allowed()) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
      onDrop={(e) => {
        e.preventDefault(); setOver(false)
        if (drag && allowed()) moveTab(drag.id, id, (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab as PanelId | undefined)
        drag = null
      }}>
      <div className="dock-head">
        <div className="tg-tabs" role="tablist" aria-label="Pestañas" ref={list} onKeyDown={key}>
          {items.map((t) => (
            <button key={t} role="tab" data-tab={t} aria-selected={t === act} tabIndex={t === act ? 0 : -1} className={'tg-tab' + (t === act ? ' on' : '')} title="Arrastra para mover la pestaña"
              draggable onClick={() => setActive(id, t)}
              onDragStart={(e) => { drag = { id: t, from: id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t) }}
              onDragEnd={() => { drag = null; setOver(false) }}>
              <span className={'codicon codicon-' + PANELS[t].icon} />{PANELS[t].title}{t === 'problems' && problems > 0 && <span className="badge">{problems}</span>}
            </button>
          ))}
        </div>
        {extra}
      </div>
      <div className="dock-body">
        {items.map((t) => <div key={t} role="tabpanel" className="tg-pane" style={{ display: t === act ? undefined : 'none' }}>{PANELS[t].body}</div>)}
      </div>
    </div>
  )
}
