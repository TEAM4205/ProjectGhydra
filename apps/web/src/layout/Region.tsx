import { Fragment, useState, type ReactNode } from 'react'
import { Group as PGroup, Panel, Separator, useDefaultLayout, usePanelRef } from 'react-resizable-panels'
import { Brain } from '../brain/Brain.tsx'
import { Console } from '../console/Console.tsx'
import { EditorPane } from '../editor/EditorPane.tsx'
import { CompSwitchPanel } from '../panels/CompSwitchPanel.tsx'
import { ConfigPanel } from '../panels/ConfigPanel.tsx'
import { DevicePanel } from '../panels/DevicePanel.tsx'
import { UserProgramsPanel } from '../panels/UserProgramsPanel.tsx'
import { useBrain } from '../store/brain.ts'
import { useDock, type Group, type Region, type TabId, type Zone } from '../store/dock.ts'

const HEADER = 30 // alto de la barra de pestañas = tamaño de un grupo del dock colapsado
export const TABS: Record<TabId, { title: string; icon: string; body: ReactNode }> = {
  code: { title: 'Código', icon: 'code', body: <EditorPane /> },
  brain: { title: 'Brain', icon: 'circuit-board', body: <Brain /> },
  device: { title: 'Dispositivo', icon: 'plug', body: <DevicePanel /> },
  config: { title: 'Configuración', icon: 'settings-gear', body: <ConfigPanel /> },
  comp: { title: 'Competition Switch', icon: 'chip', body: <CompSwitchPanel /> },
  console: { title: 'Consola', icon: 'terminal', body: <Console /> },
  programs: { title: 'User Programs', icon: 'files', body: <UserProgramsPanel /> },
}

// Zona de un grupo sobre la que cae el puntero: el centro (pestaña) o, hacia el borde, un grupo nuevo a ese lado.
// Dock: se divide arriba/abajo; el resto de regiones, izquierda/derecha.
function zoneAt(e: React.DragEvent, region: Region): Zone {
  const r = e.currentTarget.getBoundingClientRect()
  const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height
  if (region === 'dock') return fy < 0.25 ? 'top' : fy > 0.75 ? 'bottom' : 'center'
  return fx < 0.25 ? 'left' : fx > 0.75 ? 'right' : 'center'
}
const zoneStyle = (z: Zone) => ({
  center: { inset: 0 }, left: { top: 0, bottom: 0, left: 0, width: '50%' }, right: { top: 0, bottom: 0, right: 0, width: '50%' },
  top: { left: 0, right: 0, top: 0, height: '50%' }, bottom: { left: 0, right: 0, bottom: 0, height: '50%' },
})[z]

function TabGroup({ group, region, collapse }: { group: Group; region: Region; collapse?: { collapsed: boolean; toggle: () => void } }) {
  const { activate, drop, dragging, setDragging } = useDock()
  const comp = useBrain((s) => s.comp)
  const tabs = group.tabs.filter((t) => t !== 'comp' || comp)
  const active = tabs.includes(group.active) ? group.active : tabs[0]
  const [over, setOver] = useState<Zone | null>(null)
  const bare = tabs.length === 1 && tabs[0] === 'code' // el editor solo ya tiene su propia barra de archivos

  const end = () => { setOver(null); setDragging(null) }
  return (
    <div className="dock" onDragOver={(e) => { if (dragging && !(dragging === 'code')) { e.preventDefault(); setOver(zoneAt(e, region)) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
      onDrop={(e) => {
        e.preventDefault()
        if (!dragging) return
        const z = over ?? 'center', before = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab as TabId | undefined
        drop(dragging, group.id, before ? 'center' : z, before)
        end()
      }}>
      {!bare && (
        <div className="dock-head" onDoubleClick={collapse?.toggle}>
          <div className="tg-tabs" role="tablist">
            {tabs.map((t) => (
              <div key={t} role="tab" aria-selected={t === active} data-tab={t} className={'tg-tab' + (t === active ? ' on' : '')}
                draggable={t !== 'code'} title={t === 'code' ? undefined : 'Arrastra para agrupar o dividir'}
                onClick={() => activate(group.id, t)}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t); setDragging(t) }}
                onDragEnd={end}>
                <span className={'codicon codicon-' + TABS[t].icon} />{TABS[t].title}
              </div>
            ))}
          </div>
          {collapse && (
            <button className="icon-btn" onClick={collapse.toggle} title={collapse.collapsed ? 'Expandir' : 'Colapsar'} aria-label={collapse.collapsed ? 'Expandir' : 'Colapsar'} aria-expanded={!collapse.collapsed}>
              <i className={'codicon codicon-chevron-' + (collapse.collapsed ? 'right' : 'down')} />
            </button>
          )}
        </div>
      )}
      <div className="dock-body">
        {tabs.map((t) => <div key={t} className="tg-pane" style={{ display: t === active ? undefined : 'none' }}>{TABS[t].body}</div>)}
      </div>
      {over && dragging && <div className="tg-zone" style={zoneStyle(over)} />}
    </div>
  )
}

