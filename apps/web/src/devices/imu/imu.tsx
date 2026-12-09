import type { DeviceDef } from '../registry.ts'
import { frame, mono, poly, rect, text } from '../../brain/gfx.ts'
import iconUrl from './icon.png'
import { cubeFaces } from './cube.ts'
import { Editor } from './Editor.tsx'
import { calibrate, defaults, statusText, tick, type Imu } from './model.ts'

const SEP = '#999999'
const BTN = { x: 119, y: 212, w: 119, h: 60 } // botón Calibrate
const BOX = { x0: 239, y0: 33, x1: 479, y1: 271 }
const int = (v: number) => (Math.round(v) === 0 && v < 0 ? '-0' : String(Math.round(v)))

// Pantalla medida en una captura reducida (306x175): dos columnas de 119 px a la izquierda, cubo de orientación y estado a la derecha
function draw(g: CanvasRenderingContext2D, { data, pressed }: { data: Record<string, unknown>; pressed?: string }) {
  const d = data as unknown as Imu
  rect(g, 119, 32, 1, 240, SEP); rect(g, 238, 32, 1, 240, SEP)
  rect(g, 0, 152, 239, 1, SEP); rect(g, 0, 212, 239, 1, SEP)
  const cell = (label: string, x: number, y: number) => text(g, label, x, y, 12, '#fff')
  cell('Gyro (dps)', 3, 47); cell('Accelerometer (G)', 122, 47); cell('Pitch (deg)', 3, 166); cell('Roll (deg)', 122, 166); cell('Heading (deg)', 3, 226)
  ;(['x', 'y', 'z'] as const).forEach((a, i) => {
    const y = [71, 103, 134][i], gv = int(d.gyro[a]), av = d.accel[a].toFixed(1)
    mono(g, a.toUpperCase() + ':', 16, y, '#fff'); mono(g, gv, 96 - gv.length * 12.04, y, '#fff')
    mono(g, a.toUpperCase() + ':', 135, y, '#fff'); mono(g, av, 216 - av.length * 12.04, y, '#fff')
  })
  const f2 = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2))
  ;[[d.pitch, 96], [d.roll, 216]].forEach(([v, r]) => { const s = f2(v); mono(g, s, r - s.length * 12.04, 190, '#fff') })
  const h = f2(d.heading); mono(g, h, 96 - h.length * 12.04, 249, '#fff')
  text(g, 'Calibrate', 178, 249, 20, '#fff', 'center')
  if (pressed === 'calibrate') frame(g, BTN.x, BTN.y, BTN.w, 58, 3, '#fe0000')

  text(g, statusText(d), 256, 71, 20, '#fff')
  for (const f of cubeFaces({ yaw: d.heading, pitch: d.pitch, roll: d.roll }, 49, 358, 172)) {
    poly(g, f.pts, f.color, BOX)
    const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1])
    if (Math.max(...xs) - Math.min(...xs) > 24 && Math.max(...ys) - Math.min(...ys) > 18) text(g, f.label, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2 + 5, 14, '#000', 'center')
  }
}

export const imu: DeviceDef = {
  type: 'imu', name: 'Inertial', icon: iconUrl, defaults, draw, tick,
  tiles: [{ id: 'calibrate', ...BTN }],
  press: (id, data) => (id === 'calibrate' ? calibrate(data as unknown as Imu) : null),
  Editor,
}
