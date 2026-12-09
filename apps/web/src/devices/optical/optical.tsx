import type { DeviceData, DeviceDef } from '../registry.ts'
import { frame, line, rect, rrect, poly, sprite, text } from '../../brain/gfx.ts'
import icon from './icon.png'
import { Editor } from './Editor.tsx'
import { defaults, GESTURE_SHOW, hsv, nextLed, proxName, tick, type Opt } from './model.ts'

const CYAN = '#43bde0', LABEL = '#f4f4f4', GRAY = '#808080'
const CX = 298.5, CY = 150.5 // centro de la rueda (medido en la captura)

// Logo «vEx» rojo de la pantalla de gestos (57x19, tomado de la captura)
const LOGO = [
  '........................##########.......................', '.......................############......................', '.......................############......................', '.......................##................................', '.......................##................................', '.......................##................................', '.......................############......................', '.......................############......................',
  '#####...........#####..############..######........######', '.#####.........#####...##.............#######....#######.', '..#####.......#####....##...............######..######...', '..#####.......#####....##................############....', '...#####.....#####.....############.......##########.....', '....#####...#####.......###########.........######.......', '.....#####.#####........###########.......##########.....', '......#########..........................############....',
  '......#########.........................######..######...', '.......#######........................#######....#######.', '........#####........................######........######',
]

// Rueda de matiz (anillo exterior con todos los colores + anillo interior con el color detectado), un bitmap de 162x162 por matiz
const q = (v: number, bits: number) => { const m = Math.round(v) >> (8 - bits); return (m << (8 - bits)) | (m >> (2 * bits - 8)) } // a 16 bits
const wheels = new Map<number, HTMLCanvasElement>()
function wheel(hue: number) {
  let c = wheels.get(hue)
  if (c) return c
  c = document.createElement('canvas'); c.width = c.height = 162
  const g = c.getContext('2d')!, im = g.createImageData(162, 162), inner = hsv(hue, 1, 1)
  for (let y = 0; y < 162; y++) for (let x = 0; x < 162; x++) {
    const dx = x - 80.5, dy = y - 80.5, d = Math.hypot(dx, dy)
    let rgb: number[] | null = null
    if (d >= 60 && d < 79) rgb = hsv(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, 1, 1)
    else if (d < 81 && d >= 79 || d >= 58 && d < 60) rgb = [0, 0, 0]
    else if (d >= 42 && d < 58) rgb = inner
    if (!rgb) continue
    const i = (y * 162 + x) * 4
    im.data[i] = q(rgb[0], 5); im.data[i + 1] = q(rgb[1], 6); im.data[i + 2] = q(rgb[2], 5); im.data[i + 3] = 255
  }
  g.putImageData(im, 0, 0); wheels.set(hue, c)
  return c
}

const BOX = { x0: 120, y0: 32, x1: 479, y1: 271 }
// Flecha de gesto: contorno gris de 1 px, o rellena de cian si es el gesto detectado. (ux,uy) apunta de la punta al cuerpo
function arrow(g: CanvasRenderingContext2D, tx: number, ty: number, ux: number, uy: number, on: boolean) {
  const P = (a: number, b: number): [number, number] => [tx + ux * a - uy * b, ty + uy * a + ux * b]
  const pts = [P(0, 0), P(20, -20), P(20, -10), P(40, -10), P(40, 10), P(20, 10), P(20, 20)]
  if (on) return poly(g, pts, CYAN, BOX)
  pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; line(g, p[0], p[1], n[0], n[1], GRAY) })
}

function draw(g: CanvasRenderingContext2D, { data, pressed }: { data: DeviceData; pressed?: string }) {
  const d = data as unknown as Opt
  rect(g, 0, 91, 119, 1, '#999999'); rect(g, 0, 151, 119, 1, '#999999'); rect(g, 0, 211, 119, 1, '#999999'); rect(g, 119, 32, 1, 240, '#999999')
  text(g, 'Brightness', 4, 46, 13, LABEL); text(g, 'Distance', 4, 106, 13, LABEL); text(g, 'Mode', 4, 166, 13, LABEL); text(g, 'Led Brightness', 4, 226, 13, LABEL)
  text(g, d.bri.toFixed(2), 59, 78, 25, '#fff', 'center')
  text(g, proxName(d.prox), 59, 137, 18, '#fff', 'center')
  text(g, d.disp === 'color' ? 'Color' : 'Gesture', 59, 197, 18, CYAN, 'center')
  text(g, String(Math.round(d.led)), 39, 257, 22, CYAN); text(g, '%', 70, 257, 18, CYAN)

  if (d.disp === 'color') {
    text(g, 'Hue', 124, 46, 13, '#ededed')
    g.drawImage(wheel(d.hue), 218, 70)
    // marcador: triángulo que apunta hacia fuera, sobre el ángulo del matiz (en el anillo interior)
    const a = (d.hue * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), at = (r: number, w: number): [number, number] => [CX + c * r - s * w, CY + s * r + c * w]
    poly(g, [at(57, 0), at(48, -7), at(48, 7)], CYAN, BOX)
    ;[0, 1, 2].forEach((i) => text(g, String(Math.floor(d.hue)).padStart(3, '0')[i], 275.5 + 23 * i, 163, 38, '#fff', 'center'))
  } else {
    text(g, 'Gesture', 124, 46, 13, '#ededed')
    const fresh = Date.now() - d.gest.t < GESTURE_SHOW ? d.gest.dir : 0
    arrow(g, 298, 70, 0, 1, fresh === 1) // arriba (hacia el cable)
    arrow(g, 298, 230, 0, -1, fresh === 2)
    arrow(g, 378, 150, -1, 0, fresh === 3)
    arrow(g, 218, 150, 1, 0, fresh === 4)
    rrect(g, 258, 110, 81, 81, 7, CYAN)
    sprite(g, 270, 127, LOGO, { '#': '#c00000' })
    rrect(g, 278, 168, 41, 15, 5, '#414142')
  }
  if (pressed) frame(g, 0, pressed === 'mode' ? 152 : 212, 119, 59, 3, '#fe0000')
}

// Modo y LED son botones: el modo alterna color/gesto y el LED sube de 25 en 25 (0 → 25 → 50 → 75 → 100 → 0)
const press = (id: string, data: DeviceData): DeviceData | null => {
  const d = data as unknown as Opt
  return id === 'mode' ? { disp: d.disp === 'color' ? 'gesture' : 'color' } : id === 'led' ? { led: nextLed(d.led) } : null
}
const tiles = [{ id: 'mode', x: 0, y: 152, w: 119, h: 59 }, { id: 'led', x: 0, y: 212, w: 119, h: 59 }]

export const optical: DeviceDef = { type: 'optical', name: 'Optical', icon, defaults, draw, tiles, press, tick, Editor }