// Un panel del dock con colapso; el colapso lo gestiona react-resizable-panels
function DockPanel({ group }: { group: Group }) {
  const ref = usePanelRef()
  const [collapsed, setCollapsed] = useState(false)
  const toggle = () => (ref.current?.isCollapsed() ? ref.current.expand() : ref.current?.collapse())
  return (
    <Panel id={group.id} panelRef={ref} minSize={120} collapsible collapsedSize={HEADER} onResize={() => setCollapsed(!!ref.current?.isCollapsed())}>
      <TabGroup group={group} region="dock" collapse={{ collapsed, toggle }} />
    </Panel>
  )
}

function Split({ region, groups }: { region: Region; groups: Group[] }) {
  const ids = groups.map((x) => x.id)
  const layout = useDefaultLayout({ id: `vemu-${region}`, panelIds: ids, storage: localStorage })
  const vertical = region === 'dock'
  return (
    <PGroup orientation={vertical ? 'vertical' : 'horizontal'} defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged}>
      {groups.map((x, i) => (
        <Fragment key={x.id}>
          {i > 0 && <Separator className={'sep ' + (vertical ? 'sep-h' : 'sep-v')} />}
          {vertical ? <DockPanel group={x} /> : <Panel id={x.id} minSize="15%"><TabGroup group={x} region={region} /></Panel>}
        </Fragment>
      ))}
    </PGroup>
  )
}

// Grupos de una región con al menos una pestaña visible (la de Competition Switch solo existe con él activado)
export function useVisibleGroups(region: Region) {
  const groups = useDock((s) => s.regions[region])
  const comp = useBrain((s) => s.comp)
  return groups.filter((x) => x.tabs.some((t) => t !== 'comp' || comp))
}

export function RegionView({ region }: { region: Region }) {
  const groups = useVisibleGroups(region)
  if (!groups.length) return null
  return groups.length === 1 ? <TabGroup group={groups[0]} region={region} /> : <Split region={region} groups={groups} />
}

// Con una región vacía (sus pestañas se han movido a otra), mientras se arrastra aparece una franja donde soltar para recrearla
export function EmptyDrop({ region }: { region: Region }) {
  const { dragging, dropRegion, setDragging } = useDock()
  const [on, setOn] = useState(false)
  if (!dragging) return null
  return (
    <div className={'tg-empty ' + region + (on ? ' on' : '')} onDragOver={(e) => { e.preventDefault(); setOn(true) }} onDragLeave={() => setOn(false)}
      onDrop={(e) => { e.preventDefault(); dropRegion(dragging, region); setOn(false); setDragging(null) }}>
      {region === 'dock' ? 'Panel lateral' : 'Panel inferior'}
    </div>
  )
}
