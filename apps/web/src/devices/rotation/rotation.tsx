import type { DeviceData, DeviceDef } from '../registry.ts'
import { disc, frame, line, poly, rect, ring, text } from '../../brain/gfx.ts'
import icon from './icon.png'
import { Editor } from './Editor.tsx'
import { defaults, setZero, tick, type Rot } from './model.ts'

const CYAN = '#43bde0', LABEL = '#f4f4f4', UNIT = '#cccccc'
const BOX = { x0: 120, y0: 32, x1: 479, y1: 271 }
const CX = 300, CY = 152 // centro del dial (medido en la captura)

// «-0.00» no existe: un resultado que redondea a cero se escribe sin signo
const fmt = (v: number, n: number) => { const s = v.toFixed(n); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s }

function draw(g: CanvasRenderingContext2D, { data, pressed }: { data: DeviceData; pressed?: string }) {
  const d = data as unknown as Rot
  rect(g, 0, 91, 119, 1, '#999999'); rect(g, 0, 151, 119, 1, '#999999'); rect(g, 0, 211, 119, 1, '#999999'); rect(g, 119, 32, 1, 240, '#999999')
  text(g, 'Angle', 4, 46, 13, LABEL); text(g, 'Rotations', 4, 106, 13, LABEL); text(g, 'Velocity', 4, 166, 13, LABEL)
  text(g, fmt(d.angle / 100, 2), 82, 78, 25, '#fff', 'right'); text(g, 'deg', 88, 78, 12, UNIT)
  text(g, fmt(d.position / 36000, 2), 82, 138, 25, '#fff', 'right')
  text(g, fmt(Math.round(d.velocity / 100), 0), 82, 198, 25, '#fff', 'right'); text(g, 'dps', 88, 198, 12, UNIT)
  text(g, 'Set Zero', 17, 248, 18, CYAN)

  // Dial: aro blanco, 24 marcas cada 15° (la del norte, cian y más larga) y la aguja en el ángulo medido
  ring(g, CX, CY, 90, 4, '#fff')
  for (let k = 1; k < 24; k++) {
    const a = (k * Math.PI) / 12, s = Math.sin(a), c = Math.cos(a)
    line(g, Math.round(CX + s * 95), Math.round(CY - c * 95), Math.round(CX + s * 100), Math.round(CY - c * 100), '#e6e6e4')
  }
  rect(g, 299, 43, 3, 15, CYAN)
  const a = (d.angle / 100) * (Math.PI / 180), ux = Math.sin(a), uy = -Math.cos(a), P = (al: number, b: number): [number, number] => [CX + 0.5 + ux * al - uy * b, CY + 0.5 + uy * al + ux * b]
  poly(g, [P(0, -8), P(59, -8), P(59, 8), P(0, 8)], CYAN, BOX)
  disc(g, CX, CY, 8, CYAN)
  poly(g, [P(59, -16.5), P(86, 0), P(59, 16.5)], CYAN, BOX)
  if (pressed) frame(g, 0, 212, 119, 59, 3, '#fe0000')
}

const press = (id: string, data: DeviceData): DeviceData | null => (id === 'zero' ? setZero(data as unknown as Rot) : null)
const tiles = [{ id: 'zero', x: 0, y: 212, w: 119, h: 59 }]

export const rotation: DeviceDef = { type: 'rotation', name: 'Rotation', icon, defaults, draw, tiles, press, tick, Editor }
