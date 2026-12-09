import { useState } from 'react'
import { download, readZip } from '../lib/zip.ts'
import { useEditor } from '../store/editor.ts'
import { createProject, deleteProject, importProject, openProject } from '../store/projectActions.ts'
import { PROJECT_TYPES, useProject, type ProjectType } from '../store/project.ts'

// Lista de proyectos (guardados en este navegador): crear, abrir, renombrar, borrar, importar y exportar .zip
export function ProjectsPanel() {
  const { projects, activeId, rename } = useProject()
  const [name, setName] = useState(''), [type, setType] = useState<ProjectType>('pros'), [msg, setMsg] = useState('')
  const list = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)
  // nombre libre: "robot", "robot 2", ...
  const unique = (base: string) => { let n = base, i = 2; while (list.some((p) => p.name === n)) n = `${base} ${i++}`; return n }

  async function importZip(file: File) {
    try {
      const { files, skipped } = readZip(new Uint8Array(await file.arrayBuffer()), (p) => !PROJECT_TYPES[type].skip.test(p))
      if (!Object.keys(files).length) return setMsg('El .zip no tiene archivos de texto que importar.')
      importProject(unique(file.name.replace(/\.zip$/i, '')), type, files)
      setMsg(`Importados ${Object.keys(files).length} archivos${skipped ? ` (${skipped} omitidos: binarios o archivos que pone el handler)` : ''}.`)
    } catch (e) { setMsg(`No se pudo leer el .zip: ${e instanceof Error ? e.message : e}`) }
  }

  return (
    <div className="pv">
      <div className="pv-h">Nuevo proyecto</div>
      <input className="pv-in" value={name} placeholder="Nombre" maxLength={40} aria-label="Nombre del proyecto" onChange={(e) => setName(e.target.value)} />
      <select className="pv-in" value={type} aria-label="Tipo de proyecto" onChange={(e) => setType(e.target.value as ProjectType)}>
        {Object.entries(PROJECT_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
      </select>
      <div className="dd-btns">
        <button className="dev-type" onClick={() => { createProject(unique(name.trim() || 'proyecto'), type); setName(''); setMsg('') }}><span className="codicon codicon-add" /> Crear</button>
        <label className="dev-type" style={{ cursor: 'pointer' }}><span className="codicon codicon-file-zip" /> Importar .zip
          <input type="file" accept=".zip" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importZip(f) }} />
        </label>
      </div>
      {msg && <div className="dev-note" role="status">{msg}</div>}

      <div className="pv-h">Proyectos ({list.length})</div>
      <ul className="pv-list">
        {list.map((p) => (
          <li key={p.id} className={'pv-item' + (p.id === activeId ? ' on' : '')}>
            <button className="pv-main" onClick={() => openProject(p.id)} aria-current={p.id === activeId}>
              <span className="codicon codicon-folder-opened" />
              <span className="pv-name">{p.name}</span>
              <em>{PROJECT_TYPES[p.type].label}{p.github ? ` · ${p.github.repo}` : ''}</em>
            </button>
            <button className="icon-btn" title="Renombrar" aria-label={`Renombrar ${p.name}`} onClick={() => { const n = prompt('Nuevo nombre', p.name)?.trim(); if (n) rename(p.id, n) }}><i className="codicon codicon-edit" /></button>
            <button className="icon-btn" title="Exportar .zip" aria-label={`Exportar ${p.name}`} onClick={() => download(p.id === activeId ? { ...p.files, ...useEditor.getState().drafts } : p.files, `${p.name}.zip`)}><i className="codicon codicon-export" /></button>
            <button className="icon-btn" title="Borrar" aria-label={`Borrar ${p.name}`} onClick={() => { if (confirm(`¿Borrar el proyecto "${p.name}"? No se puede deshacer.`)) deleteProject(p.id) }}><i className="codicon codicon-trash" /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
