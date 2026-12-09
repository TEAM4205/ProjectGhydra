import type { DeviceData } from '../registry.ts'

// V5 Vision Sensor (cámara tipo Pixy / CMUcam5). Ve 316x212 px, aprende hasta 7 firmas de color (Vision Utility) y devuelve
// "blobs": rectángulos de píxeles contiguos que casan con una firma. Dos firmas pegadas en horizontal forman un código de color.
// Aquí se dibuja la escena como la vería la cámara, se clasifica cada píxel por su croma (no por su brillo) y se agrupan los píxeles.
export const FW = 316, FH = 212
export const F = FW / 2 / Math.tan((75 * Math.PI) / 360) // px de focal con ~75° de campo horizontal (supuesto)
export type Sig = { id: number; hue: number; range: number } // range: tolerancia de croma, como el de signature_from_utility
export type Obj = { id: number; x: number; y: number; z: number; w: number; h: number; hue: number; sat: number; val: number } // mm; z = distancia a la cámara
export type Det = { sig: number; type: 'normal' | 'code' | 'line'; left: number; top: number; width: number; height: number; angle: number }
export type Vis = {
  mode: 'fixed' | 'playground'; disp: 'objects' | 'image'; filt: Filter; zero: 'topleft' | 'center'
  sigs: Sig[]; code: { on: boolean; a: number; b: number }
  objs: Obj[]; sel: number; ambient: number; exposure: number; boxes: boolean
  fdets: Det[]; fsel: number // modo fijo: lo que se dice que ve
  dets: Det[]; key: string
}
export type Filter = 'all' | 'Red' | 'Green' | 'Blue' | 'Yellow'
export const FILTERS: Filter[] = ['all', 'Red', 'Green', 'Blue', 'Yellow']
export const MAX_SIGS = 7, MIN_AREA = 8

export const defaults: DeviceData = {
  mode: 'playground', disp: 'objects', filt: 'all', zero: 'topleft',
  sigs: [{ id: 1, hue: 0, range: 2.5 }, { id: 2, hue: 120, range: 2.5 }, { id: 3, hue: 225, range: 2.5 }, { id: 4, hue: 55, range: 2.5 }],
  code: { on: false, a: 1, b: 3 },
  objs: [
    { id: 1, x: -120, y: 0, z: 600, w: 120, h: 120, hue: 225, sat: 1, val: 1 },
    { id: 2, x: 40, y: 30, z: 500, w: 120, h: 120, hue: 0, sat: 1, val: 1 },
    { id: 3, x: 200, y: -10, z: 700, w: 120, h: 120, hue: 120, sat: 1, val: 1 },
  ], sel: 1, ambient: 0.8, exposure: 50, boxes: true,
  fdets: [{ sig: 1, type: 'normal', left: 100, top: 80, width: 50, height: 40, angle: 0 }], fsel: 0,
  dets: [], key: '',
} satisfies Vis

export const hsv = (h: number, s: number, v: number): [number, number, number] => {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))) }
  return [f(5) * 255, f(3) * 255, f(1) * 255]
}
// Croma normalizado (no depende de la luz): u = (R-G)/suma, v = (B-G)/suma
const chroma = (R: number, G: number, B: number) => { const s = R + G + B; return [(R - G) / s, (B - G) / s] }
export const sigColor = (hue: number): Exclude<Filter, 'all'> | 'Other' =>
  hue < 20 || hue >= 340 ? 'Red' : hue >= 35 && hue < 80 ? 'Yellow' : hue >= 80 && hue < 170 ? 'Green' : hue >= 190 && hue < 265 ? 'Blue' : 'Other'
export const sigName = (s: Sig) => `Sig${s.id}(${sigColor(s.hue)})`
export const detName = (d: Det) => (d.type === 'code' ? `Code${d.sig}` : `Sig${d.sig}`)
export const nextFilter = (f: Filter) => FILTERS[(FILTERS.indexOf(f) + 1) % FILTERS.length]
export const filterLabel = (f: Filter) => (f === 'all' ? 'Objects' : f)

// Luz que llega al sensor: el ambiente por la exposición (0–150); sin ella saturaría o se vería a oscuras
export const light = (d: Vis) => Math.min(1.3, d.ambient * (0.4 + d.exposure / 75))

// Proyección de un bloque (x, y en mm respecto al eje; z = distancia) al fotograma
export function project(o: Obj) {
  const k = F / Math.max(o.z, 30)
  return { cx: FW / 2 + o.x * k, cy: FH / 2 - o.y * k, w: o.w * k, h: o.h * k }
}

const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH
const cg = cv.getContext('2d', { willReadFrequently: true })!
let cache = { key: '', dets: [] as Det[] }
const keyOf = (d: Vis) => JSON.stringify([d.mode, d.sigs, d.code, d.objs, d.ambient, d.exposure, d.mode === 'fixed' ? d.fdets : 0])

