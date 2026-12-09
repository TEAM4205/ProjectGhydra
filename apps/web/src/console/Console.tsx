import { useLayoutEffect, useRef } from 'react'
import { clearConsole, useConsole } from '../store/console.ts'

export function Console() {
  const lines = useConsole((s) => s.lines)
  const body = useRef<HTMLDivElement>(null)
  const stick = useRef(true) // false si el usuario subió con el scroll

  // Autoscroll solo si ya estaba al final, para poder leer líneas antiguas.
  useLayoutEffect(() => {
    const el = body.current!
    if (stick.current) el.scrollTop = el.scrollHeight
  }, [lines])

  return (
    <section className="console">
      <div className="console-head">
        <button className="icon-btn" title="Limpiar consola" aria-label="Limpiar consola" onClick={clearConsole}>
          <i className="codicon codicon-clear-all" />
        </button>
      </div>
      <div
        className="console-body"
        ref={body}
        onScroll={(e) => {
          const el = e.currentTarget
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8
        }}
      >
        {lines.map((l, i) => (
          <div key={i} className={l.type}>
            {l.text}
          </div>
        ))}
      </div>
    </section>
  )
}
