import type { DeviceData, DeviceDef } from '../registry.ts'
import { disc, line, rect, text } from '../../brain/gfx.ts'
import icon11 from './icon11.png'
import icon55 from './icon55.png'
import { Editor } from './Editor.tsx'
import { CART_COLOR, CART_NAME, cmd, defaults, electric, fixed, nextCart, RATIO, rated, reconfig, tick, type Motor } from './model.ts'

const SEP = '#999999', LABEL = '#f4f4f4', SMALL = '#dddddd', GRID = '#343434', AXIS = '#666767', GREEN = '#01af41', DOT = '#0099cc'

// Gráficas medidas en la captura: 0 % en x=267, 100 % en x=427 (160 px); potencia: 0 W en y=133,5 y 7,25 px/W;
// par: 0 en y=253,5 y el límite de corriente en y=207 (46,5 px)
const X0 = 267, PX = 160
// Curva blanca de potencia (rpm → W) y borde superior de su zona verde (cada 2 px desde x=272)
const POWER_CURVE: [number, number][] = [[266, 130], [270, 124], [276, 117], [282, 109], [288, 102], [294, 95.5], [300, 89.5], [306, 84.5], [312, 80], [319, 73.5], [325, 69.5], [331, 66.5], [337, 63.5], [343, 60.5], [349, 58.5], [355, 57.5], [361, 56.5], [367, 56.5], [373, 57.5], [379, 59.5], [385, 61.5], [391, 64.5], [397, 67.5], [403, 71.5], [410, 77], [417, 83], [423, 88.5], [429, 94], [435, 100], [441, 105.5], [447, 111], [453, 117], [459, 123.5], [465, 130], [469, 133.5]]
const POWER_GREEN = [125, 123, 121, 119, 117, 115, 112, 110, 108, 106, 104, 102, 100, 97, 95, 93, 91, 89, 87, 84, 81, 79, 77, 75, 74, 72, 71, 70, 68, 67, 66, 65, 64, 63, 63, 62, 61, 60, 60, 59, 58, 58, 57, 57, 57, 57, 57, 57, 57, 58, 58, 59, 59, 60, 60, 61, 62, 63, 64, 64, 65, 67, 68, 69, 70, 71, 72, 74, 75, 77, 78, 80, 81, 83, 85, 86, 88, 90]
const torqueLine = (x: number) => 180 + (73 * (x - 266)) / 204 // la misma recta que se dibuja de (266,180) a (470,253)

// Texto girado 90° (etiquetas del eje Y): la única transformación de esta pantalla, como el bitmap girado del Brain
function vtext(g: CanvasRenderingContext2D, s: string, cy: number, size = 12) {
  g.save(); g.translate(259, cy); g.rotate(-Math.PI / 2); text(g, s, 0, 0, size, SMALL, 'center'); g.restore()
}

function graph(g: CanvasRenderingContext2D, y0: number, y1: number, rows: number[], axisY: number) {
  for (const y of rows) rect(g, 262, y, 206, 1, GRID)
  for (const x of [297, 329, 361, 393, 426, 458]) rect(g, x, y0, 1, y1 - y0, GRID)
  rect(g, 265, y0, 2, axisY - y0 + 2, AXIS)
  rect(g, 265, axisY, 206, 2, AXIS)
}

