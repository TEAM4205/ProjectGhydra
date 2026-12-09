import type { DeviceData } from '../registry.ts'

// V5 Smart Motor (11W y 5.5W). Todo se simula en el rotor (antes del cartucho) y se convierte:
// - al eje de salida real con el cartucho MONTADO (`cart`),
// - a lo que reporta el motor con el gearset CONFIGURADO (`gearset`, el que cambia el Brain o set_gearing).
// Si no coinciden, las lecturas (vueltas, grados, rpm) salen escaladas, como en un V5 real mal configurado.
export type Cart = 'red' | 'green' | 'blue'
export type Units = 'degrees' | 'rotations' | 'counts'
export type Brake = 'coast' | 'brake' | 'hold'
export type View = 'rueda' | 'vueltas' | 'engranajes' | 'pista' | 'curvas' | 'graficas'
export type Kind = '11W' | '5.5W'
export type Cmd = { kind: 'brake' | 'voltage' | 'velocity' | 'absolute'; mv: number; rpm: number; target: number; vmax: number }
export type Motor = {
  mode: 'fixed' | 'playground'; view: View; kind: Kind
  cart: Cart; gearset: Cart; reversed: boolean; units: Units; brake: Brake; ilim: number; vlim: number
  cmd: Cmd; holdAt: number
  load: { inertia: number; friction: number; locked: boolean; teeth: [number, number] } // inercia kg·m² y fricción N·m en el eje de salida
  // estado físico
  rot: number; wr: number; integ: number; zero: number; track0: number; t: number; temp: number
  // lecturas (lo que devuelve la API)
  deg: number; velocity: number; current: number; voltage: number; torque: number; power: number; mech: number; efficiency: number
  temperature: number; raw: number; stamp: number; faults: number; flags: number; direction: number; limited: boolean; level: number
}

export const RATIO: Record<Cart, number> = { red: 36, green: 18, blue: 6 }
export const CART_NAME: Record<Cart, string> = { red: '36:1', green: '18:1', blue: '6:1' }
export const CART_COLOR: Record<Cart, string> = { red: '#d0262e', green: '#00943a', blue: '#0078c8' }
export const rated = (c: Cart) => 3600 / RATIO[c] // 100 / 200 / 600 rpm
export const ticksPerRev = (c: Cart) => 50 * RATIO[c] // 1800 / 900 / 300 (doc. de VEX); 50 cuentas por vuelta del rotor
export const nextCart: Record<Cart, Cart> = { blue: 'green', green: 'red', red: 'blue' } // el Brain alterna azul → verde → rojo

// Datos de VEX: 11W = 11 W y 2,1 N·m de calado con 36:1; 5.5W = 200 rpm fijas, 0,5 N·m y 5,5 W.
// shortcut: límite de corriente del 5.5W (1,8 A) no confirmado en la documentación; cambiarlo aquí si aparece el dato
export const SPEC: Record<Kind, { imax: number; tstall: number; j: number; pmax: number }> = {
  '11W': { imax: 2500, tstall: 2.1, j: 0.0148 / 36 ** 2, pmax: 11 }, // tstall en el eje con 36:1; j: inercia del rotor (kg·m²)
  '5.5W': { imax: 1800, tstall: 0.5, j: 0.00147 / 18 ** 2, pmax: 5.5 }, // tstall en su eje (200 rpm)
}
// Gráficas del Brain: la recta de par sin límite corta el eje al 127,5 % de las rpm nominales y el límite de corriente
// deja el par de calado en el 63,7 % de esa recta
export const FREE = 1.275
export const RAW = 1 / 0.637
export const AMBIENT = 25
// Niveles térmicos de VEX: 1 = 50 %, 2 = 25 %, 3 = 12,5 %, 4 = 0 % de corriente.
// shortcut: los umbrales (55/60/65/70 °C) son supuestos; la documentación no los da
export const LEVELS = [55, 60, 65, 70]
const LEVEL_K = [1, 0.5, 0.25, 0.125, 0]
export const FAULT = { overTemp: 1, driver: 2, overCurrent: 4, drvOverCurrent: 8 }
export const FLAG = { busy: 1, zeroVelocity: 2, zeroPosition: 4 }

