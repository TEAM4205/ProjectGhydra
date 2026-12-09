import { del, get, set } from 'idb-keyval'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Plantilla inicial: se usa solo si IndexedDB aún no tiene proyecto guardado.
// Solo lo editable: las cabeceras de PROS y los firmware/*.a los aporta el handler (v0.3+).
const modules = import.meta.glob(['../../../../templates/pros-default/src/**/*', '../../../../templates/pros-default/include/main.h'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const template: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([p, c]) => [p.split('/pros-default/')[1], c]),
)

// ¿`p` es `root` o está dentro de la carpeta `root`?
export const under = (p: string, root: string) => p === root || p.startsWith(root + '/')

type ProjectState = {
  name: string
  files: Record<string, string> // ruta -> contenido
  writeFile: (path: string, content: string) => void
  deletePath: (root: string) => void // archivo o carpeta
  renamePath: (from: string, to: string) => void
}

export const useProject = create<ProjectState>()(
  persist(
    (set) => ({
      name: 'pros-default',
      files: template,
      writeFile: (path, content) => set((s) => ({ files: { ...s.files, [path]: content } })),
      deletePath: (root) =>
        set((s) => ({
          files: Object.fromEntries(Object.entries(s.files).filter(([p]) => !under(p, root))),
        })),
      renamePath: (from, to) =>
        set((s) => ({
          files: Object.fromEntries(
            Object.entries(s.files).map(([p, c]) => [under(p, from) ? to + p.slice(from.length) : p, c]),
          ),
        })),
    }),
    {
      name: 'vemu-project',
      storage: createJSONStorage(() => ({
        getItem: async (k) => (await get<string>(k)) ?? null,
        setItem: (k, v) => set(k, v),
        removeItem: (k) => del(k),
      })),
    },
  ),
)
