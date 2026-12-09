import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { compMode, useBrain } from './brain.ts'
import { linkState, useDevices } from './devices.ts'
import { deviceDef } from '../devices/registry.ts'

// Registro de eventos de VEMUos (Event Log del Brain). Cada entrada: segundos desde el encendido, tipo y texto.
// Tipos → color en pantalla: info azul, error rojo, vexnet amarillo, power verde. El tiempo siempre va en blanco.
export type Kind = 'info' | 'error' | 'vexnet' | 'power'
export type Ev = { t: number; kind: Kind; text: string }

// Se guarda en localStorage (unos 60 B por entrada); al llegar al máximo se descartan las más antiguas.
export const MAX_EVENTS = 3000

const bootAt = Date.now()
export const uptime = () => Math.floor((Date.now() - bootAt) / 1000)

type S = { events: Ev[]; add: (kind: Kind, text: string) => void }

export const useEventLog = create<S>()(
  persist(
    (set) => ({
      events: [],
      add: (kind, text) => set((s) => ({ events: [...s.events, { t: uptime(), kind, text }].slice(-MAX_EVENTS) })),
    }),
    { name: 'vemu-eventlog' },
  ),
)

export const logEvent = (kind: Kind, text: string) => useEventLog.getState().add(kind, text)

const MODE_TEXT = { disabled: 'Disabled', driver: 'Drive start', autonomous: 'Auton start' }
let started = false

// Engancha el registro a lo que le pasa al Brain: encendido/apagado, radio y Competition Switch.
export function startEventLog() {
  if (started) return
  started = true
  logEvent('power', 'Power on')
  addEventListener('pagehide', () => logEvent('power', 'Power off'))

  const linked = () => { const l = linkState(useDevices.getState().smart, useBrain.getState()); return l.radioOn && l.main }
  let was = linked()
  if (was) logEvent('info', 'Radio linked')
  const relink = () => { const now = linked(); if (now !== was) logEvent(now ? 'info' : 'error', now ? 'Radio linked' : 'Lost radio link'); was = now }
  // Un dispositivo que se conecta es información; el que desaparece (o cambia de tipo) es un error
  const name = (t: string) => deviceDef(t)?.name ?? t
  useDevices.subscribe((s, p) => {
    relink()
    if (s.smart === p.smart) return
    s.smart.forEach((d, i) => {
      const was = p.smart[i]?.type, now = d?.type
      if (was === now) return
      if (was) logEvent('error', `${name(was)} disconnected on port ${i + 1}`)
      if (now) logEvent('info', `${name(now)} connected on port ${i + 1}`)
    })
  })
  useBrain.subscribe((s, p) => {
    relink()
    if (s.comp !== p.comp) logEvent('vexnet', s.comp ? 'Competition Switch connected' : 'Competition Switch removed')
    const m = compMode(s)
    if (m && (!p.comp || m !== compMode(p))) logEvent('info', MODE_TEXT[m])
  })
}
