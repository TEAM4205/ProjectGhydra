import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import { gear } from '../motor/views.ts'
import { angleDeg, fixed, reset, setPosition, setZero, WHEEL, type Rot, type View } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
const CW = 360, CH = 288, CYAN = '#43bde0', MUTED = '#777', RAD = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180
const TEETH = [12, 24, 36, 48, 60, 72]
const PX_M = 340 // px por metro en la vista Odometría

function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 400) {
  g.font = `${weight} ${size}px system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y)
}
const fmt = (v: number, n = 2) => { const s = v.toFixed(n); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s }
const info = (g: CanvasRenderingContext2D, d: Rot, y = 268) => {
  txt(g, `${fmt(d.angle / 100)}° · ${fmt(d.position / 36000)} vueltas · ${Math.round(d.velocity / 100)} °/s`, CW / 2, y, 13, '#fff', 'center', 700)
}
// Avisos en las esquinas del lienzo
function badge(g: CanvasRenderingContext2D, d: Rot) {
  if (d.reversed) txt(g, 'INVERTIDO', 8, 18, 11, '#f1c40f', 'left', 700)
  if (d.held) txt(g, 'a mano', CW - 8, 18, 11, CYAN, 'right', 700)
}

function rueda(g: CanvasRenderingContext2D, d: Rot) {
  const cx = 180, cy = 128
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(cx, cy, 104, 0, 7); g.fill()
  g.strokeStyle = '#3c3c3c'; g.lineWidth = 16; g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.stroke()
  for (let a = 0; a < 360; a += 15) { const t = a * RAD; g.strokeStyle = a % 90 ? '#555' : '#888'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.sin(t) * 113, cy - Math.cos(t) * 113); g.lineTo(cx + Math.sin(t) * 120, cy - Math.cos(t) * 120); g.stroke() }
  g.save(); g.translate(cx, cy); g.rotate(d.pos * RAD)
  g.strokeStyle = '#9a9a9a'; g.lineWidth = 8
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(16, 0); g.lineTo(88, 0); g.stroke() }
  g.fillStyle = '#ff9f1a'; g.beginPath(); g.arc(0, -96, 7, 0, 7); g.fill() // marca de la cubierta, para ver cuánto ha girado
  g.restore()
  g.fillStyle = '#c9c9c9'; g.fillRect(cx - 9, cy - 9, 18, 18)
  g.fillStyle = CYAN; g.fillRect(cx - 1.5, cy - 135, 3, 14) // norte
  info(g, d); txt(g, 'Gira la rueda con el ratón (o con ← →)', CW / 2, 284, 10, MUTED)
}

function dial(g: CanvasRenderingContext2D, d: Rot) {
  const cx = 180, cy = 128, R = 100, a = angleDeg(d) * RAD
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke()
  for (let k = 1; k < 24; k++) { const t = (k * Math.PI) / 12; g.strokeStyle = '#e6e6e4'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + Math.sin(t) * (R + 6), cy - Math.cos(t) * (R + 6)); g.lineTo(cx + Math.sin(t) * (R + 12), cy - Math.cos(t) * (R + 12)); g.stroke() }
  g.fillStyle = CYAN; g.fillRect(cx - 1.5, cy - R - 20, 3, 17)
  // aguja del Brain (aro de 180 px → 200 aquí: ×1,11)
  g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = CYAN
  g.fillRect(-9, -66, 18, 66); g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill()
  g.beginPath(); g.moveTo(0, -96); g.lineTo(-18.5, -66); g.lineTo(18.5, -66); g.fill(); g.restore()
  // una marca por vuelta completa
  const n = Math.min(24, Math.floor(Math.abs(d.position / 36000)))
  for (let i = 0; i < n; i++) { g.fillStyle = d.position >= 0 ? CYAN : '#ff9f1a'; g.fillRect(352 - (i % 12) * 9, 10 + Math.floor(i / 12) * 9, 6, 6) }
  info(g, d); txt(g, 'Es la pantalla del Brain: arrastra alrededor del centro', CW / 2, 284, 10, MUTED)
}

function engranajes(g: CanvasRenderingContext2D, d: Rot) {
  const [n1, n2] = d.teeth, k = 280 / (2 * (n1 + n2) + 8), r1 = k * n1, r2 = k * n2, x1 = 180 - (r1 + r2) / 2, x2 = x1 + r1 + r2, y = 126
  gear(g, x1, y, n1, k, d.pos, '#b5b5b5'); gear(g, x2, y, n2, k, -d.pos * (n1 / n2) + 180 / n2, '#8f8f8f')
  g.fillStyle = CYAN; g.fillRect(x1 - 1.5, y - r1 - 12, 3, 10)
  txt(g, 'Sensor', x1, y + r1 + 16, 11, CYAN)
  txt(g, `${n1}T (sensor) → ${n2}T · el otro gira ${fmt((d.pos * n1) / n2 / 360)} vueltas`, CW / 2, 238, 12, '#bbb')
  info(g, d); txt(g, 'El sensor va en el eje del engranaje de la izquierda', CW / 2, 284, 10, MUTED)
}

// Odometría: el robot avanza y la rueda de 4" del sensor gira; el suelo pasa por debajo
function odometro(g: CanvasRenderingContext2D, d: Rot) {
  const m = (d.pos / 360) * WHEEL, cx = 180
  g.fillStyle = '#1d1d1d'; g.fillRect(0, 150, CW, 90)
  g.strokeStyle = '#333'; g.lineWidth = 1
  for (let x = -((m * PX_M) % 34); x < CW + 34; x += 34) { g.beginPath(); g.moveTo(x, 150); g.lineTo(x, 240); g.stroke() }
  g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.fillRect(cx - 70, 72, 140, 58); g.strokeRect(cx - 70, 72, 140, 58)
  g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(cx + 70, 101); g.lineTo(cx + 56, 92); g.lineTo(cx + 56, 110); g.fill()
  const wr = (WHEEL / (2 * Math.PI)) * PX_M, wy = 150 - wr + 4 // el radio real de la rueda sobre el suelo
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(cx, wy, wr, 0, 7); g.fill(); g.strokeStyle = '#3c3c3c'; g.lineWidth = 6; g.beginPath(); g.arc(cx, wy, wr - 3, 0, 7); g.stroke()
  g.save(); g.translate(cx, wy); g.rotate(d.pos * RAD); g.strokeStyle = '#9a9a9a'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.rotate((2 * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(wr - 8, 0); g.stroke() } g.fillStyle = '#ff9f1a'; g.beginPath(); g.arc(wr - 8, 0, 4, 0, 7); g.fill(); g.restore()
  txt(g, `recorrido ${fmt(m)} m (${fmt(m / 0.3048, 1)} ft) · rueda de 4"`, CW / 2, 30, 13, '#fff', 'center', 700)
  txt(g, '1 vuelta = 31,9 cm', CW / 2, 50, 11, MUTED)
  info(g, d); txt(g, 'Arrastra a izquierda y derecha para empujar el robot', CW / 2, 284, 10, MUTED)
}

