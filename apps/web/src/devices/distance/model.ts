import type { DeviceData } from '../registry.ts'

// Distance Sensor. Lecturas (lo que ve el programa y la pantalla del Brain): distance (mm; 9999 = sin objeto), size (0..400),
// velocity (m/s; positiva = el objeto se acerca) y confidence (0..63). En modo 'fixed' las define el usuario; en 'playground'
// salen de una escena 2D: un robot (con el sensor mirando hacia delante) y una bola que se puede mover y lanzar.
export type Mode = 'fixed' | 'playground'
export type Dist = {
  mode: Mode
  distance: number
  size: number
  velocity: number
  confidence: number
  ballSize: number // tamaño de la bola (0..400) = el que reporta el sensor cuando la ve
  robot: { x: number; y: number; a: number } // m, m, rad (0 = hacia +x)
  ball: { x: number; y: number; vx: number; vy: number } // m, m, m/s
  last: number | null // distancia del tick anterior (mm), para derivar la velocidad
}

export const NONE = 9999
export const RANGE = 2000 // mm
export const WORLD = { w: 3, h: 2.4 } // m
export const FOV = 15 * Math.PI / 180 // semiángulo del cono
// shortcut: radio de la bola y umbrales de Small/Medium/Large inventados (VEX solo documenta ~75 para una cartulina de 18x30"); ajustar con datos reales
export const ballRadius = (size: number) => 0.03 + (size / 400) * 0.17
export const sizeName = (size: number) => (size <= 0 ? '--' : size < 40 ? 'Small' : size < 120 ? 'Medium' : 'Large')

export const defaults: DeviceData = {
  mode: 'fixed', distance: 500, size: 75, velocity: 0, confidence: 63, ballSize: 75,
  robot: { x: 0.4, y: 1.2, a: 0 }, ball: { x: 1.4, y: 1.2, vx: 0, vy: 0 }, last: null,
} satisfies Dist

const FRICTION = 0.5 // m/s²
const BOUNCE = 0.7
const r4 = (v: number) => Math.round(v * 1e4) / 1e4
const r2 = (v: number) => Math.round(v * 100) / 100

// Lo que mediría el sensor con la bola en su sitio: distancia a su superficie si cae dentro del cono y del alcance
export function sense(d: Dist) {
  const { robot: R, ball: B } = d, r = ballRadius(d.ballSize)
  const dx = B.x - R.x, dy = B.y - R.y
  const along = dx * Math.cos(R.a) + dy * Math.sin(R.a), lat = Math.abs(-dx * Math.sin(R.a) + dy * Math.cos(R.a))
  const mm = Math.max(0, Math.round((Math.hypot(dx, dy) - r) * 1000))
  const seen = along > 0 && lat - r <= along * Math.tan(FOV) && mm <= RANGE
  return seen ? mm : NONE
}

// Un paso de la escena: mueve la bola (rozamiento y rebote en las paredes) y recalcula las lecturas
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as Dist
  if (d.mode !== 'playground') return null
  let { x, y, vx, vy } = d.ball
  const r = ballRadius(d.ballSize)
  const sp = Math.hypot(vx, vy)
  if (sp) {
    x += vx * dt; y += vy * dt
    const k = Math.max(0, sp - FRICTION * dt) / sp
    vx *= k; vy *= k
    if (x < r) { x = r; vx = Math.abs(vx) * BOUNCE } else if (x > WORLD.w - r) { x = WORLD.w - r; vx = -Math.abs(vx) * BOUNCE }
    if (y < r) { y = r; vy = Math.abs(vy) * BOUNCE } else if (y > WORLD.h - r) { y = WORLD.h - r; vy = -Math.abs(vy) * BOUNCE }
    if (Math.hypot(vx, vy) < 0.02) vx = vy = 0
  }
  const ball = { x: r4(x), y: r4(y), vx: r4(vx), vy: r4(vy) }
  const distance = sense({ ...d, ball })
  const seen = distance !== NONE
  const raw_v = seen && d.last !== null ? Math.max(-10, Math.min(10, (d.last - distance) / dt / 1000)) : 0
  let velocity = seen ? r2(0.5 * d.velocity + 0.5 * raw_v) : 0
  if (Math.abs(velocity) < 0.01) velocity = 0
  const size = seen ? d.ballSize : 0, confidence = !seen ? 0 : distance > 200 ? 63 : 10
  const last = seen ? distance : null
  const same = ball.x === d.ball.x && ball.y === d.ball.y && ball.vx === d.ball.vx && ball.vy === d.ball.vy &&
    distance === d.distance && size === d.size && velocity === d.velocity && confidence === d.confidence && last === d.last
  return same ? null : { ball, distance, size, velocity, confidence, last }
}
