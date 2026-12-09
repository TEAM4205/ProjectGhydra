import { del, get, set } from 'idb-keyval'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Plantilla de un proyecto PROS nuevo. Solo lo editable: las cabeceras de PROS y los firmware/*.a los aporta el handler (v0.3+).
const modules = import.meta.glob(['../../../../templates/pros-default/src/**/*', '../../../../templates/pros-default/include/main.h'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const prosTemplate = () => Object.fromEntries(Object.entries(modules).map(([p, c]) => [p.split('/pros-default/')[1], c]))

// ¿`p` es `root` o está dentro de la carpeta `root`?
export const under = (p: string, root: string) => p === root || p.startsWith(root + '/')

// Tipos de proyecto: cada uno trae su plantilla y qué archivos NO se importan (los pone el handler del tipo, no el usuario).
export type ProjectType = 'pros'
export const PROJECT_TYPES: Record<ProjectType, { label: string; template: () => Record<string, string>; skip: RegExp }> = {
  pros: {
    label: 'PROS 4 (C++)',
    template: prosTemplate,
    skip: /^(\.git|\.github|\.vscode|\.d|\.cache|bin|firmware)\/|^include\/(pros|liblvgl)\/|^include\/api\.h$|^\.DS_Store$/,
  },
}

// Enlace con un repositorio. `shas` = sha de git de cada archivo tal como está en la rama (sirve para saber qué cambió desde entonces)
export type GitHubLink = { owner: string; repo: string; branch: string; shas: Record<string, string> }
export type Project = { id: string; name: string; type: ProjectType; files: Record<string, string>; updatedAt: number; github?: GitHubLink }

type S = {
  projects: Record<string, Project>
  activeId: string
  writeFile: (path: string, content: string) => void // sobre el proyecto abierto
  deletePath: (root: string) => void // archivo o carpeta
  renamePath: (from: string, to: string) => void
  add: (p: Omit<Project, 'id' | 'updatedAt'>) => string // lo crea y lo abre
  open: (id: string) => void
  rename: (id: string, name: string) => void
  remove: (id: string) => void
  setGithub: (id: string, github: GitHubLink | undefined) => void
}

export const activeProject = (s: S) => s.projects[s.activeId]
export const activeFiles = () => activeProject(useProject.getState()).files

const mk = (name: string, type: ProjectType, files: Record<string, string>): Project => ({ id: crypto.randomUUID(), name, type, files, updatedAt: Date.now() })
const first = mk('pros-default', 'pros', prosTemplate())

// Cambia los archivos del proyecto abierto
const edit = (s: S, f: (files: Record<string, string>) => Record<string, string>) => {
  const p = activeProject(s)
  return { projects: { ...s.projects, [p.id]: { ...p, files: f(p.files), updatedAt: Date.now() } } }
}

export const useProject = create<S>()(
  persist(
    (set, get) => ({
      projects: { [first.id]: first },
      activeId: first.id,
      writeFile: (path, content) => set((s) => edit(s, (f) => ({ ...f, [path]: content }))),
      deletePath: (root) => set((s) => edit(s, (f) => Object.fromEntries(Object.entries(f).filter(([p]) => !under(p, root))))),
      renamePath: (from, to) => set((s) => edit(s, (f) => Object.fromEntries(Object.entries(f).map(([p, c]) => [under(p, from) ? to + p.slice(from.length) : p, c])))),
      add: (p) => { const n = { ...mk(p.name, p.type, p.files), github: p.github }; set((s) => ({ projects: { ...s.projects, [n.id]: n }, activeId: n.id })); return n.id },
      open: (id) => get().projects[id] && set({ activeId: id }),
      rename: (id, name) => set((s) => ({ projects: { ...s.projects, [id]: { ...s.projects[id], name } } })),
      remove: (id) => {
        const { [id]: _, ...rest } = get().projects
        const ids = Object.keys(rest)
        if (!ids.length) { const n = mk('pros-default', 'pros', prosTemplate()); set({ projects: { [n.id]: n }, activeId: n.id }) }
        else set({ projects: rest, activeId: get().activeId === id ? ids[0] : get().activeId })
      },
      setGithub: (id, github) => set((s) => ({ projects: { ...s.projects, [id]: { ...s.projects[id], github } } })),
    }),
    {
      name: 'vemu-projects',
      storage: createJSONStorage(() => ({
        // Antes había un único proyecto en 'vemu-project': se convierte en el primero de la lista
        getItem: async (k) => {
          const cur = await get<string>(k)
          if (cur) return cur
          const old = await get<string>('vemu-project')
          if (!old) return null
          const o = JSON.parse(old).state as { name: string; files: Record<string, string> }
          const p = mk(o.name, 'pros', o.files)
          return JSON.stringify({ state: { projects: { [p.id]: p }, activeId: p.id }, version: 0 })
        },
        setItem: (k, v) => set(k, v),
        removeItem: (k) => del(k),
      })),
    },
  ),
)