const VIEWS: Record<View, { title: string; hint: string; draw: (g: CanvasRenderingContext2D, d: Rot) => void }> = {
  rueda: { title: 'Rueda', hint: 'Gira el eje del sensor a mano: arrastra en círculo. Si lo sueltas en movimiento sigue girando y se frena solo (se puede desactivar). La marca naranja sirve para contar vueltas.', draw: rueda },
  dial: { title: 'Dial', hint: 'La pantalla del Brain: la aguja marca el ángulo (0–360°) y cada cuadrado de arriba a la derecha es una vuelta completa de la posición acumulada.', draw: dial },
  engranajes: { title: 'Engranajes', hint: 'El sensor mide el eje del engranaje de la izquierda; el otro gira en sentido contrario y a otra velocidad según los dientes. Mira cómo la posición sigue sumando vueltas.', draw: engranajes },
  odometro: { title: 'Odometría', hint: 'Una rueda de 4" apoyada en el suelo con el sensor en su eje: la posición se convierte en metros recorridos (posición ÷ 360 × 31,9 cm).', draw: odometro },
}

function Scene({ d, set }: { d: Rot; set: Props['set'] }) {
  const cv = useRef<HTMLCanvasElement>(null), live = useRef({ d, set }), drag = useRef<{ last: number; trail: { p: number; t: number }[] } | null>(null)
  live.current = { d, set }
  useEffect(() => { const g = cv.current!.getContext('2d')!; g.fillStyle = '#141414'; g.fillRect(0, 0, CW, CH); VIEWS[d.view].draw(g, d); badge(g, d) })
  useEffect(() => () => live.current.set({ key: 0, held: false }), [])
  const linear = d.view === 'odometro'
  // Lo que arrastra el puntero: el ángulo alrededor del centro de la rueda, o la x en la vista Odometría
  const probe = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * CW, y = ((e.clientY - b.top) / b.height) * CH
    if (linear) return x
    const [cx, cy] = live.current.d.view === 'engranajes' ? [engX(live.current.d), 126] : [180, 128]
    return Math.atan2(x - cx, cy - y) / RAD
  }
  const delta = (cur: number, last: number) => (linear ? ((cur - last) / PX_M / WHEEL) * 360 : wrap(cur - last))
  const move = (e: RPointerEvent) => {
    const s = drag.current
    if (!s) return
    const p = probe(e), dp = delta(p, s.last), { d: cur, set: put } = live.current, t = performance.now(), pos = cur.pos + dp
    s.last = p; s.trail.push({ p: pos, t }); while (s.trail.length > 2 && t - s.trail[0].t > 100) s.trail.shift()
    put({ pos, held: true, w: 0 })
  }
  const up = () => {
    const s = drag.current; drag.current = null
    if (!s) return
    const a = s.trail[0], b = s.trail[s.trail.length - 1], dt = a && b ? (b.t - a.t) / 1000 : 0
    live.current.set({ held: false, ...(dt > 0.01 && performance.now() - b.t < 80 ? { w: clamp((b.p - a.p) / dt, -1080, 1080) } : {}) })
  }
  const key = (e: React.KeyboardEvent, on: boolean) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault(); const k = e.key === 'ArrowRight' ? 1 : -1
    live.current.set({ key: on ? k : live.current.d.key === k ? 0 : live.current.d.key })
  }
  return <canvas ref={cv} className="dd-cv" width={CW} height={CH} tabIndex={0}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus(); drag.current = { last: probe(e), trail: [] }; live.current.set({ held: true, w: 0 }) }}
    onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={() => live.current.set({ key: 0 })}
    onWheel={(e) => live.current.set({ pos: live.current.d.pos + Math.sign(e.deltaY) * 5, w: 0 })} />
}
const engX = (d: Rot) => 180 - (280 * (d.teeth[0] + d.teeth[1])) / (2 * (2 * (d.teeth[0] + d.teeth[1]) + 8)) // centro del engranaje del sensor

