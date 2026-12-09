import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Cada panel es una pestaña ('code' es el editor de archivos) que vive en un grupo; los grupos se reparten en tres regiones:
// 'editor' (junto al árbol de archivos, en horizontal), 'dock' (columna derecha, en vertical) y 'bottom' (abajo, en horizontal).
export type TabId = 'code' | 'brain' | 'device' | 'config' | 'comp' | 'console' | 'programs'
export type Region = 'editor' | 'dock' | 'bottom'
export type Zone = 'center' | 'left' | 'right' | 'top' | 'bottom'
export type Group = { id: string; tabs: TabId[]; active: TabId }

const g = (id: string, tab: TabId): Group => ({ id, tabs: [tab], active: tab })
const initial = (): Record<Region, Group[]> => ({
  editor: [g('g-code', 'code')],
  dock: [g('g-brain', 'brain'), g('g-device', 'device'), g('g-config', 'config'), g('g-comp', 'comp')],
  bottom: [g('g-console', 'console'), g('g-programs', 'programs')],
})
const ALL: TabId[] = ['code', 'brain', 'device', 'config', 'comp', 'console', 'programs']

type S = {
  regions: Record<Region, Group[]>
  n: number // contador para ids de grupos nuevos
  dragging: TabId | null // pestaña que se está arrastrando (no se guarda)
  setDragging: (t: TabId | null) => void
  activate: (gid: string, tab: TabId) => void
  // Mueve `tab` al grupo `gid`: al centro (como pestaña, antes de `before` si se da) o a un borde (grupo nuevo a ese lado)
  drop: (tab: TabId, gid: string, zone: Zone, before?: TabId) => void
  // Crea un grupo nuevo con `tab` en una región (para regiones vacías)
  dropRegion: (tab: TabId, region: Region) => void
  reset: () => void
}

const find = (r: Record<Region, Group[]>, tab: TabId) => {
  for (const reg of Object.keys(r) as Region[]) { const gi = r[reg].findIndex((x) => x.tabs.includes(tab)); if (gi >= 0) return { reg, gi } }
  return null
}
// Quita `tab` de su grupo; un grupo que se queda vacío desaparece
function take(r: Record<Region, Group[]>, tab: TabId) {
  const at = find(r, tab)!
  const next = { ...r, [at.reg]: r[at.reg].flatMap((x, i) => {
    if (i !== at.gi) return [x]
    const tabs = x.tabs.filter((t) => t !== tab)
    return tabs.length ? [{ ...x, tabs, active: x.active === tab ? tabs[0] : x.active }] : []
  }) }
  return next
}

export const useDock = create<S>()(
  persist(
    (set, get) => ({
      regions: initial(),
      n: 0,
      dragging: null,
      setDragging: (dragging) => set({ dragging }),
      activate: (gid, tab) => set({ regions: Object.fromEntries(Object.entries(get().regions).map(([k, v]) => [k, v.map((x) => (x.id === gid ? { ...x, active: tab } : x))])) as S['regions'] }),
      drop: (tab, gid, zone, before) => {
        if (tab === 'code') return
        const { regions, n } = get()
        const src = find(regions, tab)!
        const target = (Object.keys(regions) as Region[]).flatMap((reg) => regions[reg].map((x, i) => ({ reg, i, x }))).find((e) => e.x.id === gid)
        if (!target) return
        const same = regions[src.reg][src.gi].id === gid
        if (zone === 'center') {
          if (same && !before) return
          const rest = take(regions, tab)
          const tg = rest[target.reg].find((x) => x.id === gid)!
          const tabs = tg.tabs.filter((t) => t !== tab)
          const at = before ? Math.max(0, tabs.indexOf(before)) : tabs.length
          tabs.splice(at, 0, tab)
          set({ regions: { ...rest, [target.reg]: rest[target.reg].map((x) => (x.id === gid ? { ...x, tabs, active: tab } : x)) } })
        } else {
          if (same && regions[src.reg][src.gi].tabs.length === 1) return
          const rest = take(regions, tab)
          const list = [...rest[target.reg]]
          const idx = list.findIndex((x) => x.id === gid) + (zone === 'right' || zone === 'bottom' ? 1 : 0)
          list.splice(idx, 0, g(`g${n + 1}`, tab))
          set({ regions: { ...rest, [target.reg]: list }, n: n + 1 })
        }
      },
      dropRegion: (tab, region) => {
        if (tab === 'code') return
        const { regions, n } = get()
        const rest = take(regions, tab)
        set({ regions: { ...rest, [region]: [...rest[region], g(`g${n + 1}`, tab)] }, n: n + 1 })
      },
      reset: () => set({ regions: initial(), n: 0 }),
    }),
    {
      name: 'vemu-dock2',
      partialize: (s) => ({ regions: s.regions, n: s.n }),
      // un guardado al que le falte alguna pestaña (o con otras) no es fiable: vuelve a la disposición inicial
      merge: (saved, cur) => {
        const r = (saved as Partial<S>)?.regions
        const tabs = r ? Object.values(r).flat().flatMap((x) => x.tabs) : []
        const ok = r && tabs.length === ALL.length && ALL.every((t) => tabs.includes(t)) && r.editor?.some((x) => x.tabs.includes('code'))
        return ok ? { ...cur, regions: r, n: (saved as S).n ?? 0 } : cur
      },
    },
  ),
)
