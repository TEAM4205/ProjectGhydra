import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const SMART_PORTS = 21
export const ADI_PORTS = 8

// Puerto seleccionado en el panel (el que edita el panel Dispositivo): Smart 1..21 o ADI A..H (n = 1..8)
export type PortRef = { kind: 'smart' | 'adi'; n: number }
// Dispositivo conectado a un Smart Port: su tipo (ver devices/registry.ts) y sus datos, que define cada tipo
export type Device = { type: string; data: Record<string, unknown> }

type S = {
  smart: (Device | null)[] // índice 0 = puerto 1
  adi: (Device | null)[] // índice 0 = puerto A; los de 2 cables viven en el puerto impar (A, C, E, G) y ocupan también el siguiente
  selected: PortRef | null
  select: (p: PortRef | null) => void
  connect: (n: number, device: Device | null) => void
  setData: (n: number, patch: Record<string, unknown>) => void
  connectAdi: (n: number, device: Device | null) => void
  setAdiData: (n: number, patch: Record<string, unknown>) => void
}

// Puerto (1..21) de la primera radio conectada, o 0 si no hay ninguna: solo esa funciona
export const radioPort = (smart: (Device | null)[]) => smart.findIndex((d) => d?.type === 'radio') + 1
export const radioCount = (smart: (Device | null)[]) => smart.filter((d) => d?.type === 'radio').length

// Mandos conectados por cable: cada dispositivo 'controller' es un mando y, con "partner" marcado, trae también al partner.
// El Brain solo atiende a los dos primeros (1.º = principal, 2.º = partner); el resto se ignora. slot: puerto → 1 | 2.
export function controllers(smart: (Device | null)[]) {
  const slot: Record<number, number> = {}
  let n = 0
  smart.forEach((d, i) => { if (d?.type !== 'controller') return; if (++n <= 2) slot[i + 1] = n; if (d.data.partner) n++ })
  return { slot, count: Math.min(2, n), total: smart.filter((d) => d?.type === 'controller').length }
}
// Qué ve el Brain: radio operativa y mandos 1 y 2. Los de radio (config) no necesitan puerto, pero exigen la radio VEXnet.
export function linkState(smart: (Device | null)[], b: { main: boolean; partner: boolean; radio: boolean }) {
  const radioOn = b.radio && radioPort(smart) > 0
  const n = Math.min(2, controllers(smart).count + (radioOn ? +b.main + +b.partner : 0))
  return { radioOn, main: n >= 1, partner: n >= 2 }
}

const at = (list: (Device | null)[], n: number, f: (d: Device | null) => Device | null) => list.map((d, i) => (i === n - 1 ? f(d) : d))

export const useDevices = create<S>()(
  persist(
    (set, get) => ({
      smart: Array.from({ length: SMART_PORTS }, () => null),
      adi: Array.from({ length: ADI_PORTS }, () => null),
      selected: null,
      select: (selected) => set({ selected }),
      connect: (n, device) => set({ smart: at(get().smart, n, () => device) }),
      setData: (n, patch) => set({ smart: at(get().smart, n, (d) => d && { ...d, data: { ...d.data, ...patch } }) }),
      connectAdi: (n, device) => set({ adi: at(get().adi, n, () => device) }),
      setAdiData: (n, patch) => set({ adi: at(get().adi, n, (d) => d && { ...d, data: { ...d.data, ...patch } }) }),
    }),
    { name: 'vemu-devices' },
  ),
)
