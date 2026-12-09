import type { DeviceData } from '../registry.ts'
import { drive } from '../gps/model.ts'

// Inertial Sensor (IMU). Ejes de VEX: X adelante, Y a la derecha, Z abajo (por eso en reposo y a nivel el acelerómetro da Z = −1 g
// y un giro horario es positivo). Lecturas (lo que ve el programa y la pantalla): gyro, accel, pitch, roll, heading (0..360) y
// rotation (sin límite). En modo 'fixed' el usuario las escribe; en 'playground' salen de la actitud real `att` más el error del
// sensor: deriva del giroscopio (fijada al calibrar) y un pequeño error de escala.
export type V3 = { x: number; y: number; z: number }
export type Mode = 'fixed' | 'playground'
export type Play = 'giro' | 'inclinacion' | 'libre' | 'traslacion'
export type Att = { yaw: number; pitch: number; roll: number } // grados; yaw sin acotar
export type Imu = {
  mode: Mode; play: Play
  att: Att; prev: Att | null; w: number // w: velocidad de giro libre (°/s) de la escena 'giro'
  gyro: V3; accel: V3; pitch: number; roll: number; heading: number; rotation: number
  orientation: string // get_physical_orientation: solo dato, no cambia las lecturas
  cal: { left: number; kind: 'auto' | 'manual'; sum: number; n: number }
  bias: number; scale: number; err: number; calYaw: number; tareYaw: number
  radius: number // m, distancia del sensor al eje de giro (fuerzas centrípeta y tangencial)
  pos: { x: number; y: number; vx: number; vy: number; held: boolean } // escena 'traslacion' (m, m/s)
  kin: { px: number; py: number; vx: number; vy: number; wx: number; wy: number; om: number; al: number } // estado para derivar la aceleración
}

export const CAL_TIME = 2 // s (la documentación de VEX pide al menos 2 s quieto)
export const ORIENTATIONS = ['Z arriba', 'Z abajo', 'X arriba', 'X abajo', 'Y arriba', 'Y abajo']
export const defaults: DeviceData = {
  mode: 'fixed', play: 'giro', att: { yaw: 0, pitch: 0, roll: 0 }, prev: null, w: 0,
  gyro: { x: 0, y: 0, z: 0 }, accel: { x: 0, y: 0, z: -1 }, pitch: 0, roll: 0, heading: 0, rotation: 0,
  orientation: ORIENTATIONS[0], cal: { left: 0, kind: 'auto', sum: 0, n: 0 },
  // 0,3 °/min: dentro de lo que los usuarios consideran normal (0,2–0,6 °/min)
  bias: 0.005, scale: -0.001, err: 0, calYaw: 0, tareYaw: 0,
  radius: 0.15, pos: { x: 0, y: 0, vx: 0, vy: 0, held: false }, kin: { px: 0, py: 0, vx: 0, vy: 0, wx: 0, wy: 0, om: 0, al: 0 },
} satisfies Imu

const rad = Math.PI / 180
export const wrap = (a: number) => { const w = ((((a + 180) % 360) + 360) % 360) - 180; return w === -180 ? 180 : w }
const mod360 = (a: number) => ((a % 360) + 360) % 360
export const baseYaw = (d: Imu) => d.calYaw / (1 + d.scale) // yaw real en el momento de calibrar (el 0 de heading)
export const PAD = 1, PUCK = 0.09 // mitad de la pista y del robot (m) en 'traslacion'
const G = 9.81
const lp = (a: number, b: number, k: number) => a + (b - a) * k
const lim = (v: number, m: number) => Math.min(m, Math.max(-m, v))
const rnd = (v: number, n: number) => Math.round(v * 10 ** n) / 10 ** n

export const calibrate = (d: Imu): DeviceData | null => (d.cal.left > 0 ? null : { cal: { left: CAL_TIME, kind: 'manual', sum: 0, n: 0 } })
export const statusText = (d: Imu) => (d.cal.left > 0 ? 'Calibrating...' : d.cal.kind === 'auto' ? 'Auto Calibrated' : 'Calibrated')

// Matriz cuerpo→mundo (NED) de la actitud ZYX
export function matrix({ yaw, pitch, roll }: Att) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw * rad), Math.sin(yaw * rad), Math.cos(pitch * rad), Math.sin(pitch * rad), Math.cos(roll * rad), Math.sin(roll * rad)]
  return [[cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr], [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr], [-sp, cp * sr, cp * cr]]
}
// Actitud a partir de una matriz; el yaw se acerca al anterior para no dar saltos de 360°
export function attitude(R: number[][], prevYaw: number): Att {
  const pitch = Math.asin(Math.max(-1, Math.min(1, -R[2][0]))) / rad
  const roll = Math.atan2(R[2][1], R[2][2]) / rad
  const yaw = Math.abs(R[2][0]) > 0.9999 ? prevYaw : Math.atan2(R[1][0], R[0][0]) / rad
  return { yaw: prevYaw + wrap(yaw - prevYaw), pitch, roll }
}
export function quaternion({ yaw, pitch, roll }: Att) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw * rad / 2), Math.sin(yaw * rad / 2), Math.cos(pitch * rad / 2), Math.sin(pitch * rad / 2), Math.cos(roll * rad / 2), Math.sin(roll * rad / 2)]
  return { w: cr * cp * cy + sr * sp * sy, x: sr * cp * cy - cr * sp * sy, y: cr * sp * cy + sr * cp * sy, z: cr * cp * sy - sr * sp * cy }
}

