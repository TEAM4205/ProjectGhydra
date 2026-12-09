import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Team Number: letras + una cifra (ABCDE1) o cifras + una letra (12345A), de 2 a 6 caracteres.
export const TEAM_RE = /^([A-Z]{1,5}\d|\d{1,5}[A-Z])$/

export type CompMode = 'disabled' | 'driver' | 'autonomous'

// Estado del "hardware" alrededor del Brain virtual (lo que VEMUos ve como real).
type S = {
  main: boolean
  partner: boolean // exige main
  radio: boolean
  team: string
  robot: string
  sd: boolean
  comp: boolean // VEXnet Competition Switch conectado
  compEnabled: boolean // switch izquierdo: arriba ENABLE, abajo DISABLE
  compDriver: boolean // switch derecho: arriba DRIVER (opcontrol), abajo AUTONOMOUS; solo cuenta con ENABLE
  setMain: (v: boolean) => void
  setPartner: (v: boolean) => void
  setRadio: (v: boolean) => void
  setTeam: (v: string) => void
  setRobot: (v: string) => void
  setSd: (v: boolean) => void
  setComp: (v: boolean) => void
  setCompEnabled: (v: boolean) => void
  setCompDriver: (v: boolean) => void
}

export const useBrain = create<S>()(
  persist(
    (set, get) => ({
      main: true,
      partner: false,
      radio: true,
      team: '',
      robot: 'VEX_V5',
      sd: false,
      comp: false,
      compEnabled: false,
      compDriver: true,
      setMain: (v) => set({ main: v, partner: v && get().partner }),
      setPartner: (v) => { if (!v || get().main) set({ partner: v }) },
      setRadio: (v) => set({ radio: v }),
      setTeam: (v) => set({ team: v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) }),
      setRobot: (v) => set({ robot: v.slice(0, 16) }),
      setSd: (v) => set({ sd: v }),
      setComp: (v) => set({ comp: v }),
      setCompEnabled: (v) => set({ compEnabled: v }),
      setCompDriver: (v) => set({ compDriver: v }),
    }),
    { name: 'vemu-brain' },
  ),
)

// Modo de competición que dicta el switch (null si no hay switch conectado).
export const compMode = (s: Pick<S, 'comp' | 'compEnabled' | 'compDriver'>): CompMode | null =>
  !s.comp ? null : !s.compEnabled ? 'disabled' : s.compDriver ? 'driver' : 'autonomous'