export const cartRatio = (d: Pick<Motor, 'kind' | 'cart'>) => (d.kind === '5.5W' ? 18 : RATIO[d.cart])
const rotorFree = 1.275 * 3600 // rpm del rotor a 12 V sin carga
const rad = (rpm: number) => (rpm * 2 * Math.PI) / 60
// Constantes eléctricas del rotor: par = Kt·I, tensión = I·R + Ke·ω
export function electric(kind: Kind) {
  const s = SPEC[kind], tl = s.tstall / (kind === '5.5W' ? 18 : 36) // par limitado en el rotor
  const kt = tl / (s.imax / 1000), traw = tl * RAW
  return { kt, traw, r: (12 * kt) / traw, ke: 12 / rad(rotorFree), tl }
}
export const levelOf = (temp: number) => LEVELS.filter((l) => temp >= l).length
export const WHEEL = Math.PI * 0.1016 // rueda de 4" (m por vuelta) en la vista Pista
export const TRACK = 1.6 // m desde el centro hasta la pared en la vista Pista

export const defaults = (kind: Kind): DeviceData => ({
  mode: 'playground', view: 'rueda', kind, cart: 'green', gearset: 'green', reversed: false, units: 'degrees', brake: 'coast',
  ilim: SPEC[kind].imax, vlim: 12000,
  cmd: { kind: 'brake', mv: 0, rpm: 0, target: 0, vmax: 200 }, holdAt: 0,
  load: { inertia: 0, friction: 0.02, locked: false, teeth: [12, 36] },
  rot: 0, wr: 0, integ: 0, zero: 0, track0: 0, t: 0, temp: AMBIENT,
  deg: 0, velocity: 0, current: 0, voltage: 0, torque: 0, power: 0, mech: 0, efficiency: 0,
  temperature: AMBIENT, raw: 0, stamp: 0, faults: 0, flags: FLAG.zeroVelocity | FLAG.zeroPosition, direction: 1, limited: false, level: 0,
} satisfies Motor)

const r = (v: number, n: number) => Math.round(v * 10 ** n) / 10 ** n
const sgnOf = (d: Motor) => (d.reversed ? -1 : 1)
// Posición reportada (grados del gearset configurado) a partir de las vueltas del rotor, y al revés
export const degOf = (d: Motor, rot: number) => (sgnOf(d) * (rot - d.zero) * 360) / RATIO[d.gearset]
export const rotOf = (d: Motor, deg: number) => (sgnOf(d) * deg * RATIO[d.gearset]) / 360 + d.zero
// Posición en las unidades del encoder (get_position)
export function inUnits(d: Motor, deg = d.deg) {
  return d.units === 'degrees' ? deg : d.units === 'rotations' ? deg / 360 : (deg / 360) * ticksPerRev(d.gearset)
}
export const fromUnits = (d: Motor, v: number) => (d.units === 'degrees' ? v : d.units === 'rotations' ? v * 360 : (v / ticksPerRev(d.gearset)) * 360)
export const UNIT: Record<Units, string> = { degrees: '°', rotations: 'rev', counts: 'ticks' }

// Comandos (lo que haría el programa con la API de PROS); devuelven el parche de datos
export const cmd = {
  voltage: (d: Motor, mv: number) => ({ cmd: { ...d.cmd, kind: 'voltage', mv: Math.max(-12000, Math.min(12000, mv)) } }),
  velocity: (d: Motor, rpm: number) => ({ cmd: { ...d.cmd, kind: 'velocity', rpm: Math.max(-rated(d.gearset), Math.min(rated(d.gearset), rpm)) } }),
  absolute: (d: Motor, target: number, vmax: number) => ({ cmd: { ...d.cmd, kind: 'absolute', target, vmax: Math.abs(vmax) } }),
  brake: (d: Motor) => ({ cmd: { ...d.cmd, kind: 'brake' }, holdAt: d.deg }),
  tare: (d: Motor) => ({ zero: d.rot, deg: 0, holdAt: d.cmd.kind === 'brake' ? 0 : d.holdAt }),
}

