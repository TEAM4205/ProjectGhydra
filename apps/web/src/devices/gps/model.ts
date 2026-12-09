import type { DeviceData } from '../registry.ts'

// GPS Sensor. `status` es lo que reporta (X, Y en metros respecto al centro de la pista; heading en grados, positivo en sentido
// horario desde +Y). En modo 'fixed' el usuario escribe todos los valores; en 'playground' `pose` es el robot en una pista vacía
// de 12x12 ft que se mueve, se empuja o se conduce con las flechas, y de ella salen status, yaw, gyro y accel.
export type Mode = 'fixed' | 'playground'
type V3 = { x: number; y: number; z: number }
export type Gps = {
  mode: Mode
  status: { x: number; y: number; h: number }
  pose: { x: number; y: number; h: number; vx: number; vy: number }
  offset: { x: number; y: number } // m, del centro de giro al sensor
  error: number // m (RMS)
  pitch: number; roll: number; yaw: number // grados
  accel: V3 // g
  gyro: V3 // °/s
}

export const HALF = 1.8288 // m: media pista (12 ft)
export const LIMIT = HALF - 0.18 // el centro del robot no sale de la pista
export const FOV = 35 // semiángulo del cono de la cámara, grados
export const defaults: DeviceData = {
  mode: 'fixed', status: { x: 0, y: 0, h: 0 }, pose: { x: 0, y: 0, h: 0, vx: 0, vy: 0 }, offset: { x: 0, y: 0 }, error: 0.02,
  pitch: 0, roll: 0, yaw: 0, accel: { x: 0, y: 0, z: 1 }, gyro: { x: 0, y: 0, z: 0 },
} satisfies Gps

// Estado de las flechas: lo escribe el editor (con el lienzo enfocado) y lo lee el reloj. f: +1 adelante / −1 atrás, t: +1 horario / −1 antihorario
export const drive = { f: 0, t: 0 }

const SPEED = 1.2 // m/s
const TURN = 90 // °/s
const FRICTION = 1.5 // m/s²
export const wrap = (h: number) => { const w = ((((h + 180) % 360) + 360) % 360) - 180; return w === -180 ? 180 : w }
const rad = Math.PI / 180
const r3 = (v: number) => Math.round(v * 1000) / 1000
const r2 = (v: number) => Math.round(v * 100) / 100
// shortcut: acelerómetro y giroscopio sintéticos (signos y ejes sin contrastar con un GPS real), solo para que el programa vea algo coherente
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as Gps
  if (d.mode !== 'playground') return null
  const p = d.pose
  let { x, y, h, vx, vy } = p
  const fx = Math.sin(h * rad), fy = Math.cos(h * rad)
  if (drive.f) { const k = Math.min(1, 6 * dt); vx += (drive.f * SPEED * fx - vx) * k; vy += (drive.f * SPEED * fy - vy) * k }
  else { const sp = Math.hypot(vx, vy), k = sp ? Math.max(0, sp - FRICTION * dt) / sp : 0; vx *= k; vy *= k }
  h = wrap(h + drive.t * TURN * dt)
  x += vx * dt; y += vy * dt
  if (Math.abs(x) > LIMIT) { x = Math.sign(x) * LIMIT; vx = 0 }
  if (Math.abs(y) > LIMIT) { y = Math.sign(y) * LIMIT; vy = 0 }
  if (Math.hypot(vx, vy) < 0.01) vx = vy = 0
  const pose = { x: r3(x), y: r3(y), h: r2(h), vx: r3(vx), vy: r3(vy) }
  const status = { x: pose.x, y: pose.y, h: pose.h }
  const ax = (pose.vx - p.vx) / dt, ay = (pose.vy - p.vy) / dt, hr = pose.h * rad
  const accel = {
    x: r3((ax * Math.sin(hr) + ay * Math.cos(hr)) / 9.81 + Math.sin(d.pitch * rad)),
    y: r3((ax * Math.cos(hr) - ay * Math.sin(hr)) / 9.81 + Math.sin(d.roll * rad)),
    z: r3(Math.cos(d.pitch * rad) * Math.cos(d.roll * rad)),
  }
  const gyro = { x: 0, y: 0, z: r2(-wrap(pose.h - p.h) / dt) }
  const next = { pose, status, yaw: pose.h, accel, gyro }
  const same = JSON.stringify(next) === JSON.stringify({ pose: d.pose, status: d.status, yaw: d.yaw, accel: d.accel, gyro: d.gyro })
  return same ? null : next
}
