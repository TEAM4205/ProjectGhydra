import type { KeyboardEvent } from 'react'
import { useLayout, VIEW_IDS } from '../store/layout.ts'
import { VIEWS } from './panels.tsx'

const KEYS: Record<string, string> = { explorer: 'Ctrl+Shift+E', github: 'Ctrl+Shift+G', build: 'Ctrl+Shift+B' }

// Iconos en vertical: elegir uno muestra su vista en la barra lateral; volver a tocar el activo la oculta
export function ActivityBar() {
  const { view, side, show } = useLayout()
  const key = (e: KeyboardEvent<HTMLElement>) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const btns = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')], i = btns.indexOf(document.activeElement as HTMLElement)
    btns[(i + d + btns.length) % btns.length].focus()
  }
  return (
    <nav className="activity" role="tablist" aria-orientation="vertical" aria-label="Vistas" onKeyDown={key}>
      {VIEW_IDS.map((v) => (
        <button key={v} role="tab" aria-selected={side && view === v} aria-controls="sidebar" className={'act' + (side && view === v ? ' on' : '')}
          title={VIEWS[v].title + (KEYS[v] ? ` (${KEYS[v]})` : '')} onClick={() => show(v)}>
          <i className={'codicon codicon-' + VIEWS[v].icon} />
        </button>
      ))}
    </nav>
  )
}
