import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Ajustes del Brain (menú Settings de VEMUos). Idioma, tema y radio no cambian todavía: sus botones solo avisan.
export const BRIGHTNESS = [25, 50, 75, 100]
// Rotación: bit 0 = espejo horizontal, bit 1 = giro de 180°; las 4 combinaciones posibles
export const ROTATIONS = ['Normal', 'Mirrored', 'Inverted', 'Inverted mirror']

const DEFAULTS = { brightness: 100, rotation: 0, ctrlSerial: false, vemuSerial: false }

type S = typeof DEFAULTS & {
  nextBrightness: () => void
  nextRotation: () => void
  toggle: (k: 'ctrlSerial' | 'vemuSerial') => void
  reset: () => void
}

export const useSettings = create<S>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      nextBrightness: () => set({ brightness: BRIGHTNESS[(BRIGHTNESS.indexOf(get().brightness) + 1) % BRIGHTNESS.length] }),
      nextRotation: () => set({ rotation: (get().rotation + 1) % ROTATIONS.length }),
      toggle: (k) => set({ [k]: !get()[k] }),
      reset: () => set(DEFAULTS),
    }),
    { name: 'vemu-settings' },
  ),
)
