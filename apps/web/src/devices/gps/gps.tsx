import type { DeviceDef } from '../registry.ts'
import { clipLine, line, mono, poly, rect, text } from '../../brain/gfx.ts'
import iconUrl from './icon.png'
import { Editor } from './Editor.tsx'
import { defaults, FOV, tick, type Gps } from './model.ts'

// Gráfica (medida en una captura de la pantalla): 60 px por metro, origen en (301,148), cuadrícula cada 0,6 m
const PX = 301, PY = 148, K = 60
const BOX = { x0: 193, y0: 40, x1: 409, y1: 256 }
const CYAN = '#3fb0cf', GRID = '#707070', SEP = '#999999', LBL = '#d8d8d8'
const MARK: [number, number][] = [[23, 0], [5, 6.5], [0, 0], [5, -6.5]] // flecha del robot: (adelante, derecha) en px; el origen es su posición

const f2 = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2))

function draw(g: CanvasRenderingContext2D, { data }: { data: Record<string, unknown> }) {
  const s = (data as unknown as Gps).status
  rect(g, 119, 32, 1, 240, SEP)
  ;[91, 151, 211].forEach((y) => rect(g, 0, y, 119, 1, SEP))
  ;[['X (m)', f2(s.x), CYAN], ['Y (m)', f2(s.y), CYAN], ['Heading (deg)', f2(s.h), '#ffffff']].forEach(([label, v, c], i) => {
    text(g, label, 3, 45 + 60 * i, 12, c)
    mono(g, v, 108 - v.length * 12.04, [74, 134, 195][i], '#fff')
  })
  text(g, 'Image', 58, 258, 18, CYAN, 'center')

  // cono de la cámara (70°) desde la posición, hacia el heading
  const ax = PX + s.x * K, ay = PY - s.y * K
  const ray = (a: number) => [ax + Math.sin((s.h + a) * Math.PI / 180) * 600, ay - Math.cos((s.h + a) * Math.PI / 180) * 600] as [number, number]
  const [r1, r2] = [ray(-FOV), ray(FOV)]
  poly(g, [[ax, ay], r1, r2], '#303030', BOX)
  for (let i = 0; i <= 6; i++) {
    rect(g, BOX.x0 + 36 * i, BOX.y0, 1, 217, i === 3 ? CYAN : GRID)
    rect(g, BOX.x0, BOX.y0 + 36 * i, 217, 1, i === 3 ? CYAN : GRID)
    const lab = (v: number) => (v === 0 ? '0' : v.toFixed(1))
    text(g, lab((3 - i) * 0.6), 187, BOX.y0 + 36 * i + 5, 13, LBL, 'right')
    text(g, lab((i - 3) * 0.6), BOX.x0 + 36 * i, 269, 13, LBL, 'center')
  }
  for (const r of [r1, r2]) { const c = clipLine(Math.round(ax), Math.round(ay), r[0], r[1], BOX); if (c) line(g, c[0], c[1], c[2], c[3], '#d0d0d0') }
  // flecha roja del robot
  const hr = s.h * Math.PI / 180, fx = Math.sin(hr), fy = -Math.cos(hr), rx = Math.cos(hr), ry = Math.sin(hr)
  poly(g, MARK.map(([a, b]) => [ax + a * fx + b * rx, ay + a * fy + b * ry] as [number, number]), '#ff0000', BOX)
}

export const gps: DeviceDef = { type: 'gps', name: 'GPS', icon: iconUrl, defaults, draw, tick, Editor }