function Playground({ d, set }: { d: Rot; set: Props['set'] }) {
  const nudge = (deg: number) => set({ pos: d.pos + deg, w: 0 })
  return (
    <>
      <div className="up-types">{(Object.keys(VIEWS) as View[]).map((v) => <button key={v} className={'up-type' + (d.view === v ? ' sel' : '')} onClick={() => set({ view: v })}>{VIEWS[v].title}</button>)}</div>
      <Scene d={d} set={set} />
      <div className="dev-note">{VIEWS[d.view].hint} Rueda del ratón: ±5°; con el lienzo enfocado, ← → giran el eje.</div>
      {d.view === 'engranajes' && [0, 1].map((k) => (
        <label key={k} className="dd-row"><span>{k ? 'Conducido' : 'Sensor'}</span>
          <select value={d.teeth[k]} onChange={(ev) => { const t = [...d.teeth] as [number, number]; t[k] = +ev.target.value; set({ teeth: t }) }}>{TEETH.map((n) => <option key={n} value={n}>{n} dientes</option>)}</select>
        </label>
      ))}
      <div className="dd-btns">
        {[-360, -90, 90, 360].map((a) => <button key={a} className="dev-type" onClick={() => nudge(a)}>{a > 0 ? '+' : ''}{a === 360 || a === -360 ? `${a / 360} vuelta` : `${a}°`}</button>)}
        <button className="dev-type" onClick={() => set({ w: 0, key: 0 })}>Frenar</button>
      </div>
      <label className="dd-chk"><input type="checkbox" checked={d.free} onChange={(e) => set({ free: e.target.checked })} />Seguir girando al soltar (el sensor no tiene motor: es el eje el que se mueve)</label>
    </>
  )
}

