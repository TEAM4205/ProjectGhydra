import { create } from 'zustand'
import { useSystem } from './system.ts'
import { persist } from 'zustand/middleware'

export const PROGRAM_TYPES = ['Blocks', 'C++', 'Python', 'vexide', 'Mesh', 'PROS'] as const
export type ProgramType = (typeof PROGRAM_TYPES)[number]
export const SLOTS = 8 // slots de programa del V5 Brain
export const NAME_MAX = 16
export const DESC_MAX = 64

// Programa cargado en un slot: lo que VEXos lee del .ini y del USERxxxx.bmp del programa.
export type Program = { icon: string; name: string; desc: string; type: ProgramType }

type S = {
  slots: (Program | null)[] // índice 0 = slot 1
  selected: number // slot que edita el panel
  select: (i: number) => void
  setLoaded: (i: number, loaded: boolean) => void
  load: (i: number, p: Program) => void // un programa compilado en el slot
  patch: (i: number, p: Partial<Program>) => void
}

export const useProgram = create<S>()(
  persist(
    (set, get) => ({
      slots: Array.from({ length: SLOTS }, () => null),
      selected: 0,
      select: (i) => set({ selected: i }),
      setLoaded: (i, loaded) => { useSystem.getState().transfer(2000); set({ slots: get().slots.map((p, k) => (k !== i ? p : loaded ? { icon: '921', name: `Program ${i + 1}`, desc: '', type: 'C++' } : null)) }) },
      load: (i, p) => { useSystem.getState().transfer(2000); set({ slots: get().slots.map((s, k) => (k === i ? { ...p, name: p.name.slice(0, NAME_MAX), desc: p.desc.slice(0, DESC_MAX) } : s)) }) },
      patch: (i, p) =>
        set({
          slots: get().slots.map((s, k) =>
            k !== i || !s ? s : { ...s, ...p, name: (p.name ?? s.name).slice(0, NAME_MAX), desc: (p.desc ?? s.desc).slice(0, DESC_MAX) },
          ),
        }),
    }),
    { name: 'vemu-programs' },
  ),
)
