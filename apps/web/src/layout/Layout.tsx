import { useEffect } from 'react'
import { Group, Panel, Separator, useDefaultLayout, usePanelRef } from 'react-resizable-panels'
import { EditorPane } from '../editor/EditorPane.tsx'
import { build } from '../store/build.ts'
import { useLayout } from '../store/layout.ts'
import { ActivityBar } from './ActivityBar.tsx'
import { PanelGroup, VIEWS } from './panels.tsx'
import { StatusBar } from './StatusBar.tsx'

const HEADER = 30 // alto de la cabecera de un panel colapsado (el Brain deja visible su barra)

// Enlaza un panel colapsable de react-resizable-panels con un booleano del store (arrastrar el separador hasta el mínimo también lo oculta)
function useCollapse(open: boolean, setOpen: (v: boolean) => void) {
  const ref = usePanelRef()
  useEffect(() => {
    const id = requestAnimationFrame(() => { const p = ref.current; if (p && p.isCollapsed() === open) open ? p.expand() : p.collapse() })
    return () => cancelAnimationFrame(id)
  }, [open, ref])
  return { panelRef: ref, onResize: () => { const c = ref.current?.isCollapsed(); if (c !== undefined && c === open) setOpen(!c) } }
}

function Sidebar() {
  const view = useLayout((s) => s.view)
  return (
    <aside id="sidebar" className="sidebar" aria-label={VIEWS[view].title}>
      <h2 className="side-h">{VIEWS[view].title}</h2>
      <div className="side-body">{VIEWS[view].body}</div>
    </aside>
  )
}

export function Layout() {
  const { side, bottom, sim, brain, set } = useLayout()
  const shell = useDefaultLayout({ id: 'vemu-shell', panelIds: ['side', 'center', 'sim'], storage: localStorage })
  const center = useDefaultLayout({ id: 'vemu-center', panelIds: ['editor', 'bottom'], storage: localStorage })
  const simCol = useDefaultLayout({ id: 'vemu-sim', panelIds: ['brain', 'simtabs'], storage: localStorage })
  const cSide = useCollapse(side, (v) => set({ side: v })), cBottom = useCollapse(bottom, (v) => set({ bottom: v }))
  const cSim = useCollapse(sim, (v) => set({ sim: v })), cBrain = useCollapse(brain, (v) => set({ brain: v }))

  // Atajos (como VS Code; Ctrl+Ñ por el teclado español). En captura para ganarle a Monaco y al navegador.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase(), L = useLayout.getState()
      const act = e.altKey && k === 'b' ? () => L.set({ sim: !L.sim })
        : e.shiftKey && k === 'e' ? () => L.show('explorer') : e.shiftKey && k === 'g' ? () => L.show('github')
        : e.shiftKey && k === 'b' ? () => void build() : e.shiftKey && k === 'm' ? () => L.reveal('problems')
        : !e.shiftKey && !e.altKey && k === 'b' ? () => L.set({ side: !L.side }) : !e.shiftKey && !e.altKey && k === 'j' ? () => L.set({ bottom: !L.bottom })
        : k === 'ñ' ? () => L.reveal('console') : null
      if (act) { e.preventDefault(); act() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="app">
      <div className="shell">
        <ActivityBar />
        <div className="shell-main"><Group orientation="horizontal" defaultLayout={shell.defaultLayout} onLayoutChanged={shell.onLayoutChanged}>
          <Panel id="side" defaultSize={220} minSize={170} collapsible collapsedSize={0} groupResizeBehavior="preserve-pixel-size" {...cSide}><Sidebar /></Panel>
          <Separator className="sep sep-v" />
          <Panel id="center" minSize="25%">
            <Group orientation="vertical" defaultLayout={center.defaultLayout} onLayoutChanged={center.onLayoutChanged}>
              <Panel id="editor" minSize="20%"><EditorPane /></Panel>
              <Separator className="sep sep-h" />
              <Panel id="bottom" defaultSize={190} minSize={100} collapsible collapsedSize={0} groupResizeBehavior="preserve-pixel-size" {...cBottom}><PanelGroup id="bottom" /></Panel>
            </Group>
          </Panel>
          <Separator className="sep sep-v" />
          <Panel id="sim" defaultSize={500} minSize={320} collapsible collapsedSize={0} groupResizeBehavior="preserve-pixel-size" {...cSim}>
            <Group orientation="vertical" defaultLayout={simCol.defaultLayout} onLayoutChanged={simCol.onLayoutChanged}>
              <Panel id="brain" minSize={120} collapsible collapsedSize={HEADER} {...cBrain}>
                <PanelGroup id="top" extra={<button className="icon-btn" onClick={() => set({ brain: !brain })} title={brain ? 'Colapsar' : 'Expandir'} aria-label={brain ? 'Colapsar' : 'Expandir'} aria-expanded={brain}><i className={'codicon codicon-chevron-' + (brain ? 'down' : 'right')} /></button>} />
              </Panel>
              <Separator className="sep sep-h" />
              <Panel id="simtabs" minSize={120}><PanelGroup id="sim" /></Panel>
            </Group>
          </Panel>
        </Group></div>
      </div>
      <StatusBar />
    </div>
  )
}