function draw(g: CanvasRenderingContext2D, { data }: { data: DeviceData }) {
  const d = data as unknown as Motor
  rect(g, 0, 91, 239, 1, SEP); rect(g, 0, 151, 480, 1, SEP); rect(g, 119, 32, 1, 119, SEP); rect(g, 239, 32, 1, 240, SEP)
  text(g, 'Gears', 4, 46, 13, LABEL); text(g, 'Revolutions', 4, 106, 13, LABEL); text(g, 'Degrees', 124, 106, 13, LABEL)
  text(g, 'Power', 244, 46, 13, LABEL); text(g, 'Velocity', 4, 166, 13, LABEL); text(g, 'Torque', 244, 166, 13, LABEL)

  // Cartucho configurado: arco con borde claro y su color
  g.lineCap = 'round'
  for (const [w, c] of [[6, '#e7e7e7'], [3, CART_COLOR[d.gearset]]] as const) {
    g.beginPath(); g.arc(42.2, 68.5, 21.7, Math.PI * (5 / 6), Math.PI * (7 / 6)); g.lineWidth = w; g.strokeStyle = c; g.stroke()
  }
  text(g, CART_NAME[d.gearset], 92, 78, 29, '#fff', 'right')

  // Botones: girar a la izquierda, parar, girar a la derecha
  rect(g, 128, 52, 23, 23, '#00acd7'); rect(g, 168, 52, 23, 23, '#e8e9ea'); rect(g, 208, 52, 23, 23, '#00acd7')
  for (const k of [0, 1]) {
    line(g, 141 + k, 55, 136 + k, 63, '#dff3fa'); line(g, 136 + k, 63, 141 + k, 71, '#dff3fa')
    line(g, 217 + k, 55, 222 + k, 63, '#dff3fa'); line(g, 222 + k, 63, 217 + k, 71, '#dff3fa')
  }

  const rev = d.deg / 360
  text(g, rev.toFixed(3), 106, 140, 29, '#fff', 'right')
  text(g, String(Math.round(d.deg)), 226, 140, 29, '#fff', 'right')

  // Potencia
  graph(g, 50, 133, [61, 79, 97, 115], 133)
  for (let i = 1; i < POWER_CURVE.length; i++) {
    const [a, b] = [POWER_CURVE[i - 1], POWER_CURVE[i]]
    if (a[0] >= 316 && b[0] <= 429) continue // ahí el verde tapa la curva
    for (const k of [0, 1]) line(g, a[0], Math.round(a[1]) + k, b[0], Math.round(b[1]) + k, '#fff') // bajo el verde donde coinciden
  }
  POWER_GREEN.forEach((top, i) => rect(g, 272 + 2 * i, top, i === POWER_GREEN.length - 1 ? 1 : 2, 133 - top, GREEN))
  text(g, d.power.toFixed(1), 438, 58, 24, '#fff', 'right'); text(g, 'W', 452, 58, 24, '#fff')
  vtext(g, '0', 131.5); vtext(g, 'watts', 93.5); vtext(g, '10', 60)

  // Par
  graph(g, 170, 253, [186, 209, 231], 253)
  for (const k of [0, 1]) line(g, 266, 180 + k, 470, 253 + k, '#fff')
  for (let x = 267; x <= 426; x++) { const top = Math.max(207, Math.round(torqueLine(x))); rect(g, x, top, 1, 253 - top, GREEN) }
  text(g, Math.abs(d.torque).toFixed(1), 428, 178, 24, '#fff', 'right'); text(g, 'Nm', 439, 178, 24, '#fff')
  vtext(g, '0', 253.5); vtext(g, 'Nm', 232); vtext(g, '2.0', 205.5)

  for (const y of [147, 267]) {
    // el «%» va más pequeño que la cifra
    text(g, '0', 265, y, 12, SMALL); text(g, '%', 272, y, 9, SMALL); text(g, 'rpm', 344, y - 3, 11, SMALL, 'center')
    text(g, '100', 420, y, 12, SMALL); text(g, '%', 440, y, 9, SMALL)
  }

  // Punto de trabajo: rpm en % del gearset; potencia mecánica (W) y par respecto al límite de corriente
  const pct = Math.min(1.27, Math.abs(d.velocity) / rated(d.gearset))
  const tl = electric(d.kind).tl * (d.kind === '5.5W' ? 18 : RATIO[d.cart])
  const px = Math.round(X0 + pct * PX)
  disc(g, px, Math.max(55, Math.round(129 - d.mech * 7.25)), 5, DOT)
  disc(g, px, Math.max(175, Math.round(250 - (Math.abs(d.torque) / tl) * 46.5)), 5, DOT)

  // Velocidad
  const v = Math.round(d.velocity)
  text(g, String(v === 0 ? 0 : v), 136, 211, 29, '#fff', 'right'); text(g, 'rpm', 145, 211, 26, '#fff')
  rect(g, 30, 236, 180, 15, GREEN)
  const sv = Math.max(-1, Math.min(1, d.velocity / rated(d.gearset)))
  rect(g, 117 + Math.round(sv * 89), 232, 5, 19, '#fff')
  text(g, '-100%', 20, 269, 11, SMALL); text(g, 'rpm', 118, 266, 11, SMALL, 'center'); text(g, '+100%', 181, 269, 11, SMALL)
}

// Botones del Brain: al pulsar, un paso del 10 % de las rpm del gearset; mantenido, tras 1 s repite cada 100 ms.
// Al soltar sigue a esa velocidad. shortcut: paso y ritmo supuestos (no hay medida del Brain real)
const steps = (ms: number) => (ms < 0 ? 0 : 1 + (ms >= 1000 ? Math.floor((ms - 1000) / 100) + 1 : 0))
function hold(id: string, data: DeviceData, ms: number, prev: number): DeviceData | null {
  const d = data as unknown as Motor, n = steps(ms) - steps(prev)
  if (!n || id === 'gears') return null
  if (id === 'stop') return d.mode === 'fixed' ? fixed(d, { velocity: 0 }) : cmd.brake(d)
  const vr = rated(d.gearset), cur = d.mode === 'fixed' ? d.velocity : d.cmd.kind === 'velocity' ? d.cmd.rpm : 0
  const pct = Math.max(-1, Math.min(1, Math.round((cur / vr) * 10) / 10 + (id === 'right' ? 0.1 : -0.1) * n))
  return d.mode === 'fixed' ? fixed(d, { velocity: Math.round(pct * vr * 100) / 100 }) : cmd.velocity(d, pct * vr)
}
// El cartucho se cambia al soltar: azul → verde → rojo (solo cambia cómo se leen las vueltas y rpm)
function press(id: string, data: DeviceData): DeviceData | null {
  if (id !== 'gears') return null
  const d = data as unknown as Motor
  return reconfig(d, { gearset: nextCart[d.gearset] })
}

const tiles = [
  { id: 'gears', x: 0, y: 32, w: 119, h: 59 },
  { id: 'left', x: 120, y: 32, w: 40, h: 59 },
  { id: 'stop', x: 160, y: 32, w: 40, h: 59 },
  { id: 'right', x: 200, y: 32, w: 39, h: 59 },
]
const base = { title: (port: number) => `Motor${port}`, draw, tiles, press, hold, tick, Editor }
export const motor: DeviceDef = { ...base, type: 'motor', name: 'Motor 11W', icon: icon11, defaults: defaults('11W') }
export const motor55: DeviceDef = { ...base, type: 'motor55', name: 'Motor 5.5W', icon: icon55, defaults: defaults('5.5W') }
