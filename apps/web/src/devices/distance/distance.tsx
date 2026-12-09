import type { DeviceDef } from '../registry.ts'
import { disc, rect, text } from '../../brain/gfx.ts'
import iconUrl from './icon.png'
import robotUrl from './robot.png'
import { Editor } from './Editor.tsx'
import { defaults, NONE, RANGE, sizeName, tick, type Dist } from './model.ts'

const robot = new Image()
robot.src = robotUrl

const X0 = 114 // x de la marca 0 m; 150 px por metro
const AXIS_Y = 248
const CYAN = '#43bde0', RED = '#ed1c24'

// Flecha cian de doble punta entre el sensor y la bola: cabezas triangulares de 8x15 px y vástago de 3 px (medido en las capturas)
function distanceArrow(g: CanvasRenderingContext2D, x1: number) {
  for (let k = -7; k <= 7; k++) {
    const a = Math.abs(k)
    rect(g, X0 + a, 227 + k, 8 - a, 1, CYAN)
    rect(g, x1 - 7, 227 + k, 8 - a, 1, CYAN)
  }
  rect(g, X0, 226, x1 - X0 + 1, 3, CYAN)
}

// Flecha roja de velocidad a la derecha de la bola: apunta hacia donde se mueve el objeto (derecha = se aleja)
function velocityArrow(g: CanvasRenderingContext2D, start: number, v: number) {
  const L = Math.max(47, Math.round(Math.abs(v) * 303)), tip = start + L - 1, S = 2 * start + L - 1
  const span = (l: number, r: number, y: number) => (v < 0 ? rect(g, l, y, r - l + 1, 1, RED) : rect(g, S - r, y, r - l + 1, 1, RED))
  for (let k = -17; k <= 17; k++) {
    const a = Math.abs(k), right = tip - Math.round(2.6 * Math.max(0, a - 1))
    const left = a <= 9 ? start + (a === 9 ? 1 : 0) : tip - 46 + (a === 17 ? 2 : a === 16 ? 1 : 0)
    span(left, right, 226 + k)
  }
}

function draw(g: CanvasRenderingContext2D, { data }: { data: Record<string, unknown> }) {
  const d = data as unknown as Dist
  rect(g, 0, 91, 480, 1, '#999999')
  rect(g, 239, 32, 1, 60, '#999999')
  text(g, 'Size', 4, 45, 12, '#f4f4f4')
  text(g, 'Velocity', 244, 45, 12, '#f4f4f4')
  text(g, 'Distance', 4, 105, 12, '#f4f4f4')
  text(g, sizeName(d.size), 119, 73, 28, '#fff', 'center')
  text(g, Math.abs(d.velocity) < 0.005 ? '0.00' : d.velocity.toFixed(2), 382, 73, 28, '#fff', 'right')
  text(g, 'm/s', 394, 73, 15, '#fff')
  text(g, String(d.distance), 304, 155, 55, '#fff', 'right')
  text(g, 'mm', 315, 155, 27, '#fff')

  rect(g, 12, AXIS_Y, 457, 1, '#fff')
  ;['0', '0.5', '1.0', '1.5', '2.0'].forEach((s, i) => {
    rect(g, X0 + 75 * i, AXIS_Y + 1, 1, 5, '#fff')
    text(g, s, X0 + 75 * i + (i ? 1 : 2), 264, 10, '#f1f1f1', 'center')
  })
  text(g, 'meter', 428, 264, 10, '#e6e6e6')

  if (robot.complete) g.drawImage(robot, 14, 174)
  if (d.distance === NONE || d.distance > RANGE) return
  const left = Math.floor(X0 + d.distance * 0.15)
  if (left - 1 - X0 >= 16) distanceArrow(g, left - 1)
  disc(g, left + 20, 227, 20, '#808080')
  if (d.velocity) velocityArrow(g, left + 49, d.velocity)
}

export const distance: DeviceDef = { type: 'distance', name: 'Distance', icon: iconUrl, defaults, draw, tick, Editor }
