import { useEffect, useRef } from 'react'
import { build, useBuild } from '../store/build.ts'
import { useEditor } from '../store/editor.ts'
import { activeFiles, useProject } from '../store/project.ts'
import { monaco } from './monaco.ts'

function save() {
  const { active, drafts, clearDraft } = useEditor.getState()
  if (active !== null && drafts[active] !== undefined) {
    useProject.getState().writeFile(active, drafts[active])
    clearDraft(active)
  }
}

// .h cuenta como C++ (Monaco lo registra como C)
const languageOf = (path: string) => (path.endsWith('.c') ? 'c' : 'cpp')

export function EditorPane() {
  const { tabs, active, drafts, open, close, reveal } = useEditor()
  const { diagnostics, status } = useBuild()
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<monaco.editor.IStandaloneCodeEditor>(null)
  const models = useRef(new Map<string, monaco.editor.ITextModel>())

  useEffect(() => {
    const ed = monaco.editor.create(host.current!, { theme: 'vs-dark', automaticLayout: true })
    editor.current = ed
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        save()
      }
    }
    window.addEventListener('keydown', onKey)
    const modelsMap = models.current
    return () => {
      window.removeEventListener('keydown', onKey)
      modelsMap.forEach((m) => m.dispose())
      modelsMap.clear()
      ed.dispose()
    }
  }, [])

  // Un modelo por archivo abierto: conserva el undo de cada pestaña.
  useEffect(() => {
    const cache = models.current
    for (const [path, m] of cache) {
      if (!tabs.includes(path)) {
        m.dispose()
        cache.delete(path)
      }
    }
    let model = active === null ? null : (cache.get(active) ?? null)
    if (active !== null && !model) {
      const text = useEditor.getState().drafts[active] ?? activeFiles()[active] ?? ''
      model = monaco.editor.createModel(text, languageOf(active), monaco.Uri.file('/' + active))
      model.onDidChangeContent(() => {
        const { setDraft, clearDraft } = useEditor.getState()
        const v = model!.getValue()
        if (v === activeFiles()[active]) clearDraft(active)
        else setDraft(active, v)
      })
      cache.set(active, model)
    }
    editor.current?.setModel(model)
  }, [tabs, active])

  // Errores y avisos del último build como marcadores de Monaco en cada archivo abierto
  useEffect(() => {
    for (const [path, m] of models.current)
      monaco.editor.setModelMarkers(m, 'vemu', diagnostics.filter((d) => d.file === path).map((d) => ({
        severity: d.severity === 'error' ? monaco.MarkerSeverity.Error : d.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info,
        message: d.message, startLineNumber: d.line, startColumn: d.col, endLineNumber: d.line, endColumn: d.col + 1,
      })))
  }, [diagnostics, tabs, active])

  // Ir a una línea (desde Problemas): el modelo ya está puesto porque el efecto de arriba corre antes
  useEffect(() => {
    if (!reveal || reveal.path !== active) return
    editor.current?.revealLineInCenter(reveal.line)
    editor.current?.setPosition({ lineNumber: reveal.line, column: reveal.col })
    editor.current?.focus()
    useEditor.setState({ reveal: null })
  }, [reveal, active])

  const closeTab = (path: string) => {
    if (drafts[path] !== undefined && !confirm(`${path} tiene cambios sin guardar. ¿Descartarlos?`)) return
    close(path)
  }

  return (
    <div className="editor">
      <div className="tabs">
        {tabs.map((t) => (
          <div key={t} className={`tab${t === active ? ' active' : ''}`} onClick={() => open(t)}>
            {t.split('/').at(-1)}
            <button
              className="tab-close"
              title={drafts[t] !== undefined ? 'Cerrar (cambios sin guardar)' : 'Cerrar'}
              aria-label="Cerrar"
              onClick={(e) => {
                e.stopPropagation()
                closeTab(t)
              }}
            >
              <i className={`codicon codicon-${drafts[t] !== undefined ? 'circle-filled' : 'close'}`} />
            </button>
          </div>
        ))}
        <span className="spacer" />
        <button className="icon-btn" title="Compilar (Ctrl+Shift+B)" aria-label="Compilar" disabled={status === 'building'} onClick={() => void build()}><i className={'codicon codicon-' + (status === 'building' ? 'sync codicon-modifier-spin' : 'tools')} /></button>
        {/* Run y Stop llegan con el motor (v0.3) */}
        <button className="icon-btn" title="Ejecutar (v0.3)" aria-label="Ejecutar" disabled><i className="codicon codicon-play" /></button>
        <button className="icon-btn" title="Detener (v0.3)" aria-label="Detener" disabled><i className="codicon codicon-debug-stop" /></button>
      </div>
      <div className="monaco-host" ref={host} style={{ display: active === null ? 'none' : undefined }} />
      {active === null && <div className="empty">Abre un archivo del árbol</div>}
    </div>
  )
}