// Un paso: escena (giro libre y flechas), calibración (cuenta 2 s y fija la deriva según cuánto se movió) y lecturas con error
// shortcut: sin ruido aleatorio en el giroscopio (solo la deriva y el error de escala), para no reescribir los datos 20 veces por segundo
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as Imu
  const play = d.mode === 'playground'
  let { att, w } = d, { bias, err, calYaw, tareYaw, cal } = d
  if (play && d.play === 'giro') {
    w = drive.t ? w + (drive.t * 180 - w) * Math.min(1, 6 * dt) : Math.abs(w) < 0.5 ? 0 : w * Math.exp(-0.9 * dt)
    if (w) att = { ...att, yaw: att.yaw + w * dt }
  }
  // Aceleración dinámica (m/s², ejes del mundo) que se suma a la gravedad: el acelerómetro mide fuerza específica
  let { pos, kin } = { pos: d.pos ?? (defaults.pos as Imu['pos']), kin: d.kin ?? (defaults.kin as Imu['kin']) }
  const radius = d.radius ?? 0.15
  let wx = 0, wy = 0
  if (play && d.play === 'traslacion') {
    let { x, y, vx, vy } = pos
    if (!pos.held) {
      const s = Math.hypot(vx, vy), k = s ? Math.max(0, s - 1.2 * dt) / s : 0 // rozamiento: 1,2 m/s²
      vx *= k; vy *= k; if (Math.hypot(vx, vy) < 0.01) vx = vy = 0
      x += vx * dt; y += vy * dt
      const L = PAD - PUCK
      if (Math.abs(x) > L) { x = Math.sign(x) * L; vx = -vx * 0.5 } // rebote en las paredes
      if (Math.abs(y) > L) { y = Math.sign(y) * L; vy = -vy * 0.5 }
      pos = { ...pos, x: rnd(x, 4), y: rnd(y, 4), vx: rnd(vx, 4), vy: rnd(vy, 4) }
    }
    // velocidad medida por diferencia de posición (vale igual si se arrastra con el ratón) y su derivada
    const mvx = (pos.x - kin.px) / dt, mvy = (pos.y - kin.py) / dt
    wx = lim(lp(kin.wx, (mvx - kin.vx) / dt, 0.35), 80); wy = lim(lp(kin.wy, (mvy - kin.vy) / dt, 0.35), 80)
    kin = { ...kin, px: pos.x, py: pos.y, vx: rnd(mvx, 4), vy: rnd(mvy, 4), wx: rnd(wx, 4), wy: rnd(wy, 4) }
  } else kin = { ...kin, px: pos.x, py: pos.y, vx: 0, vy: 0, wx: 0, wy: 0 }
  const prev = d.prev ?? att
  const [ry, rp, rr] = [(att.yaw - prev.yaw) / dt, wrap(att.pitch - prev.pitch) / dt, wrap(att.roll - prev.roll) / dt]
  const [sp, cp, sr, cr] = [Math.sin(att.pitch * rad), Math.cos(att.pitch * rad), Math.sin(att.roll * rad), Math.cos(att.roll * rad)]
  const rates = { x: rr - ry * sp, y: rp * cr + ry * sr * cp, z: -rp * sr + ry * cr * cp } // velocidad angular en ejes del sensor
  const scale = d.scale
  // Giro con el sensor a `radius` del eje: centrípeta (hacia el eje, -X) y tangencial (+Y si el giro se acelera en horario)
  const om = ry * rad, al = lim(lp(kin.al, (om - kin.om) / dt, 0.35), 400)
  kin = { ...kin, om: rnd(om, 4), al: rnd(al, 4) }
  const psi = (att.yaw - baseYaw(d)) * rad, fwd = wx * Math.sin(psi) + wy * Math.cos(psi), right = wx * Math.cos(psi) - wy * Math.sin(psi)
  const ax = (-om * om * radius + fwd) / G, ay = (al * radius + right) / G
  let heading = d.heading, rotation = d.rotation
  if (cal.left > 0) {
    cal = { ...cal, left: cal.left - dt, sum: cal.sum + Math.abs(rates.x) + Math.abs(rates.y) + Math.abs(rates.z), n: cal.n + 1 }
    if (cal.left <= 0) {
      // Calibración terminada: quieto → deriva normal; si se movió, la deriva crece con el movimiento medio
      const move = Math.min(1, cal.sum / Math.max(1, cal.n) / 30)
      bias = (Math.random() < 0.5 ? -1 : 1) * (0.003 + 0.007 * Math.random() + 0.4 * move * (0.4 + 0.6 * Math.random()))
      err = 0; calYaw = tareYaw = att.yaw * (1 + scale)
      cal = { ...cal, left: 0 }
      heading = 0; rotation = 0
    }
  }
  if (!play) return cal === d.cal ? null : { cal, bias, err, calYaw, tareYaw, heading, rotation }
  err = rnd(err + bias * dt, 6)
  const m = att.yaw * (1 + scale) + err
  heading = rnd(mod360(m - calYaw), 3); rotation = rnd(m - tareYaw, 3)
  const next = {
    att, w: rnd(w, 3), prev: att, cal, bias, err, calYaw, tareYaw, heading, rotation,
    pitch: rnd(att.pitch, 3), roll: rnd(att.roll, 3),
    gyro: { x: rnd(rates.x, 2), y: rnd(rates.y, 2), z: rnd(rates.z + bias, 2) },
    accel: { x: rnd(sp + ax, 3), y: rnd(-cp * sr + ay, 3), z: rnd(-cp * cr, 3) },
    pos, kin,
  }
  const cur = { att: d.att, w: d.w, prev: d.prev, cal: d.cal, bias: d.bias, err: d.err, calYaw: d.calYaw, tareYaw: d.tareYaw, heading: d.heading, rotation: d.rotation, pitch: d.pitch, roll: d.roll, gyro: d.gyro, accel: d.accel, pos: d.pos, kin: d.kin }
  return JSON.stringify(next) === JSON.stringify(cur) ? null : next
}
