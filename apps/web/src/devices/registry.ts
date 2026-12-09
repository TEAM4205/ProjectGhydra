import type { ComponentType } from 'react'
import { useDevices, type Device } from '../store/devices.ts'
import { distance } from './distance/distance.tsx'
import { gps } from './gps/gps.tsx'
import { imu } from './imu/imu.tsx'
import { motor, motor55 } from './motor/motor.tsx'
import { controller } from './controller/controller.tsx'
import { optical } from './optical/optical.tsx'
import { vision } from './vision/vision.tsx'
import { rotation } from './rotation/rotation.tsx'
import { radio } from './radio/radio.tsx'
import { adiDef } from './adi/adi.ts'

// Un tipo de dispositivo tiene cuatro piezas: nombre, icono, pantalla del Brain (dibujada con las primitivas de gfx.ts)
// y editor en VEMU (panel Dispositivo). Se añade a DEVICES con su definición; el resto de la app no cambia.
export type DeviceData = Record<string, unknown>
export type DeviceDef = {
  type: string // identificador estable (se guarda en el navegador)
  name: string // nombre del tipo (lista de dispositivos)
  title?: (port: number) => string // título de su pantalla en VEXos si no es `name` (el motor pone "Motor1")
  icon: string // URL del bitmap de la casilla de Device Info (69 px de ancho, sin el número del puerto: VEXos lo dibuja debajo)
  iconFor?: (smart: (Device | null)[], port: number) => string | null // icono según el resto de puertos (null: sin icono, se ve solo el número)
  defaults: DeviceData // datos de un dispositivo recién conectado
  // Pantalla del Brain de este dispositivo: ocupa y>=32 (VEXos dibuja el fondo, la cabecera y el título con `name`)
  draw: (g: CanvasRenderingContext2D, ctx: { port: number; data: DeviceData; step: number; pressed?: string }) => void
  // Botones táctiles de su pantalla del Brain (x,y,w,h en px) y qué hacen al soltarse: devuelven los datos que cambian
  // Si no tiene pantalla en VEXos: texto del aviso que sale al tocar su puerto en Device Info
  toast?: string
  tiles?: { id: string; x: number; y: number; w: number; h: number }[]
  press?: (id: string, data: DeviceData) => DeviceData | null
  // Mientras se mantiene pulsado un botón (cada fotograma): ms desde que se pulsó y los del fotograma anterior (-1 al pulsar)
  hold?: (id: string, data: DeviceData, ms: number, prev: number) => DeviceData | null
  // Simulación en el tiempo (cada 50 ms): devuelve los datos que cambian, o null si nada cambia
  tick?: (data: DeviceData, dt: number) => DeviceData | null
  Editor: ComponentType<{ port: number; data: DeviceData; set: (patch: DeviceData) => void }>
}

export const DEVICES: DeviceDef[] = [motor, motor55, rotation, optical, vision, distance, gps, imu, radio, controller]

export const deviceDef = (type: string) => DEVICES.find((d) => d.type === type)

const icons = new Map<string, HTMLImageElement>()
export function deviceIcon(type: string, smart?: (Device | null)[], port?: number) {
  const def = deviceDef(type)
  if (!def) return undefined
  const alt = smart && port ? def.iconFor?.(smart, port) : undefined
  const url = alt === undefined ? def.icon : alt
  if (!url) return undefined
  let i = icons.get(url)
  if (!i) { i = new Image(); i.src = url; icons.set(url, i) }
  return i.complete && i.naturalWidth ? i : undefined // hasta que carga, el puerto sigue mostrando su número
}

// Un único reloj para todos los dispositivos con simulación (el panel puede estar oculto y el dispositivo sigue vivo)
const TICK_MS = 50
const w = window as unknown as { __vemuDevTick?: number }
clearInterval(w.__vemuDevTick) // recarga en caliente: no acumular relojes
w.__vemuDevTick = window.setInterval(() => {
  const { smart, adi, setData, setAdiData } = useDevices.getState()
  smart.forEach((d, i) => {
    const patch = d && deviceDef(d.type)?.tick?.(d.data, TICK_MS / 1000)
    if (patch) setData(i + 1, patch)
  })
  adi.forEach((d, i) => {
    const patch = d && adiDef(d.type)?.tick?.(d.data, TICK_MS / 1000)
    if (patch) setAdiData(i + 1, patch)
  })
}, TICK_MS)
