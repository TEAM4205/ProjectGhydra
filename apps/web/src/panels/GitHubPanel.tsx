import { useEffect, useState } from 'react'
import { changes, createRepo, fetchRepo, getUser, listBranches, listInstallations, listRepos, push, treeShas, type Repo } from '../lib/github.ts'
import { useEditor } from '../store/editor.ts'
import { useGithub } from '../store/github.ts'
import { PROJECT_TYPES, activeProject, useProject } from '../store/project.ts'
import { importProject } from '../store/projectActions.ts'

const INSTALL_URL = 'https://github.com/apps/projectghydra/installations/new'
type Change = Awaited<ReturnType<typeof changes>>

// Vincular la cuenta (token personal), importar repos, vincular el proyecto abierto a una rama y hacer commit + push
export function GitHubPanel() {
  const { token, login, link, unlink } = useGithub()
  const project = useProject((s) => activeProject(s))
  const setGithub = useProject((s) => s.setGithub)
  const drafts = useEditor((s) => s.drafts)
  const [input, setInput] = useState(''), [repos, setRepos] = useState<Repo[]>([]), [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  const [target, setTarget] = useState(''), [branches, setBranches] = useState<string[]>([]), [branch, setBranch] = useState('')
  const [newName, setNewName] = useState(''), [commit, setCommit] = useState(''), [diff, setDiff] = useState<Change>([])
  const [installs, setInstalls] = useState<string[] | null>(null) // cuentas donde está instalada la App (null = sin comprobar / token personal)
  const gh = project.github
  const files = { ...project.files, ...drafts }

  const run = async (label: string, f: () => Promise<void>) => {
    setBusy(label); setErr(''); setMsg('')
    try { await f() } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { setBusy('') }
  }
  const reload = () => run('Cargando repositorios…', async () => {
    setInstalls(token.startsWith('ghu_') ? await listInstallations(token) : null)
    setRepos(await listRepos(token))
  })
  useEffect(() => { if (token) void reload() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // rama del repo elegido para vincular
    const r = repos.find((x) => x.full_name === target)
    if (!r) return setBranches([])
    setBranch(r.default_branch)
    listBranches(token, r.owner.login, r.name).then(setBranches).catch(() => setBranches([r.default_branch]))
  }, [target]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // cambios respecto a la rama
    if (!gh) return setDiff([])
    let live = true
    void changes(files, gh.shas).then((c) => live && setDiff(c))
    return () => { live = false }
  }, [project.files, drafts, gh]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!token)
    return (
      <div className="pv">
        <div className="pv-h">Vincular GitHub</div>
        <a className="dev-type" href="/auth/login"><span className="codicon codicon-github" /> Iniciar sesión con GitHub</a>
        <div className="dev-note">O usa un token personal:</div>
        <input className="pv-in" type="password" autoComplete="off" value={input} placeholder="Token personal (PAT)" aria-label="Token de GitHub" onChange={(e) => setInput(e.target.value)} />
        <button className="dev-type" disabled={!input.trim() || !!busy} onClick={() => run('Conectando…', async () => { const u = await getUser(input.trim()); link(input.trim(), u.login); setInput('') })}><span className="codicon codicon-github" /> Vincular</button>
        {err && <div className="dev-note bad" role="alert">{err}</div>}
        <div className="dev-note">Crea un token en GitHub → Settings → Developer settings → Fine-grained tokens, con permiso <b>Contents: Read and write</b> sobre los repos que quieras usar. Se guarda solo en este navegador y solo se envía a api.github.com.</div>
      </div>
    )

  const shown = repos.filter((r) => r.full_name.toLowerCase().includes(filter.toLowerCase()))
  const doImport = (r: Repo) => run(`Importando ${r.name}…`, async () => {
    const type = 'pros' as const, keep = (p: string) => !PROJECT_TYPES[type].skip.test(p)
    const res = await fetchRepo(token, r.owner.login, r.name, r.default_branch, keep, (d, t) => setBusy(`Importando ${r.name}: ${d}/${t}`))
    importProject(r.name, type, res.files, { owner: r.owner.login, repo: r.name, branch: r.default_branch, shas: res.shas })
    setMsg(`Importado ${r.full_name}@${r.default_branch}: ${Object.keys(res.files).length} archivos${res.skipped ? `, ${res.skipped} omitidos (binarios o del handler)` : ''}${res.truncated ? '. Aviso: el árbol era demasiado grande y GitHub lo recortó' : ''}.`)
  })
  const doLink = () => run('Vinculando…', async () => {
    const r = repos.find((x) => x.full_name === target)!
    const remote = await treeShas(token, r.owner.login, r.name, branch)
    // solo se anotan los shas de lo que ya existe aquí: lo que solo está en el remoto no cuenta como "borrado"
    setGithub(project.id, { owner: r.owner.login, repo: r.name, branch, shas: Object.fromEntries(Object.entries(remote).filter(([p]) => p in project.files)) })
  })
  const doCreate = () => run('Creando repositorio…', async () => {
    const r = await createRepo(token, newName.trim())
    setRepos((l) => [r, ...l]); setNewName('')
    setGithub(project.id, { owner: r.owner.login, repo: r.name, branch: r.default_branch, shas: {} })
    setMsg(`Creado ${r.full_name} (privado). Haz commit para subir el proyecto.`)
  })
  const doPush = () => run('Subiendo…', async () => {
    if (!gh) return
    for (const [path, text] of Object.entries(drafts)) useProject.getState().writeFile(path, text) // lo sin guardar entra en el commit
    useEditor.setState({ drafts: {} })
    const shas = await push(token, gh, files, diff, commit.trim() || 'Actualizar desde VEMU')
    setGithub(project.id, { ...gh, shas })
    setCommit(''); setMsg(`Commit subido a ${gh.owner}/${gh.repo}@${gh.branch}.`)
  })

  return (
    <div className="pv">
      <div className="pv-row"><span className="codicon codicon-github" /> <b>{login}</b><span className="spacer" />
        <button className="dev-type" onClick={() => { unlink(); setRepos([]) }}>Cerrar sesión</button></div>
      {installs && (
        <div className={installs.length ? 'dev-note' : 'dev-note bad'} role={installs.length ? undefined : 'alert'}>
          {installs.length ? <>App instalada en: <b>{installs.join(', ')}</b>. </> : <>La App aún no está instalada: sin eso no puede leer ni escribir en tus repositorios. </>}
          <a href={INSTALL_URL}>{installs.length ? 'Instalar en otra cuenta u organización' : 'Instalar la App'}</a>
          {' · '}<a href="#" onClick={(e) => { e.preventDefault(); void reload() }}>Ya la instalé, recargar</a>
        </div>
      )}
      {busy && <div className="dev-note" role="status">{busy}</div>}
      {err && <div className="dev-note bad" role="alert">{err}</div>}
      {msg && <div className="dev-note" role="status">{msg}</div>}

      <div className="pv-h">Proyecto: {project.name}</div>
      {gh ? (
        <>
          <div className="pv-row"><span className="codicon codicon-repo" /> {gh.owner}/{gh.repo} <em>@{gh.branch}</em><span className="spacer" />
            <button className="dev-type" onClick={() => setGithub(project.id, undefined)}>Desvincular</button></div>
          {diff.length ? <ul className="pv-list">{diff.map((c) => <li key={c.path} className="pv-item"><span className={'pv-badge ' + c.kind}>{c.kind === 'added' ? 'A' : c.kind === 'modified' ? 'M' : 'D'}</span><span className="pv-name">{c.path}</span></li>)}</ul> : <div className="dev-note">Sin cambios respecto a la rama.</div>}
          <input className="pv-in" value={commit} placeholder="Mensaje del commit" aria-label="Mensaje del commit" onChange={(e) => setCommit(e.target.value)} />
          <button className="dev-type" disabled={!diff.length || !!busy} onClick={doPush}><span className="codicon codicon-cloud-upload" /> Commit y push ({diff.length})</button>
        </>
      ) : (
        <>
          <select className="pv-in" value={target} aria-label="Repositorio a vincular" onChange={(e) => setTarget(e.target.value)}>
            <option value="">Vincular a un repositorio…</option>
            {repos.map((r) => <option key={r.full_name} value={r.full_name}>{r.full_name}</option>)}
          </select>
          {target && <select className="pv-in" value={branch} aria-label="Rama" onChange={(e) => setBranch(e.target.value)}>{branches.map((b) => <option key={b}>{b}</option>)}</select>}
          <button className="dev-type" disabled={!target || !branch || !!busy} onClick={doLink}>Vincular a esa rama</button>
          <div className="dev-note">Al hacer commit, los archivos con el mismo nombre que ya haya en la rama se sobrescriben.</div>
          <input className="pv-in" value={newName} placeholder="…o crear un repositorio nuevo (privado)" aria-label="Nombre del repositorio nuevo" onChange={(e) => setNewName(e.target.value)} />
          <button className="dev-type" disabled={!/^[\w.-]+$/.test(newName.trim()) || !!busy} onClick={doCreate}><span className="codicon codicon-repo-create" /> Crear y vincular</button>
        </>
      )}

      <div className="pv-h">Importar repositorio <button className="icon-btn" title="Recargar" aria-label="Recargar repositorios" onClick={reload}><i className="codicon codicon-refresh" /></button></div>
      <input className="pv-in" value={filter} placeholder="Filtrar" aria-label="Filtrar repositorios" onChange={(e) => setFilter(e.target.value)} />
      <ul className="pv-list">
        {shown.map((r) => (
          <li key={r.full_name} className="pv-item">
            <span className={'codicon codicon-' + (r.private ? 'lock' : 'repo')} />
            <span className="pv-name" title={r.description ?? undefined}>{r.full_name}</span>
            <button className="dev-type" disabled={!!busy} onClick={() => void doImport(r)}>Importar</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
