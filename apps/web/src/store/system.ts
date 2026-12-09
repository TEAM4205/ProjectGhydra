import { create } from 'zustand'

// Qué está haciendo el sistema: lo usa la radio para sus LED (rojo fijo = reposo, rojo parpadeando = transferencia de datos,
// verde parpadeando = dentro de un programa). `running` lo pondrá Run/Stop cuando existan; hoy solo se transfiere al cargar un slot.
type S = { activity: 'idle' | 'transfer' | 'running'; transfer: (ms: number) => void }
let timer: ReturnType<typeof setTimeout> | undefined

export const useSystem = create<S>()((set, get) => ({
  activity: 'idle',
  transfer: (ms) => {
    if (get().activity === 'running') return
    set({ activity: 'transfer' })
    clearTimeout(timer)
    timer = setTimeout(() => get().activity === 'transfer' && set({ activity: 'idle' }), ms)
  },
}))