// Lecturas coherentes a partir de un estado: par (salida) y rpm reportadas → corriente, tensión, potencia, eficiencia, banderas
function readings(d: Motor, tOut: number, wrRotor: number, I: number, V: number, limited: boolean) {
  const deg = degOf(d, d.rot), velocity = (sgnOf(d) * wrRotor) / RATIO[d.gearset]
  const mech = Math.abs(tOut * rad(wrRotor / cartRatio(d))), elec = Math.abs(V * I)
  const level = levelOf(d.temp)
  return {
    deg: r(deg, 3), velocity: r(velocity, 2), current: Math.round(Math.abs(I) * 1000), voltage: Math.round(V * 1000 * sgnOf(d)),
    torque: r(tOut * sgnOf(d), 3), power: r(elec, 2), mech: r(mech, 2), efficiency: elec > 0.01 ? Math.round(Math.min(100, (100 * mech) / elec)) : 0,
    temperature: r(d.temp, 1), raw: Math.round(d.rot * 50), stamp: Math.round(d.t), level, limited,
    faults: (level ? FAULT.overTemp : 0) | (limited ? FAULT.overCurrent : 0),
    flags: (Math.abs(velocity) < 0.5 ? FLAG.zeroVelocity : 0) | (Math.abs(deg) < 0.5 ? FLAG.zeroPosition : 0),
    direction: velocity < -0.5 ? -1 : 1,
  }
}

// Modo fijo: el usuario pone posición, velocidad, par y temperatura; el resto se deduce del modelo eléctrico
export function fixed(d: Motor, patch: Partial<Motor>): DeviceData {
  const n = { ...d, ...patch }
  const e = electric(n.kind), ratio = cartRatio(n)
  n.rot = rotOf(n, n.deg); n.temp = n.temperature
  const wr = (sgnOf(n) * n.velocity * RATIO[n.gearset]), tr = (sgnOf(n) * n.torque) / ratio
  const I = tr / e.kt, V = I * e.r + e.ke * rad(wr)
  const lim = (Math.min(n.ilim, SPEC[n.kind].imax) / 1000) * LEVEL_K[levelOf(n.temp)]
  return { ...patch, rot: n.rot, temp: n.temp, ...readings(n, n.torque * sgnOf(n), wr, I, V, Math.abs(I) > lim + 1e-6), deg: n.deg, velocity: n.velocity, torque: n.torque, temperature: n.temperature }
}

