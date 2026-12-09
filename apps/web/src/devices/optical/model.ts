import type { DeviceData } from '../registry.ts'

// V5 Optical Sensor. El sensor mira hacia +Z: x = derecha, y = arriba, z = distancia al sensor (mm). Rango nominal: 100 mm.
// Mide la luz que refleja el objeto: color (RGB → matiz/saturación/brillo), infrarrojo (proximidad 0–255) y, con los gestos
// activados, hacia dónde se mueve un objeto delante del sensor.
export type Obj = { id: number; x: number; y: number; z: number; size: number; h: number; s: number; v: number } // h 0–359, s y v 0–1
export type Dir = 0 | 1 | 2 | 3 | 4 // get_gesture: 0 nada, 1 arriba (hacia el cable), 2 abajo, 3 derecha, 4 izquierda
export type Opt = {
  mode: 'fixed' | 'playground'; scene: 'top' | 'front'; disp: 'color' | 'gesture'
  led: number; ambient: number; gestureOn: boolean
  objs: Obj[]; sel: number
  hue: number; sat: number; bri: number; prox: number; rgb: { r: number; g: number; b: number }; raw: { u: number; d: number; l: number; r: number }
  gest: { dir: Dir; t: number; n: number } // t: Date.now() del último gesto; n: cuántos lleva
  trk: { on: boolean; x0: number; y0: number; x: number; y: number; still: number }
}

export const RANGE = 100 // mm
export const FAR_LIMIT = 150 // mm que enseña el editor
export const LED_STEPS = [0, 25, 50, 75, 100]
export const GESTURE_SHOW = 1500 // ms que el Brain mantiene relleno el gesto detectado
export const DIR_NAME = ['—', 'Arriba', 'Abajo', 'Derecha', 'Izquierda']
export const PALETTE: { name: string; h: number; s: number; v: number }[] = [
  { name: 'Rojo', h: 0, s: 1, v: 1 }, { name: 'Naranja', h: 30, s: 1, v: 1 }, { name: 'Amarillo', h: 60, s: 1, v: 1 }, { name: 'Verde', h: 120, s: 1, v: 1 },
  { name: 'Azul', h: 220, s: 1, v: 1 }, { name: 'Violeta', h: 280, s: 1, v: 1 }, { name: 'Blanco', h: 0, s: 0, v: 1 }, { name: 'Negro', h: 0, s: 0, v: 0.06 },
]

export const defaults: DeviceData = {
  mode: 'playground', scene: 'top', disp: 'color', led: 50, ambient: 0.35, gestureOn: false,
  objs: [{ id: 1, x: 0, y: 0, z: 45, size: 40, h: 120, s: 1, v: 1 }], sel: 1,
  hue: 0, sat: 0, bri: 0, prox: 0, rgb: { r: 0, g: 0, b: 0 }, raw: { u: 0, d: 0, l: 0, r: 0 },
  gest: { dir: 0, t: 0, n: 0 }, trk: { on: false, x0: 0, y0: 0, x: 0, y: 0, still: 0 },
} satisfies Opt

