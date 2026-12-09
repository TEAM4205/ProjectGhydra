import type { DeviceData } from '../registry.ts'

// V5 Rotation Sensor: mide cuánto gira un eje que se mueve a mano (no tiene motor). Lecturas en centésimas de grado:
// position (acumulada, sin límite), angle (0–35999) y velocity (centésimas de grado por segundo).
// Todo sale de un único estado físico `pos` (grados del eje, sin límite, positivo = sentido horario) y del cero `zero`.
export type View = 'rueda' | 'dial' | 'engranajes' | 'odometro'
export type Rot = {
  mode: 'fixed' | 'playground'; view: View; reversed: boolean; free: boolean; teeth: [number, number]
  zero: number; pos: number; w: number; held: boolean; key: number; last: number | null; vel: number
  position: number; angle: number; velocity: number
}

export const WHEEL = Math.PI * 0.1016 // rueda de 4" (m por vuelta), vista Odometría
export const defaults: DeviceData = {
  mode: 'playground', view: 'rueda', reversed: false, free: true, teeth: [24, 48],
  zero: 0, pos: 0, w: 0, held: false, key: 0, last: null, vel: 0, position: 0, angle: 0, velocity: 0,
} satisfies Rot

const r = (v: number, n: number) => Math.round(v * 10 ** n) / 10 ** n
const sg = (d: Pick<Rot, 'reversed'>) => (d.reversed ? -1 : 1)
const lp = (a: number, b: number, k: number) => a + (b - a) * k
// Lecturas (centésimas de grado) a partir del estado físico
export function readout(d: Pick<Rot, 'reversed' | 'pos' | 'zero'>) {
  const position = Math.round(sg(d) * (d.pos - d.zero) * 100)
  return { position, angle: ((position % 36000) + 36000) % 36000 }
}
// Para el dial: el ángulo medido, en grados
export const angleDeg = (d: Rot) => d.angle / 100

// Cero: el eje donde esté pasa a leer posición 0 y ángulo 0 (botón «Set Zero» del Brain)
export const setZero = (d: Rot): DeviceData => ({ zero: d.pos, position: 0, angle: 0 })
// reset(): la posición pasa a ser igual al ángulo (el ángulo no cambia)
export const reset = (d: Rot): DeviceData => { const zero = d.pos - (sg(d) * d.angle) / 100; return { zero, ...readout({ ...d, zero }) } }
// set_position(x): x en centésimas de grado
export const setPosition = (d: Rot, cd: number): DeviceData => { const zero = d.pos - (sg(d) * cd) / 100; return { zero, ...readout({ ...d, zero }) } }

// Modo fijo: se editan las lecturas y el estado físico se ajusta para que todo cuadre
export function fixed(d: Rot, patch: Partial<Rot>): DeviceData {
  const n = { ...d, ...patch }
  if ('reversed' in patch) return { ...patch, ...readout(n), velocity: -d.velocity }
  if ('position' in patch) return { position: n.position, angle: ((n.position % 36000) + 36000) % 36000, velocity: n.velocity, pos: n.zero + (sg(n) * n.position) / 100 }
  if ('angle' in patch) { // se conserva la vuelta en la que está
    const position = Math.floor(d.position / 36000) * 36000 + n.angle
    return { angle: n.angle, position, pos: n.zero + (sg(n) * position) / 100 }
  }
  return patch
}

// Un paso de 50 ms (playground): giro libre de lo soltado o de las flechas, y velocidad medida
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as Rot
  if (d.mode !== 'playground') return null
  let { pos, w } = d
  if (!d.held) {
    w = d.key ? w + (d.key * 180 - w) * Math.min(1, 6 * dt) : d.free ? (Math.abs(w) < 0.5 ? 0 : w * Math.exp(-0.9 * dt)) : 0
    pos += w * dt
  }
  const vm = (pos - (d.last ?? pos)) / dt, vel = Math.abs(lp(d.vel, vm, 0.5)) < 0.02 ? 0 : lp(d.vel, vm, 0.5)
  const next = { pos: r(pos, 4), w: r(w, 3), last: r(pos, 4), vel: r(vel, 3), ...readout({ ...d, pos: r(pos, 4) }), velocity: Math.round(sg(d) * vel * 100) }
  const keys = Object.keys(next) as (keyof typeof next)[]
  return keys.every((k) => next[k] === (d as unknown as Record<string, unknown>)[k]) ? null : next
}