function FixedMode({ d, set }: { d: Rot; set: Props['set'] }) {
  return (
    <>
      <div className="dev-note">Pones a mano lo que lee el sensor; el ángulo y la posición se mantienen coherentes (el ángulo es la posición dentro de una vuelta). Nada se mueve solo.</div>
      <Num label="Ángulo" unit="°" min={0} max={359.99} step={0.01} value={d.angle / 100} onChange={(v) => set(fixed(d, { angle: Math.round(v * 100) }))} />
      <Num label="Posición" unit="°" min={-36000} max={36000} step={0.01} value={d.position / 100} onChange={(v) => set(fixed(d, { position: Math.round(v * 100) }))} />
      <Num label="Velocidad" unit="°/s" min={-1080} max={1080} step={0.1} value={d.velocity / 100} onChange={(v) => set({ velocity: Math.round(v * 100) })} />
    </>
  )
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Rot
  const fix = d.mode === 'fixed'
  const mode = (m: Rot['mode']) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set(m === 'playground' ? { mode: m, last: d.pos, vel: d.velocity / 100, w: 0, held: false } : { mode: m })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  const rows: [string, string, string][] = [
    ['get_position()', `${d.position}`, 'Posición acumulada en centésimas de grado: sigue sumando vueltas y puede ser negativa.'],
    ['get_angle()', `${d.angle}`, 'Ángulo dentro de la vuelta, en centésimas de grado (0–35999).'],
    ['get_velocity()', `${d.velocity}`, 'Velocidad en centésimas de grado por segundo.'],
    ['get_reversed()', `${d.reversed}`, 'Si la dirección de giro está invertida.'],
  ]
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      <div className="mot-spec"><b>V5 Rotation Sensor</b> · no tiene motor: mide un eje que se mueve a mano · lecturas en centésimas de grado</div>
      {fix ? <FixedMode d={d} set={set} /> : <Playground d={d} set={set} />}
      <div className="dd-h">Sensor</div>
      <label className="dd-chk"><input type="checkbox" checked={d.reversed} onChange={(e) => set(fix ? fixed(d, { reversed: e.target.checked }) : { reversed: e.target.checked })} />Invertido (set_reversed): cambia el signo de la posición y la velocidad, y el ángulo pasa a 360° − ángulo</label>
      <div className="dd-btns">
        <button className="dev-type" onClick={() => set(setZero(d))}>Set Zero (Brain)</button>
        <button className="dev-type" onClick={() => set(reset(d))}>reset()</button>
        <button className="dev-type" onClick={() => set(setPosition(d, 0))}>set_position(0)</button>
      </div>
      <div className="dev-note">«Set Zero» deja posición y ángulo en 0 donde esté el eje. reset() hace que la posición valga lo mismo que el ángulo, sin cambiar el ángulo.</div>
      <details className="mot-sec" open>
        <summary>Lo que lee el programa (pros::Rotation)</summary>
        <div className="mot-api">{rows.map(([f, v, h]) => <div key={f} title={h}><code>{f}</code><b>{v}</b><span>{h}</span></div>)}</div>
      </details>
    </div>
  )
}