const r = (v: number, n: number) => Math.round(v * 10 ** n) / 10 ** n
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export function hsv(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))) }
  return [f(5) * 255, f(3) * 255, f(1) * 255]
}
export function toHsv(R: number, G: number, B: number) {
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), c = mx - mn
  const h = !c ? 0 : mx === R ? ((G - B) / c + 6) % 6 : mx === G ? (B - R) / c + 2 : (R - G) / c + 4
  return { h: Math.round(h * 60) % 360, s: mx ? c / mx : 0 }
}
const lum = (R: number, G: number, B: number) => (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255

// Etiqueta de la distancia en el Brain
export const proxName = (p: number) => (p >= 150 ? 'NEAR' : p >= 40 ? 'MEDIUM' : 'FAR') // shortcut: umbrales supuestos
export const nextLed = (led: number) => LED_STEPS[(Math.round(led / 25) + 1) % LED_STEPS.length]

// Objeto que ve el sensor: el más cercano que cubre su eje (el haz se abre un poco con la distancia)
export const beam = (z: number) => 4 + z * 0.25
export function seen(d: Opt): Obj | null {
  let best: Obj | null = null
  for (const o of d.objs) {
    if (o.z > RANGE * 1.2 || Math.abs(o.x) > o.size / 2 + beam(o.z) || Math.abs(o.y) > o.size / 2 + beam(o.z)) continue
    if (!best || o.z < best.z) best = o
  }
  return best
}

// Lecturas físicas del objeto visto: la luz que le llega (ambiente + LED, que cae con el cuadrado de la distancia) por su color
export function sense(d: Opt, o: Obj | null) {
  const amb = d.ambient, led = (d.led / 100) * 1.5 * (30 / ((o?.z ?? 150) + 20)) ** 2
  if (!o) {
    const g = amb * 0.03 * 255
    return { hue: 0, sat: 0, bri: r(g / 255, 3), prox: 0, rgb: { r: r(g, 1), g: r(g, 1), b: r(g, 1) } }
  }
  const [R0, G0, B0] = hsv(o.h, o.s, o.v), light = Math.min(1.2, amb * 0.8 + led)
  const [R, G, B] = [R0, G0, B0].map((c) => Math.min(255, c * light))
  const bri = lum(R, G, B), dark = bri < 0.004
  const { h, s } = dark ? { h: 0, s: 0 } : toHsv(R, G, B)
  const nz = clamp(1 - o.z / RANGE, 0, 1)
  return { hue: h, sat: r(s, 3), bri: r(Math.min(1, bri), 3), prox: Math.round(255 * nz ** 1.5 * (0.4 + 0.6 * lum(R0, G0, B0))), rgb: { r: r(R, 1), g: r(G, 1), b: r(B, 1) } }
}

// Cuatro fotodiodos del gesto (arriba, abajo, izquierda, derecha): más señal del lado donde está el objeto
function diodes(o: Obj | null, prox: number) {
  if (!o) return { u: 0, d: 0, l: 0, r: 0 }
  const nx = clamp(o.x / 60, -1, 1), ny = clamp(o.y / 60, -1, 1)
  return { u: Math.round(prox * (0.5 + ny / 2)), d: Math.round(prox * (0.5 - ny / 2)), l: Math.round(prox * (0.5 - nx / 2)), r: Math.round(prox * (0.5 + nx / 2)) }
}

// Modo fijo: se fijan matiz, saturación, brillo y proximidad; RGB y fotodiodos se deducen
export function fixed(d: Opt, patch: Partial<Opt>): DeviceData {
  const n = { ...d, ...patch }, [R, G, B] = hsv(n.hue, n.sat, n.bri)
  const q = n.prox / 2
  return { ...patch, rgb: { r: r(R, 1), g: r(G, 1), b: r(B, 1) }, raw: { u: Math.round(q), d: Math.round(q), l: Math.round(q), r: Math.round(q) } }
}
export const fire = (d: Opt, dir: Dir): DeviceData => ({ gest: { dir, t: Date.now(), n: dir ? d.gest.n + 1 : d.gest.n } })

// Un paso de 50 ms (playground): lecturas del objeto visto y detector de gestos
const ZONE = 60, G_RANGE = 100, MIN_MOVE = 18
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as Opt
  if (d.mode !== 'playground') return null
  const o = seen(d), s = sense(d, o), on = d.gestureOn || d.disp === 'gesture'
  const g = on && o && o.z <= G_RANGE && Math.abs(o.x) <= ZONE && Math.abs(o.y) <= ZONE ? o : null
  let trk = d.trk, gest = d.gest
  const end = () => {
    const dx = trk.x - trk.x0, dy = trk.y - trk.y0
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= MIN_MOVE) {
      const dir: Dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 3 : 4) : dy > 0 ? 1 : 2
      gest = { dir, t: Date.now(), n: gest.n + 1 }
    }
    trk = { on: false, x0: 0, y0: 0, x: 0, y: 0, still: 0 }
  }
  if (g) {
    if (!trk.on) trk = { on: true, x0: g.x, y0: g.y, x: g.x, y: g.y, still: 0 }
    else {
      const moved = Math.hypot(g.x - trk.x, g.y - trk.y) > 0.3
      trk = { ...trk, x: g.x, y: g.y, still: moved ? 0 : trk.still + dt }
      if (trk.still > 0.25) end()
    }
  } else if (trk.on) end()
  const next = { ...s, raw: diodes(g, s.prox), trk, gest }
  const keys = ['hue', 'sat', 'bri', 'prox', 'rgb', 'raw', 'trk', 'gest'] as const
  return keys.every((k) => JSON.stringify(next[k]) === JSON.stringify(d[k])) ? null : next
}
