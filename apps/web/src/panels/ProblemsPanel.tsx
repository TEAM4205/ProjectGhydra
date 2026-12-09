import { useBuild } from '../store/build.ts'
import { useEditor } from '../store/editor.ts'

const ICON = { error: 'error', warning: 'warning', note: 'info' } as const

// Diagnósticos del último build: tocar uno abre el archivo en esa línea
export function ProblemsPanel() {
  const diagnostics = useBuild((s) => s.diagnostics), goto = useEditor((s) => s.goto)
  if (!diagnostics.length) return <div className="dev-empty">Sin problemas. Compila el proyecto para revisarlo.</div>
  return (
    <ul className="pv-list problems">
      {diagnostics.map((d, i) => (
        <li key={i}>
          <button className={'pv-main sev-' + d.severity} onClick={() => goto(d.file, d.line, d.col)}>
            <span className={'codicon codicon-' + ICON[d.severity]} />
            <span className="pv-name">{d.message}</span>
            <em>{d.file}:{d.line}:{d.col}</em>
          </button>
        </li>
      ))}
    </ul>
  )
}
