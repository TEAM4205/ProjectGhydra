import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Disposición estilo VS Code: barra lateral (una vista a la vez) y tres grupos de pestañas arrastrables
// ('top' y 'sim' en la columna de simulación, 'bottom' bajo el editor). Un panel nuevo = su id aquí y su entrada en layout/panels.tsx.
export const VIEW_IDS = ['explorer', 'projects', 'github', 'build'] as const
export const PANEL_IDS = ['brain', 'device', 'config', 'comp', 'problems', 'console', 'programs'] as const
export type View = (typeof VIEW_IDS)[number]
export type PanelId = (typeof PANEL_IDS)[number]
export type GroupId = 'top' | 'sim' | 'bottom'
type Groups = Record<GroupId, PanelId[]>
type Active = Record<GroupId, PanelId>

const GROUPS: Groups = { top: ['brain'], sim: ['device', 'config', 'comp'], bottom: ['problems', 'console', 'programs'] }
const ACTIVE: Active = { top: 'brain', sim: 'device', bottom: 'console' }
const groupOf = (g: Groups, id: PanelId) => (Object.keys(g) as GroupId[]).find((k) => g[k].includes(id))!

type S = {
  view: View; side: boolean
  bottom: boolean // panel inferior visible
  sim: boolean // columna de simulación visible
  brain: boolean // grupo 'top' desplegado (si no, solo se ve su cabecera)
  groups: Groups
  active: Active
  show: (v: View) => void // abre la vista; si ya era la activa y está abierta, oculta la barra lateral (como VS Code)
  reveal: (id: PanelId) => void // muestra un panel donde esté: abre su zona y lo activa
  moveTab: (id: PanelId, to: GroupId, before?: PanelId) => void // a otro grupo (o reordena); un grupo no se queda vacío
  setActive: (g: GroupId, id: PanelId) => void
  set: (p: Partial<Pick<S, 'side' | 'bottom' | 'sim' | 'brain'>>) => void
}

// Las disposiciones guardadas con el sistema anterior de pestañas arrastrables ya no sirven
for (const k of Object.keys(localStorage)) if (/vemu-(dock|main|top|bottom|editor)/.test(k)) localStorage.removeItem(k)

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)

export const useLayout = create<S>()(
  persist(
    (set, get) => ({
      view: 'explorer', side: true, bottom: true, sim: true, brain: true, groups: GROUPS, active: ACTIVE,
      show: (view) => set(get().view === view && get().side ? { side: false } : { view, side: true }),
      reveal: (id) => {
        const g = groupOf(get().groups, id)
        set({ active: { ...get().active, [g]: id }, ...(g === 'bottom' ? { bottom: true } : { sim: true, ...(g === 'top' ? { brain: true } : {}) }) })
      },
      moveTab: (id, to, before) => {
        const { groups, active } = get(), from = groupOf(groups, id)
        if (before === id || (from !== to && groups[from].length === 1)) return
        const rest = groups[from].filter((x) => x !== id), list = [...(from === to ? rest : groups[to])]
        const at = before ? list.indexOf(before) : -1
        list.splice(at < 0 ? list.length : at, 0, id)
        set({ groups: { ...groups, [from]: from === to ? list : rest, [to]: list }, active: { ...active, [to]: id, ...(from !== to && active[from] === id ? { [from]: rest[0] } : {}) } })
      },
      setActive: (g, id) => set({ active: { ...get().active, [g]: id } }),
      set: (p) => set(p),
    }),
    {
      name: 'vemu-layout',
      // Se valida campo a campo: lo que no cuadre (p. ej. una versión anterior) vuelve a su valor por defecto sin tocar el resto
      merge: (saved, cur) => {
        const s = (saved ?? {}) as Partial<S> & Record<string, unknown>
        const all = s.groups ? Object.values(s.groups).flat() : []
        const ok = s.groups && (Object.keys(GROUPS) as GroupId[]).every((g) => Array.isArray(s.groups![g]) && s.groups![g].length) && all.length === PANEL_IDS.length && PANEL_IDS.every((p) => all.includes(p))
        const groups = ok ? s.groups! : GROUPS
        const active = Object.fromEntries((Object.keys(GROUPS) as GroupId[]).map((g) => [g, groups[g].includes(s.active?.[g] as PanelId) ? s.active![g] : groups[g].includes(ACTIVE[g]) ? ACTIVE[g] : groups[g][0]])) as Active
        return { ...cur, groups, active, view: VIEW_IDS.includes(s.view as View) ? (s.view as View) : cur.view,
          side: bool(s.side, cur.side), bottom: bool(s.bottom, cur.bottom), sim: bool(s.sim, cur.sim), brain: bool(s.brain, cur.brain) }
      },
    },
  ),
)