// Un paso de 50 ms: control interno del motor (10 ms en el real; aquí 2 ms) + dinámica + temperatura
export function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d0 = raw as unknown as Motor
  if (d0.mode !== 'playground') return null
  const d = { ...d0 }, e = electric(d.kind), s = SPEC[d.kind], ratio = cartRatio(d), gs = RATIO[d.gearset], sg = sgnOf(d)
  const pista = d.view === 'pista'
  const J = s.j + (d.load.inertia + (pista ? 2 * 0.0508 ** 2 : 0)) / ratio ** 2
  const fr = d.load.friction / ratio
  const H = 0.002, n = Math.round(dt / H)
  let I = 0, V = 0, T = 0, limited = false
  for (let k = 0; k < n; k++) {
    const deg = degOf(d, d.rot), c = d.cmd
    // Velocidad objetivo (rpm reportadas) para los modos con lazo cerrado
    let vt: number | null = null, coast = false, mv = 0
    if (c.kind === 'voltage') mv = sg * c.mv
    else if (c.kind === 'velocity') vt = c.rpm
    else if (c.kind === 'absolute' || (c.kind === 'brake' && d.brake === 'hold')) {
      const err = (c.kind === 'absolute' ? c.target : d.holdAt) - deg, vmax = c.kind === 'absolute' ? Math.min(c.vmax, rated(d.gearset)) : rated(d.gearset)
      // perfil: frena a tiempo (con la mitad de la deceleración que permite el par límite, y como mucho 5 veces las rpm
      // nominales por segundo) y se acerca lineal al final
      const a = Math.min(5 * rated(d.gearset), (0.5 * Math.max(0, e.tl - fr) / J) * 60 / (2 * Math.PI) / gs), v = Math.min(vmax, Math.sqrt((2 * a * Math.abs(err)) / 6), Math.abs(err))
      vt = Math.sign(err) * v
    } else if (d.brake === 'coast') coast = true
    if (vt !== null) {
      // PI en rpm del rotor con prealimentación
      const wt = sg * vt * gs, er = wt - d.wr
      const integ = Math.max(-rotorFree, Math.min(rotorFree, d.integ + 15 * er * H))
      mv = (12000 * (wt + 3 * er + integ)) / rotorFree
      // anti-windup: solo integra si ni la tensión ni la corriente están saturadas
      const sat = Math.abs(mv) >= Math.min(12000, d.vlim) || Math.abs((e.traw * (mv / 12000 - d.wr / rotorFree)) / e.kt) > (Math.min(d.ilim, s.imax) / 1000) * LEVEL_K[levelOf(d.temp)]
      if (!sat || Math.abs(integ) < Math.abs(d.integ)) d.integ = integ
    } else d.integ = 0
    mv = Math.max(-Math.min(12000, d.vlim), Math.min(Math.min(12000, d.vlim), mv))
    // Par del rotor según la tensión (freno 'brake' = 0 V: el motor en cortocircuito frena con su fuerza contraelectromotriz)
    const lim = (Math.min(d.ilim, s.imax) / 1000) * LEVEL_K[levelOf(d.temp)]
    if (coast) { I = 0; T = 0; limited = false }
    else {
      T = e.traw * (mv / 12000 - d.wr / rotorFree)
      I = T / e.kt
      limited = Math.abs(I) > lim
      if (limited) { I = Math.sign(I) * lim; T = e.kt * I }
    }
    V = coast ? 0 : I * e.r + e.ke * rad(d.wr)
    // Dinámica con fricción seca (si está parado y el par no la vence, no se mueve)
    if (d.load.locked) d.wr = 0
    else {
      const f = d.wr ? -Math.sign(d.wr) * fr : -Math.sign(T) * Math.min(Math.abs(T), fr)
      const w2 = d.wr + (((T + f - 1e-6 * d.wr) / J) * H * 60) / (2 * Math.PI)
      d.wr = d.wr && Math.sign(w2) !== Math.sign(d.wr) && Math.abs(T) <= fr ? 0 : w2
    }
    d.rot += (d.wr / 60) * H
    // Pista: la rueda de 4" mueve el robot; contra la pared el eje queda bloqueado
    if (pista) {
      const x = ((d.rot - d.track0) / ratio) * WHEEL
      if (Math.abs(x) > TRACK) { d.rot = d.track0 + (Math.sign(x) * TRACK * ratio) / WHEEL; if (Math.sign(d.wr) === Math.sign(x)) d.wr = 0 }
    }
    // Temperatura: calor I²R con capacidad térmica de 38 J/°C y enfriamiento de 300 s
    d.temp += ((I * I * e.r) / 38 - (d.temp - AMBIENT) / 300) * H
    d.t += H * 1000
  }
  if (Math.abs(d.wr) < 0.05 && d.cmd.kind === 'brake' && d.brake !== 'hold') d.wr = 0
  if (Math.abs(d.temp - AMBIENT) < 0.01) d.temp = AMBIENT
  const next = { rot: r(d.rot, 6), wr: r(d.wr, 3), integ: r(d.integ, 3), temp: r(d.temp, 4), t: d.t, ...readings({ ...d, rot: r(d.rot, 6) }, T * ratio, d.wr, I, V, limited) }
  // Quieto y frío: no reescribe los datos (salvo el reloj, que no hace falta)
  const keys = Object.keys(next).filter((k) => k !== 't' && k !== 'stamp') as (keyof typeof next)[]
  return keys.every((k) => next[k] === (d0 as unknown as Record<string, unknown>)[k]) ? null : next
}

// Cambio de configuración (gearset, invertido): el eje no se mueve, pero cambian las lecturas reportadas
export function reconfig(d: Motor, patch: Partial<Motor>): DeviceData {
  const n = { ...d, ...patch }, k = (sgnOf(n) * sgnOf(d) * RATIO[d.gearset]) / RATIO[n.gearset]
  const p = { ...patch, deg: r(degOf(n, d.rot), 3), velocity: r(d.velocity * k, 2), torque: r(d.torque * sgnOf(n) * sgnOf(d), 3) }
  return d.mode === 'fixed' ? fixed(d, p) : p
}
