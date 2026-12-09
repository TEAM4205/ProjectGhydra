import { decodeText } from './zip.ts'
import type { GitHubLink } from '../store/project.ts'

// Cliente mínimo de la API REST de GitHub (api.github.com admite CORS). El token es un PAT del propio usuario.
const API = 'https://api.github.com'
export type Repo = { full_name: string; name: string; owner: { login: string }; private: boolean; default_branch: string; description: string | null }

async function call<T>(token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(API + path, {
    method: init.method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  })
  if (!r.ok) throw new Error(`GitHub ${r.status} (${init.method ?? 'GET'} ${path.split('?')[0]}): ${(await r.json().catch(() => ({ message: r.statusText }))).message}`)
  return r.json()
}

export const getUser = (t: string) => call<{ login: string }>(t, '/user')
// Un token de GitHub App (ghu_…) no puede usar /user/repos: solo ve los repos de las instalaciones de la App
export async function listRepos(t: string) {
  if (!t.startsWith('ghu_')) return call<Repo[]>(t, '/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator,organization_member')
  const { installations } = await call<{ installations: { id: number }[] }>(t, '/user/installations?per_page=100')
  const lists = await Promise.all(installations.map((i) => call<{ repositories: Repo[] }>(t, `/user/installations/${i.id}/repositories?per_page=100`)))
  return lists.flatMap((l) => l.repositories) // shortcut: 100 repos por instalación, sin paginar
}
export const listBranches = (t: string, o: string, r: string) => call<{ name: string }[]>(t, `/repos/${o}/${r}/branches?per_page=100`).then((b) => b.map((x) => x.name))
// Repo nuevo y privado, con un commit inicial (la rama tiene que existir para poder hacer push)
export const createRepo = (t: string, name: string) => call<Repo>(t, '/user/repos', { method: 'POST', body: { name, private: true, auto_init: true } })

// sha de git de un texto: sha1("blob <bytes>\0" + contenido)
export async function gitSha(text: string) {
  const body = new TextEncoder().encode(text), head = new TextEncoder().encode(`blob ${body.length}\0`)
  const all = new Uint8Array(head.length + body.length)
  all.set(head); all.set(body, head.length)
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Qué ha cambiado en `files` respecto a lo que hay en la rama
export async function changes(files: Record<string, string>, shas: Record<string, string>) {
  const out: { path: string; kind: 'added' | 'modified' | 'deleted' }[] = []
  for (const [path, text] of Object.entries(files)) {
    if (path.endsWith('/.gitkeep')) continue // marcador de carpeta vacía de VEMU: git no guarda carpetas vacías
    const sha = await gitSha(text)
    if (!(path in shas)) out.push({ path, kind: 'added' })
    else if (shas[path] !== sha) out.push({ path, kind: 'modified' })
  }
  for (const path of Object.keys(shas)) if (!(path in files)) out.push({ path, kind: 'deleted' })
  return out
}

// sha de cada archivo de una rama (sin descargar nada): para vincular un proyecto que ya existe
export async function treeShas(t: string, owner: string, repo: string, branch: string) {
  const tree = await call<{ tree: { path: string; type: string; sha: string }[] }>(t, `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`)
  return Object.fromEntries(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]))
}

// Descarga los archivos de texto de una rama con la Git Data API (árbol recursivo + un blob por archivo, de 8 en 8)
export async function fetchRepo(t: string, owner: string, repo: string, branch: string, keep: (path: string) => boolean, onProgress?: (done: number, total: number) => void) {
  const tree = await call<{ tree: { path: string; type: string; sha: string; size?: number }[]; truncated: boolean }>(t, `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`)
  const entries = tree.tree.filter((e) => e.type === 'blob' && keep(e.path) && (e.size ?? 0) < 1_000_000)
  const files: Record<string, string> = {}, shas: Record<string, string> = {}
  let next = 0, done = 0
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < entries.length) {
      const e = entries[next++]
      const b = await call<{ content: string }>(t, `/repos/${owner}/${repo}/git/blobs/${e.sha}`)
      const text = decodeText(Uint8Array.from(atob(b.content.replace(/\n/g, '')), (c) => c.charCodeAt(0)))
      if (text !== null) { files[e.path] = text; shas[e.path] = e.sha } // los binarios se omiten
      onProgress?.(++done, entries.length)
    }
  }))
  return { files, shas, skipped: tree.tree.filter((e) => e.type === 'blob').length - Object.keys(files).length, truncated: tree.truncated }
}

// Un commit con los cambios y avanza la rama. Devuelve los shas nuevos del enlace.
export async function push(t: string, link: GitHubLink, files: Record<string, string>, list: Awaited<ReturnType<typeof changes>>, message: string): Promise<Record<string, string>> {
  const { owner, repo, branch } = link, base = `/repos/${owner}/${repo}/git`
  const head = (await call<{ object: { sha: string } }>(t, `${base}/ref/heads/${encodeURIComponent(branch)}`)).object.sha
  const baseTree = (await call<{ tree: { sha: string } }>(t, `${base}/commits/${head}`)).tree.sha
  const shas = { ...link.shas }
  const entries = await Promise.all(list.map(async (c) => {
    if (c.kind === 'deleted') { delete shas[c.path]; return { path: c.path, mode: '100644', type: 'blob', sha: null } }
    const blob = await call<{ sha: string }>(t, `${base}/blobs`, { method: 'POST', body: { content: files[c.path], encoding: 'utf-8' } })
    shas[c.path] = blob.sha
    return { path: c.path, mode: '100644', type: 'blob', sha: blob.sha }
  }))
  const tree = await call<{ sha: string }>(t, `${base}/trees`, { method: 'POST', body: { base_tree: baseTree, tree: entries } })
  const commit = await call<{ sha: string }>(t, `${base}/commits`, { method: 'POST', body: { message, tree: tree.sha, parents: [head] } })
  await call(t, `${base}/refs/heads/${encodeURIComponent(branch)}`, { method: 'PATCH', body: { sha: commit.sha } })
  return shas
}
