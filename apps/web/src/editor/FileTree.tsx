import { useState } from 'react'
import { useEditor } from '../store/editor.ts'
import { under, useProject } from '../store/project.ts'

type Node = { name: string; path: string; dir: boolean; kids: Node[] }

function build(paths: string[]): Node[] {
  const root: Node = { name: '', path: '', dir: true, kids: [] }
  for (const p of paths) {
    let cur = root
    const parts = p.split('/')
    for (const [i, name] of parts.entries()) {
      const dir = i < parts.length - 1
      if (!dir && name === '.gitkeep') break // marcador de carpeta vacía
      const path = parts.slice(0, i + 1).join('/')
      let n = cur.kids.find((k) => k.path === path)
      if (!n) cur.kids.push((n = { name, path, dir, kids: [] }))
      cur = n
    }
  }
  const sort = (ns: Node[]) => {
    ns.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name))
    ns.forEach((n) => sort(n.kids))
  }
  sort(root.kids)
  return root.kids
}

const dirsOf = (paths: string[]) =>
  new Set(paths.flatMap((p) => p.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))))

const validName = (n: string | null): n is string => !!n && !n.includes('..') && !n.endsWith('/')
const join = (dir: string, name: string) => (dir ? `${dir}/${name.replace(/^\/+/, '')}` : name.replace(/^\/+/, ''))

function IconButton(p: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="icon-btn" title={p.label} aria-label={p.label} onClick={p.onClick} disabled={p.disabled}>
      <i className={`codicon codicon-${p.icon}`} />
    </button>
  )
}

export function FileTree() {
  const files = useProject((s) => s.projects[s.activeId].files)
  const { writeFile, deletePath, renamePath } = useProject.getState()
  const editor = useEditor()
  const [sel, setSel] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const paths = Object.keys(files)
  const exists = (p: string) => paths.some((f) => under(f, p))
  const selIsDir = sel !== null && paths.some((f) => f.startsWith(sel + '/'))
  const baseDir = sel === null ? '' : selIsDir ? sel : sel.split('/').slice(0, -1).join('/')

  const create = (folder: boolean) => {
    const name = prompt(folder ? 'Nombre de la carpeta' : 'Nombre del archivo')?.trim() ?? null
    if (!validName(name)) return
    const path = join(baseDir, name)
    if (exists(path)) return alert(`Ya existe: ${path}`)
    if (baseDir) setCollapsed((c) => new Set([...c].filter((d) => d !== baseDir)))
    writeFile(folder ? `${path}/.gitkeep` : path, '')
    if (!folder) editor.open(path)
  }

  const rename = () => {
    if (sel === null) return
    const parent = sel.split('/').slice(0, -1).join('/')
    const name = prompt('Nuevo nombre', sel.split('/').at(-1))?.trim() ?? null
    if (!validName(name)) return
    const to = join(parent, name)
    if (to === sel) return
    if (exists(to)) return alert(`Ya existe: ${to}`)
    renamePath(sel, to)
    editor.renameUnder(sel, to)
    setSel(to)
  }

  const remove = () => {
    if (sel === null || !confirm(`¿Borrar ${sel}?`)) return
    deletePath(sel)
    editor.removeUnder(sel)
    setSel(null)
  }

  const toggle = (path: string) =>
    setCollapsed((c) => {
      const next = new Set(c)
      if (!next.delete(path)) next.add(path)
      return next
    })

  const render = (nodes: Node[], depth: number): React.ReactNode =>
    nodes.map((n) => (
      <div key={n.path}>
        <div
          className={`node${sel === n.path ? ' sel' : ''}`}
          style={{ paddingLeft: 6 + depth * 12 }}
          onClick={() => {
            setSel(n.path)
            if (n.dir) toggle(n.path)
            else editor.open(n.path)
          }}
        >
          <i
            className={`codicon codicon-${n.dir ? (collapsed.has(n.path) ? 'chevron-right' : 'chevron-down') : 'file'}`}
          />
          {n.name}
        </div>
        {!collapsed.has(n.path) && render(n.kids, depth + 1)}
      </div>
    ))

  return (
    <div className="tree">
      <div className="tree-actions">
        <IconButton icon="new-file" label="Nuevo archivo" onClick={() => create(false)} />
        <IconButton icon="new-folder" label="Nueva carpeta" onClick={() => create(true)} />
        <IconButton icon="edit" label="Renombrar" onClick={rename} disabled={sel === null} />
        <IconButton icon="trash" label="Borrar" onClick={remove} disabled={sel === null} />
        <span className="spacer" />
        <IconButton icon="expand-all" label="Expandir todo" onClick={() => setCollapsed(new Set())} />
        <IconButton icon="collapse-all" label="Colapsar todo" onClick={() => setCollapsed(dirsOf(paths))} />
      </div>
      {render(build(paths), 0)}
    </div>
  )
}
