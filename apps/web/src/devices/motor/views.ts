// Vistas del playground del motor (lienzo de 360x288). Solo dibujan: el estado sale de los datos del motor.
import { AMBIENT, CART_COLOR, cartRatio, electric, FREE, inUnits, LEVELS, RAW, rated, SPEC, TRACK, UNIT, WHEEL, type Motor, type View } from './model.ts'

export const CW = 360, CH = 288
export type Sample = { t: number; v: number; tv: number | null; i: number; mv: number; temp: number }
type G = CanvasRenderingContext2D
const CYAN = '#43bde0', ORANGE = '#ff9f1a', RED = '#ff4d4d', MUTED = '#777', GREEN = '#01af41'
const rad = Math.PI / 180
// Ángulo físico del eje de salida (grados, sentido horario positivo)
export const shaftDeg = (d: Motor) => ((d.rot - (d.view === 'pista' ? d.track0 : 0)) / cartRatio(d)) * 360
const outRpm = (d: Motor) => (d.wr ?? 0) / cartRatio(d)

function txt(g: G, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 400) {
  g.font = `${weight} ${size}px system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y)
}
// Eje cuadrado del V5 (el "agujero" del motor) en el centro de una pieza que gira
function shaft(g: G, x: number, y: number, ang: number, s = 7) {
  g.save(); g.translate(x, y); g.rotate(ang * rad); g.fillStyle = '#c9c9c9'; g.fillRect(-s, -s, 2 * s, 2 * s); g.restore()
}
function badge(g: G, d: Motor) {
  const lines: [string, string][] = []
  if (d.cmd.kind === 'brake') lines.push([d.brake === 'coast' ? 'COAST · libre' : d.brake === 'brake' ? 'BRAKE · frenado' : 'HOLD · retiene', d.brake === 'hold' ? CYAN : '#bbb'])
  if (d.limited) lines.push(['LIMITANDO CORRIENTE', ORANGE])
  if (d.level) lines.push([`TÉRMICO NIVEL ${d.level}`, RED])
  if (d.load.locked) lines.push(['EJE BLOQUEADO', RED])
  lines.forEach(([s, c], i) => txt(g, s, 8, 18 + i * 15, 11, c, 'left', 700))
}

// ── Rueda: la rueda gira con el eje real y un tacómetro marca las rpm reportadas ───────────────────────
function rueda(g: G, d: Motor) {
  const cx = 180, cy = 150, vr = rated(d.gearset), a0 = -225, span = 270, max = FREE
  const at = (p: number) => (a0 + ((Math.max(-max, Math.min(max, p)) + max) / (2 * max)) * span) * rad
  g.lineWidth = 10; g.lineCap = 'butt'
  g.strokeStyle = '#262626'; g.beginPath(); g.arc(cx, cy, 128, at(-max), at(max)); g.stroke()
  g.strokeStyle = '#3a2a10'; g.beginPath(); g.arc(cx, cy, 128, at(1), at(max)); g.stroke(); g.beginPath(); g.arc(cx, cy, 128, at(-max), at(-1)); g.stroke()
  const p = d.velocity / vr
  g.strokeStyle = p >= 0 ? CYAN : ORANGE; g.beginPath(); g.arc(cx, cy, 128, Math.min(at(0), at(p)), Math.max(at(0), at(p))); g.stroke()
  for (const k of [-1, -0.5, 0, 0.5, 1]) {
    const a = at(k); g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118); g.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110); g.stroke()
    txt(g, `${Math.round(k * vr)}`, cx + Math.cos(a) * 98, cy + Math.sin(a) * 98 + 4, 10, MUTED)
  }
  const tv = d.cmd.kind === 'velocity' ? d.cmd.rpm / vr : null
  if (tv !== null) { const a = at(tv); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, 4, 0, 7); g.fill() }
  // rueda
  const ang = shaftDeg(d), fast = Math.abs(outRpm(d)) > 250
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(cx, cy, 82, 0, 7); g.fill()
  g.strokeStyle = '#3c3c3c'; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, 75, 0, 7); g.stroke()
  g.save(); g.translate(cx, cy); g.rotate(ang * rad)
  g.strokeStyle = fast ? '#5a5a5a' : '#9a9a9a'; g.lineWidth = 6
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(14, 0); g.lineTo(66, 0); g.stroke() }
  g.fillStyle = ORANGE; g.beginPath(); g.arc(0, -75, 5, 0, 7); g.fill() // marca de la cubierta
  g.restore()
  if (fast) { g.strokeStyle = '#ffffff22'; g.lineWidth = 50; g.beginPath(); g.arc(cx, cy, 42, 0, 7); g.stroke() }
  shaft(g, cx, cy, ang)
  txt(g, `${Math.round(d.velocity)} rpm`, cx, 262, 22, '#fff', 'center', 700)
  txt(g, `${Math.round(p * 100)} % de ${vr} rpm`, cx, 280, 11, MUTED)
  badge(g, d)
}

// ── Vueltas: dial de 360° con la posición reportada, el objetivo y las vueltas completas ─────────────────
function vueltas(g: G, d: Motor) {
  const cx = 180, cy = 132, R = 100, deg = d.deg
  g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke()
  for (let a = 0; a < 360; a += 15) {
    const l = a % 90 ? 6 : 12, t = (a - 90) * rad
    g.strokeStyle = a % 90 ? '#444' : '#777'; g.beginPath(); g.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); g.lineTo(cx + Math.cos(t) * (R - l), cy + Math.sin(t) * (R - l)); g.stroke()
    if (a % 90 === 0) txt(g, `${a}°`, cx + Math.cos(t) * (R + 14), cy + Math.sin(t) * (R + 14) + 4, 10, MUTED)
  }
  // arco de la fracción de vuelta actual
  const frac = ((deg % 360) + 360) % 360
  g.strokeStyle = deg >= 0 ? CYAN : ORANGE; g.lineWidth = 6; g.beginPath()
  if (deg >= 0) g.arc(cx, cy, R - 20, -90 * rad, (frac - 90) * rad); else g.arc(cx, cy, R - 20, (frac - 90) * rad, 270 * rad)
  g.stroke()
  const needle = (a: number, color: string, len: number, w: number) => { const t = (a - 90) * rad; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * len, cy + Math.sin(t) * len); g.stroke() }
  const target = d.cmd.kind === 'absolute' ? d.cmd.target : d.cmd.kind === 'brake' && d.brake === 'hold' ? d.holdAt : null
  if (target !== null) needle(target, ORANGE, R - 4, 2)
  needle(deg, '#fff', R - 10, 3)
  shaft(g, cx, cy, deg, 5)
  const rev = deg / 360
  txt(g, `${rev.toFixed(3)} rev`, cx, 258, 22, '#fff', 'center', 700)
  txt(g, `${Math.round(deg)}°${d.units === 'degrees' ? '' : ` · ${inUnits(d).toFixed(d.units === 'rotations' ? 3 : 0)} ${UNIT[d.units]}`}${target !== null ? ` · objetivo ${Math.round(target)}°` : ''}`, cx, 278, 11, MUTED)
  // una marca por vuelta completa (hasta 24)
  const n = Math.min(24, Math.floor(Math.abs(rev)))
  for (let i = 0; i < n; i++) { g.fillStyle = rev >= 0 ? CYAN : ORANGE; g.fillRect(352 - (i % 12) * 9, 10 + Math.floor(i / 12) * 9, 6, 6) }
  if (Math.abs(rev) >= 24) txt(g, `+${Math.floor(Math.abs(rev)) - 24}`, 350, 42, 10, MUTED, 'right')
  badge(g, d)
}

// ── Engranajes: el eje del motor mueve un tren de dos engranajes (dientes a elegir) ──────────────────────
export function gear(g: G, x: number, y: number, n: number, k: number, ang: number, color: string) {
  const r = k * n, h = Math.max(3, k * 1.1)
  g.save(); g.translate(x, y); g.rotate(ang * rad); g.fillStyle = color; g.beginPath()
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, s = Math.PI / n
    const pts = [[r - h, a - s * 0.5], [r + h, a - s * 0.25], [r + h, a + s * 0.25], [r - h, a + s * 0.5]]
    pts.forEach(([rr, aa], j) => (i === 0 && j === 0 ? g.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr)))
  }
  g.closePath(); g.fill()
  g.fillStyle = '#141414'; g.beginPath(); g.arc(0, 0, Math.max(6, r * 0.55), 0, 7); g.fill()
  g.strokeStyle = color; g.lineWidth = 3
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(8, 0); g.lineTo(Math.max(8, r * 0.55), 0); g.stroke() }
  g.restore(); shaft(g, x, y, ang, 4)
}
function engranajes(g: G, d: Motor) {
  const [n1, n2] = d.load.teeth, k = 280 / (2 * (n1 + n2) + 8), r1 = k * n1, r2 = k * n2
  const x1 = 180 - (r1 + r2) / 2, x2 = x1 + r1 + r2, y = 130, a1 = shaftDeg(d)
  // el motor detrás del engranaje conductor (con el color del cartucho montado)
  g.fillStyle = '#222'; g.fillRect(x1 - 26, y - 26, 52, 52); g.fillStyle = CART_COLOR[d.kind === '5.5W' ? 'green' : d.cart]; g.fillRect(x1 - 26, y - 26, 52, 6)
  gear(g, x1, y, n1, k, a1, '#b5b5b5')
  gear(g, x2, y, n2, k, -a1 * (n1 / n2) + 180 / n2, '#8f8f8f')
  const ratio = n2 / n1, vOut = d.velocity / ratio, tOut = d.torque * ratio
  txt(g, `${n1}T → ${n2}T  ·  ${ratio >= 1 ? `${ratio.toFixed(2)}:1 (reduce)` : `1:${(1 / ratio).toFixed(2)} (multiplica)`}`, 180, 238, 13, '#fff', 'center', 700)
  txt(g, `motor ${Math.round(d.velocity)} rpm · ${Math.abs(d.torque).toFixed(2)} N·m   →   salida ${Math.round(vOut)} rpm · ${Math.abs(tOut).toFixed(2)} N·m`, 180, 258, 11, CYAN)
  txt(g, 'La potencia se conserva: más dientes en la salida = menos rpm y más par.', 180, 278, 10, MUTED)
  badge(g, d)
}

// ── Pista: el motor mueve un robot con ruedas de 4" sobre una pista de 3,66 m; contra la pared se cala ───────
function pista(g: G, d: Motor) {
  const k = 340 / 3.66, x0 = 180, y0 = 120, xm = ((d.rot - d.track0) / cartRatio(d)) * WHEEL
  g.fillStyle = '#1d1d1d'; g.fillRect(10, 40, 340, 160)
  g.strokeStyle = '#2c2c2c'; g.lineWidth = 1
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x0 + i * 0.6096 * k, 40); g.lineTo(x0 + i * 0.6096 * k, 200); g.stroke() }
  g.beginPath(); g.moveTo(10, 120); g.lineTo(350, 120); g.stroke()
  g.fillStyle = '#555'; g.fillRect(6, 36, 4, 168); g.fillRect(350, 36, 4, 168)
  for (let m = -1.5; m <= 1.5; m += 0.5) txt(g, `${m} m`, x0 + m * k, 214, 10, MUTED)
  const rx = x0 + xm * k, hit = Math.abs(xm) >= TRACK - 1e-3
  g.save(); g.translate(rx, y0)
  g.fillStyle = '#2f2f2f'; g.strokeStyle = hit ? RED : '#e8e9ea'; g.lineWidth = 2; g.fillRect(-20, -22, 40, 44); g.strokeRect(-20, -22, 40, 44)
  g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(20, 0); g.lineTo(10, -7); g.lineTo(10, 7); g.fill()
  g.restore()
  // rueda vista de lado debajo, girando con el eje
  const wx = rx, wy = 250, a = shaftDeg(d)
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(wx, wy, 18, 0, 7); g.fill(); g.strokeStyle = '#3c3c3c'; g.lineWidth = 5; g.beginPath(); g.arc(wx, wy, 16, 0, 7); g.stroke()
  g.save(); g.translate(wx, wy); g.rotate(a * rad); g.strokeStyle = '#999'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.rotate((2 * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(12, 0); g.stroke() } g.restore()
  const v = outRpm(d) / 60 * WHEEL
  txt(g, `x = ${xm.toFixed(2)} m (${(xm / 0.3048).toFixed(1)} ft) · ${v.toFixed(2)} m/s`, 180, 30, 12, '#fff', 'center', 700)
  if (hit) txt(g, '¡Contra la pared! El eje no puede girar: el motor se cala.', 180, 284, 11, RED)
  else txt(g, 'Rueda de 4" (31,9 cm por vuelta) en el eje de salida', 180, 284, 10, MUTED)
}

// ── Curvas: par y potencia frente a rpm del motor montado, con el límite de corriente y el térmico ─────────
function curvas(g: G, d: Motor) {
  const ratio = cartRatio(d), e = electric(d.kind), vr = d.kind === '5.5W' ? 200 : 3600 / ratio
  const tl = e.tl * ratio, traw = tl * RAW, vf = vr * FREE
  const L = 46, R = 330, T = 30, B = 240, xs = (rpm: number) => L + (rpm / vf) * (R - L), yt = (t: number) => B - (t / traw) * (B - T)
  const pmax = (traw * (vf * 2 * Math.PI / 60)) / 4, yp = (p: number) => B - (p / (pmax * 1.1)) * (B - T)
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 1
  for (let i = 0; i <= 4; i++) { const y = T + ((B - T) * i) / 4; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke() }
  g.strokeStyle = '#555'; g.beginPath(); g.moveTo(L, T); g.lineTo(L, B); g.lineTo(R, B); g.stroke()
  // zona alcanzable: par ≤ límite de corriente (con el térmico) y rpm ≤ 100 %
  const lim = (Math.min(d.ilim, SPEC[d.kind].imax) / SPEC[d.kind].imax) * [1, 0.5, 0.25, 0.125, 0][d.level]
  g.fillStyle = '#01af4130'; g.beginPath(); g.moveTo(L, B)
  for (let r = 0; r <= vr; r += vr / 40) g.lineTo(xs(r), yt(Math.min(tl * lim, traw * (1 - r / vf))))
  g.lineTo(xs(vr), B); g.fill()
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(xs(0), yt(traw)); g.lineTo(xs(vf), yt(0)); g.stroke()
  g.strokeStyle = GREEN; g.beginPath()
  for (let r = 0; r <= vf; r += vf / 60) { const p = traw * (1 - r / vf) * (r * 2 * Math.PI / 60); r ? g.lineTo(xs(r), yp(p)) : g.moveTo(xs(r), yp(p)) }
  g.stroke()
  g.strokeStyle = ORANGE; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(L, yt(tl * lim)); g.lineTo(R, yt(tl * lim)); g.stroke()
  g.beginPath(); g.moveTo(xs(vr), T); g.lineTo(xs(vr), B); g.stroke(); g.setLineDash([])
  const rpm = Math.abs(outRpm(d)), tq = Math.abs(d.torque * (d.reversed ? -1 : 1))
  g.fillStyle = CYAN; g.beginPath(); g.arc(xs(Math.min(rpm, vf)), yt(Math.min(tq, traw)), 6, 0, 7); g.fill()
  g.fillStyle = GREEN; g.beginPath(); g.arc(xs(Math.min(rpm, vf)), yp(d.mech), 4, 0, 7); g.fill()
  txt(g, `${traw.toFixed(2)} N·m`, L - 4, T + 4, 10, MUTED, 'right'); txt(g, '0', L - 4, B + 4, 10, MUTED, 'right')
  txt(g, '0', L, B + 14, 10, MUTED); txt(g, `${vr} rpm (100 %)`, xs(vr), B + 14, 10, ORANGE); txt(g, `${Math.round(vf)}`, R, B + 14, 10, MUTED)
  txt(g, `par (blanco) · potencia (verde, máx ${pmax.toFixed(1)} W) · límite (naranja): ${(tl * lim).toFixed(2)} N·m`, 180, 18, 10, '#bbb')
  txt(g, `Punto actual: ${Math.round(rpm)} rpm del eje · ${tq.toFixed(2)} N·m · ${d.mech.toFixed(1)} W mecánicos`, 180, 280, 11, CYAN)
}

// ── Gráficas: los últimos 10 s de velocidad, corriente, tensión y temperatura ──────────────────────────
function graficas(g: G, d: Motor, hist: Sample[]) {
  const vr = rated(d.gearset), imax = SPEC[d.kind].imax, now = hist.at(-1)?.t ?? 0
  const rows: { name: string; color: string; get: (s: Sample) => number | null; lo: number; hi: number; mark?: number; unit: string; ref?: (s: Sample) => number | null }[] = [
    { name: 'Velocidad', color: CYAN, get: (s) => s.v, ref: (s) => s.tv, lo: -vr * 1.3, hi: vr * 1.3, unit: 'rpm' },
    { name: 'Corriente', color: ORANGE, get: (s) => s.i, lo: 0, hi: imax * 1.1, mark: d.ilim, unit: 'mA' },
    { name: 'Tensión', color: '#b48cff', get: (s) => s.mv, lo: -12500, hi: 12500, unit: 'mV' },
    { name: 'Temperatura', color: RED, get: (s) => s.temp, lo: AMBIENT - 5, hi: 75, mark: LEVELS[0], unit: '°C' },
  ]
  const h = 66, L = 8, R = 352
  rows.forEach((row, i) => {
    const top = 8 + i * (h + 4), y = (v: number) => top + h - ((Math.max(row.lo, Math.min(row.hi, v)) - row.lo) / (row.hi - row.lo)) * h
    g.fillStyle = '#181818'; g.fillRect(L, top, R - L, h)
    if (row.lo < 0) { g.strokeStyle = '#333'; g.beginPath(); g.moveTo(L, y(0)); g.lineTo(R, y(0)); g.stroke() }
    if (row.mark !== undefined) { g.strokeStyle = '#ffffff40'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(L, y(row.mark)); g.lineTo(R, y(row.mark)); g.stroke(); g.setLineDash([]) }
    const plot = (get: (s: Sample) => number | null, color: string, w: number) => {
      g.strokeStyle = color; g.lineWidth = w; g.beginPath(); let on = false
      for (const s of hist) { const v = get(s), x = R - ((now - s.t) / 10000) * (R - L); if (v === null || x < L) { on = false; continue } on ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); on = true }
      g.stroke()
    }
    if (row.ref) plot(row.ref, '#ffffff60', 1)
    plot(row.get, row.color, 2)
    const last = hist.at(-1)
    txt(g, `${row.name}  ${last ? Math.round(row.get(last) ?? 0) : 0} ${row.unit}`, L + 6, top + 14, 11, row.color, 'left', 700)
  })
  txt(g, '← 10 s', L + 4, CH - 4, 10, MUTED, 'left'); txt(g, 'ahora', R - 4, CH - 4, 10, MUTED, 'right')
}

export const VIEWS: Record<View, { title: string; hint: string; draw: (g: G, d: Motor, hist: Sample[]) => void }> = {
  rueda: { title: 'Rueda', hint: 'La rueda gira con el eje real (si va muy rápido se ve borrosa). El arco marca las rpm que reporta el motor y el punto blanco la velocidad pedida.', draw: rueda },
  vueltas: { title: 'Vueltas', hint: 'Dial de una vuelta: la aguja blanca es la posición reportada y la naranja el objetivo (move_absolute o HOLD). Cada cuadrado arriba a la derecha es una vuelta completa.', draw: vueltas },
  engranajes: { title: 'Engranajes', hint: 'El eje del motor mueve un engranaje conductor que engrana con otro. Elige los dientes de cada uno y mira cómo cambian las rpm y el par de salida.', draw: engranajes },
  pista: { title: 'Pista', hint: 'El motor mueve un robot con ruedas de 4" (con su peso como carga). Si llega a la pared el eje se bloquea: mira cómo sube la corriente y la temperatura.', draw: pista },
  curvas: { title: 'Curvas', hint: 'Curvas de par (blanco) y potencia (verde) del motor montado. La zona verde es lo alcanzable: el límite de corriente (naranja) recorta el par y el control no pasa del 100 % de rpm.', draw: curvas },
  graficas: { title: 'Gráficas', hint: 'Los últimos 10 s. En velocidad, la línea tenue es la velocidad pedida; en corriente, el límite; en temperatura, los 55 °C a partir de los que el motor recorta la corriente.', draw: graficas },
}