// Dibuja la escena y detecta; se guarda por entrada para no repetirlo en cada fotograma
export function view(d: Vis) {
  const key = keyOf(d)
  if (cache.key === key) return { img: cv, dets: cache.dets }
  const L = light(d)
  cg.fillStyle = `rgb(${Math.min(255, 70 * L)},${Math.min(255, 70 * L)},${Math.min(255, 72 * L)})`; cg.fillRect(0, 0, FW, FH)
  if (d.mode === 'fixed') {
    d.fdets.forEach((t) => {
      const s = d.sigs.find((x) => x.id === t.sig), [R, G, B] = hsv(s?.hue ?? 0, 1, 1)
      cg.fillStyle = `rgb(${R * L},${G * L},${B * L})`; cg.fillRect(t.left, t.top, t.width, t.height)
    })
    cache = { key, dets: d.fdets }
    return { img: cv, dets: d.fdets }
  }
  for (const o of [...d.objs].sort((a, b) => b.z - a.z)) { // lo lejano primero
    const p = project(o), [R, G, B] = hsv(o.hue, o.sat, o.val)
    cg.fillStyle = `rgb(${Math.min(255, R * L)},${Math.min(255, G * L)},${Math.min(255, B * L)})`
    cg.fillRect(Math.round(p.cx - p.w / 2), Math.round(p.cy - p.h / 2), Math.round(p.w), Math.round(p.h))
  }
  const dets = detect(d, cg.getImageData(0, 0, FW, FH).data)
  cache = { key, dets }
  return { img: cv, dets }
}

function detect(d: Vis, px: Uint8ClampedArray): Det[] {
  const sg = d.sigs.map((s) => ({ ...s, c: chroma(...hsv(s.hue, 1, 1)) }))
  const map = new Uint8Array(FW * FH) // id de la firma de cada píxel (0: ninguna)
  for (let i = 0; i < FW * FH; i++) {
    const R = px[i * 4], G = px[i * 4 + 1], B = px[i * 4 + 2], mx = Math.max(R, G, B)
    if (R + G + B < 90 || (mx - Math.min(R, G, B)) / mx < 0.25) continue // muy oscuro o casi gris: no hay croma fiable
    const [u, v] = chroma(R, G, B)
    let best = 1e9
    for (const s of sg) { const e = Math.hypot(u - s.c[0], v - s.c[1]); if (e <= 0.1 * s.range && e < best) { best = e; map[i] = s.id } }
  }
  type Blob = { sig: number; x0: number; y0: number; x1: number; y1: number; n: number }
  const blobs: Blob[] = [], seen = new Uint8Array(FW * FH), st: number[] = []
  for (let i = 0; i < FW * FH; i++) {
    if (!map[i] || seen[i]) continue
    const b: Blob = { sig: map[i], x0: FW, y0: FH, x1: 0, y1: 0, n: 0 }
    st.push(i); seen[i] = 1
    while (st.length) {
      const p = st.pop()!, x = p % FW, y = (p / FW) | 0
      b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y)
      for (const q of [x > 0 ? p - 1 : -1, x < FW - 1 ? p + 1 : -1, y > 0 ? p - FW : -1, y < FH - 1 ? p + FW : -1]) if (q >= 0 && !seen[q] && map[q] === b.sig) { seen[q] = 1; st.push(q) }
    }
    if (b.n >= MIN_AREA) blobs.push(b)
  }
  const box = (b: Blob): Det => ({ sig: b.sig, type: 'normal', left: b.x0, top: b.y0, width: b.x1 - b.x0 + 1, height: b.y1 - b.y0 + 1, angle: 0 })
  let out: Det[] = [], used = new Set<Blob>()
  if (d.code.on) { // color code: la firma a y la b pegadas en horizontal (hueco ≤ 4 px) y a la misma altura
    for (const a of blobs) for (const b of blobs) {
      if (a.sig !== d.code.a || b.sig !== d.code.b || used.has(a) || used.has(b)) continue
      if (b.x0 - a.x1 > 4 || a.x0 > b.x0 || Math.min(a.y1, b.y1) < Math.max(a.y0, b.y0)) continue
      used.add(a); used.add(b)
      const x0 = Math.min(a.x0, b.x0), y0 = Math.min(a.y0, b.y0), x1 = Math.max(a.x1, b.x1), y1 = Math.max(a.y1, b.y1)
      out.push({ sig: 1, type: 'code', left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1, angle: Math.round((Math.atan2((b.y0 + b.y1 - a.y0 - a.y1) / 2, (b.x0 + b.x1 - a.x0 - a.x1) / 2) * 180) / Math.PI) })
    }
  }
  out = out.concat(blobs.filter((b) => !used.has(b)).map(box))
  return out.sort((a, b) => b.width * b.height - a.width * a.height)
}

export const mid = (t: Det) => ({ x: Math.round(t.left + t.width / 2), y: Math.round(t.top + t.height / 2) })
// Lo que lee el programa según el punto cero (set_zero_point)
export const coords = (d: Vis, t: Det) => {
  const m = mid(t), ox = d.zero === 'center' ? FW / 2 : 0, oy = d.zero === 'center' ? FH / 2 : 0
  return { left: t.left - ox, top: t.top - oy, width: t.width, height: t.height, x: m.x - ox, y: m.y - oy }
}
export const shown = (d: Vis) => d.dets.filter((t) => d.filt === 'all' || (t.type === 'normal' && sigColor(d.sigs.find((s) => s.id === t.sig)?.hue ?? -1) === d.filt))

export function tick(raw: DeviceData): DeviceData | null {
  const d = raw as unknown as Vis, dets = view(d).dets
  return JSON.stringify(dets) === JSON.stringify(d.dets) ? null : { dets }
}
