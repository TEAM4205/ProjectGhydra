import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { FileTree } from '../editor/FileTree.tsx'
import { EmptyDrop, RegionView, useVisibleGroups } from './Region.tsx'
import { Toolbar } from './Toolbar.tsx'

export function Layout() {
  const hasDock = useVisibleGroups('dock').length > 0, hasBottom = useVisibleGroups('bottom').length > 0
  // Tamaños de los paneles guardados en el navegador (según qué regiones existan)
  const outer = useDefaultLayout({ id: 'vemu-main', panelIds: hasBottom ? ['top', 'bottom'] : ['top'], storage: localStorage })
  const inner = useDefaultLayout({ id: 'vemu-top', panelIds: hasDock ? ['tree', 'editor', 'dock'] : ['tree', 'editor'], storage: localStorage })
  return (
    <div className="app">
      <Toolbar />
      <Group orientation="vertical" className="main" defaultLayout={outer.defaultLayout} onLayoutChanged={outer.onLayoutChanged}>
        <Panel id="top" minSize="30%">
          <Group orientation="horizontal" defaultLayout={inner.defaultLayout} onLayoutChanged={inner.onLayoutChanged}>
            <Panel id="tree" defaultSize={220} minSize={140} groupResizeBehavior="preserve-pixel-size">
              <FileTree />
            </Panel>
            <Separator className="sep sep-v" />
            <Panel id="editor" minSize="20%">
              <RegionView region="editor" />
            </Panel>
            {hasDock && (
              <>
                <Separator className="sep sep-v" />
                <Panel id="dock" defaultSize={520} minSize={300} groupResizeBehavior="preserve-pixel-size">
                  <RegionView region="dock" />
                </Panel>
              </>
            )}
          </Group>
        </Panel>
        {hasBottom && (
          <>
            <Separator className="sep sep-h" />
            <Panel id="bottom" defaultSize={300} minSize={80} groupResizeBehavior="preserve-pixel-size">
              <RegionView region="bottom" />
            </Panel>
          </>
        )}
      </Group>
      {!hasDock && <EmptyDrop region="dock" />}
      {!hasBottom && <EmptyDrop region="bottom" />}
    </div>
  )
}
