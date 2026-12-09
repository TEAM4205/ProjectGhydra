import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { drive } from '../gps/model.ts'
import { Num, Tilt } from '../ui.tsx'
import { cubeFaces } from './cube.ts'
import { attitude, baseYaw, calibrate, matrix, ORIENTATIONS, PAD, PUCK, quaternion, statusText, wrap, type Att, type Imu, type Mode, type Play } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
const rad = Math.PI / 180
const CS = 360, C = CS / 2
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

type Scene = { d: Imu; set: Props['set'] }
// Estado vivo para los manejadores de puntero (que no se recrean en cada tick)
function useLive(p: Scene) { const r = useRef(p); r.current = p; return r }
const pos = (e: { clientX: number; clientY: number }, cv: HTMLCanvasElement) => { const b = cv.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * CS, y: ((e.clientY - b.top) / b.height) * CS } }

// ── Giro: plato con el robot; arrastra para girarlo, suéltalo en movimiento para que siga girando, o usa ←→ ─────────────
function Giro({ d, set }: Scene) {
  const cv = useRef<HTMLCanvasElement>(null), live = useLive({ d, set })
  const drag = useRef<{ trail: { yaw: number; t: number }[] } | null>(null)
  useEffect(() => {
    const g = cv.current!.getContext('2d')!, rel = d.att.yaw - baseYaw(d)
    const at = (deg: number, r: number) => [C + Math.sin(deg * rad) * r, C - Math.cos(deg * rad) * r]
    g.fillStyle = '#141414'; g.fillRect(0, 0, CS, CS)
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; g.beginPath(); g.arc(C, C, 150, 0, 7); g.stroke()
    g.fillStyle = '#888'; g.font = '11px system-ui'; g.textAlign = 'center'
    for (let a = 0; a < 360; a += 30) { const [x1, y1] = at(a, 150), [x2, y2] = at(a, a % 90 ? 142 : 134); g.strokeStyle = '#555'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); if (a % 90 === 0) { const [tx, ty] = at(a, 122); g.fillText(String(a), tx, ty + 4) } }
    g.save(); g.translate(C, C); g.rotate(rel * rad)
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.beginPath(); g.roundRect(-36, -36, 72, 72, 8); g.fill(); g.stroke()
    g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(0, -28); g.lineTo(12, -8); g.lineTo(-12, -8); g.fill()
    g.restore()
    const needle = (deg: number, color: string, r: number) => { const [x, y] = at(deg, r); g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); g.moveTo(C, C); g.lineTo(x, y); g.stroke() }
    needle(rel, '#ffffff', 150); needle(d.heading, '#43bde0', 118) // blanca: giro real; cian: lo que mide el sensor (la diferencia es la deriva)
  }, [d])
  const ang = (e: RPointerEvent) => { const p = pos(e, cv.current!); return (Math.atan2(p.x - C, C - p.y) / rad) + baseYaw(live.current.d) }
  const move = (e: RPointerEvent) => {
    if (!drag.current) return
    const { d: cur, set: put } = live.current, yaw = cur.att.yaw + wrap(ang(e) - cur.att.yaw), t = performance.now()
    drag.current.trail.push({ yaw, t }); while (drag.current.trail.length > 2 && t - drag.current.trail[0].t > 100) drag.current.trail.shift()
    put({ att: { ...cur.att, yaw }, w: 0 })
  }
  const up = () => {
    const s = drag.current; drag.current = null
    if (!s) return
    const a = s.trail[0], b = s.trail[s.trail.length - 1], dt = (b.t - a.t) / 1000
    if (dt > 0.01 && performance.now() - b.t < 80) live.current.set({ w: clamp((b.yaw - a.yaw) / dt, -720, 720) })
  }
  useEffect(() => () => { drive.t = 0 }, [])
  return <KeyCanvas cv={cv} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { trail: [] }; move(e) }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    onWheel={(e) => live.current.set({ att: { ...live.current.d.att, yaw: live.current.d.att.yaw + Math.sign(e.deltaY) * 5 }, w: 0 })} />
}

// Lienzo enfocable: ←→ giran (comparte el estado de teclas con el GPS)
function KeyCanvas({ cv, ...rest }: { cv: React.RefObject<HTMLCanvasElement | null> } & React.CanvasHTMLAttributes<HTMLCanvasElement>) {
  const key = (e: React.KeyboardEvent, on: boolean) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault(); const t = e.key === 'ArrowRight' ? 1 : -1
    drive.t = on ? t : drive.t === t ? 0 : drive.t
  }
  return <canvas ref={cv} className="dd-cv sq" width={CS} height={CS} tabIndex={0} {...rest} onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={() => { drive.t = 0 }} />
}

// ── Inclinación: arrastra el punto para inclinar el sensor (arriba = morro arriba, derecha = lado derecho abajo) ─────────
function Inclinacion({ d, set }: Scene) {
  const cv = useRef<HTMLCanvasElement>(null), live = useLive({ d, set }), on = useRef(false)
  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    g.fillStyle = '#141414'; g.fillRect(0, 0, CS, CS)
    g.strokeStyle = '#333'; g.lineWidth = 1
    for (const r of [50, 100, 150]) { g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke() }
    g.beginPath(); g.moveTo(C, 10); g.lineTo(C, CS - 10); g.moveTo(10, C); g.lineTo(CS - 10, C); g.stroke()
    g.fillStyle = '#777'; g.font = '11px system-ui'; g.textAlign = 'center'
    g.fillText('pitch +', C, 16); g.fillText('pitch −', C, CS - 8); g.textAlign = 'left'; g.fillText('roll −', 8, C - 6); g.textAlign = 'right'; g.fillText('roll +', CS - 8, C - 6)
    g.fillStyle = '#43bde0'; g.beginPath(); g.arc(C + (d.att.roll / 90) * 150, C - (d.att.pitch / 90) * 150, 9, 0, 7); g.fill()
  }, [d])
  const tilt = (e: RPointerEvent) => { const p = pos(e, cv.current!); live.current.set({ att: { ...live.current.d.att, roll: clamp(((p.x - C) / 150) * 90, -90, 90), pitch: clamp(((C - p.y) / 150) * 90, -90, 90) } }) }
  return <canvas ref={cv} className="dd-cv sq" width={CS} height={CS}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); on.current = true; tilt(e) }} onPointerMove={(e) => on.current && tilt(e)} onPointerUp={() => (on.current = false)} onPointerCancel={() => (on.current = false)}
    onDoubleClick={() => live.current.set({ att: { ...live.current.d.att, pitch: 0, roll: 0 } })} />
}

// ── Libre: el cubo se gira con el ratón (horizontal: giro; vertical: inclinación; rueda: sobre el eje de la vista) ────────
function Libre({ d, set }: Scene) {
  const cv = useRef<HTMLCanvasElement>(null), live = useLive({ d, set }), last = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    g.fillStyle = '#141414'; g.fillRect(0, 0, CS, CS)
    g.font = 'bold 18px system-ui'; g.textAlign = 'center'
    for (const f of cubeFaces({ yaw: d.heading, pitch: d.pitch, roll: d.roll }, 85, C, C)) {
      g.fillStyle = f.color; g.beginPath(); f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill()
      const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1])
      g.fillStyle = '#000'; g.fillText(f.label, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2 + 6)
    }
  }, [d])
  // Se gira la actitud que muestra el cubo (la medida, con su deriva) y el cambio se aplica a la real
  const spin = (axis: number[], deg: number) => {
    const { d: cur, set: put } = live.current, shown = { yaw: cur.heading, pitch: cur.pitch, roll: cur.roll }, R = matrix(shown), [x, y, z] = axis, t = deg * rad, c = Math.cos(t), s = Math.sin(t), k = 1 - c
    const A = [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]
    const N = A.map((row) => [0, 1, 2].map((j) => row[0] * R[0][j] + row[1] * R[1][j] + row[2] * R[2][j]))
    const n = attitude(N, shown.yaw)
    put({ att: { yaw: cur.att.yaw + (n.yaw - shown.yaw), pitch: n.pitch, roll: n.roll }, w: 0 })
  }
  const az = 0 // la cámara mira desde arriba: sin azimut
  const move = (e: RPointerEvent) => {
    if (!last.current) return
    const p = pos(e, cv.current!), dx = p.x - last.current.x, dy = p.y - last.current.y
    last.current = p
    spin([0, 0, 1], dx * 0.6); spin([-Math.sin(az), Math.cos(az), 0], dy * 0.6)
  }
  return <canvas ref={cv} className="dd-cv sq" width={CS} height={CS}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = pos(e, cv.current!) }} onPointerMove={move} onPointerUp={() => (last.current = null)} onPointerCancel={() => (last.current = null)}
    onWheel={(e) => spin([Math.cos(az), Math.sin(az), 0], Math.sign(e.deltaY) * 5)} />
}

// ── Traslación: pista de 2×2 m vista desde arriba; arrastra el robot y suéltalo para lanzarlo (rebota y se frena) ─────────
const PS = 160 // px por metro
function Traslacion({ d, set }: Scene) {
  const cv = useRef<HTMLCanvasElement>(null), live = useLive({ d, set })
  const drag = useRef<{ trail: { x: number; y: number; t: number }[] } | null>(null)
  useEffect(() => {
    const g = cv.current!.getContext('2d')!, { x, y, vx, vy } = d.pos
    g.fillStyle = '#141414'; g.fillRect(0, 0, CS, CS)
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 1
    for (let i = -PAD; i <= PAD + 1e-9; i += 0.5) { g.beginPath(); g.moveTo(C + i * PS, C - PAD * PS); g.lineTo(C + i * PS, C + PAD * PS); g.moveTo(C - PAD * PS, C + i * PS); g.lineTo(C + PAD * PS, C + i * PS); g.stroke() }
    g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(C - PAD * PS, C - PAD * PS, 2 * PAD * PS, 2 * PAD * PS)
    const [cx, cy] = [C + x * PS, C - y * PS]
    g.save(); g.translate(cx, cy); g.rotate((d.att.yaw - baseYaw(d)) * rad)
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.beginPath(); g.roundRect(-PUCK * PS, -PUCK * PS, 2 * PUCK * PS, 2 * PUCK * PS, 4); g.fill(); g.stroke()
    g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(0, -PUCK * PS + 4); g.lineTo(7, -2); g.lineTo(-7, -2); g.fill()
    g.restore()
    if (vx || vy) { g.strokeStyle = '#43bde0'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + vx * 40, cy - vy * 40); g.stroke() } // velocidad (40 px por m/s)
  }, [d])
  const at = (e: RPointerEvent) => { const p = pos(e, cv.current!), L = PAD - PUCK; return { x: clamp((p.x - C) / PS, -L, L), y: clamp((C - p.y) / PS, -L, L) } }
  const move = (e: RPointerEvent) => {
    if (!drag.current) return
    const p = at(e), t = performance.now()
    drag.current.trail.push({ ...p, t }); while (drag.current.trail.length > 2 && t - drag.current.trail[0].t > 100) drag.current.trail.shift()
    live.current.set({ pos: { ...live.current.d.pos, ...p, vx: 0, vy: 0, held: true } })
  }
  const up = () => {
    const s = drag.current; drag.current = null
    if (!s) return
    const a = s.trail[0], b = s.trail[s.trail.length - 1], dt = (b.t - a.t) / 1000, fresh = dt > 0.01 && performance.now() - b.t < 80
    const [vx, vy] = fresh ? [clamp((b.x - a.x) / dt, -4, 4), clamp((b.y - a.y) / dt, -4, 4)] : [0, 0]
    live.current.set({ pos: { ...live.current.d.pos, vx, vy, held: false } })
  }
  return <canvas ref={cv} className="dd-cv sq" width={CS} height={CS}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { trail: [] }; move(e) }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    onWheel={(e) => live.current.set({ att: { ...live.current.d.att, yaw: live.current.d.att.yaw + Math.sign(e.deltaY) * 5 }, w: 0 })} />
}

// Medidor de fuerzas G: punto en (Y, X) del acelerómetro con aros de 1, 2 y 3 g (la gravedad en Z no cuenta: solo la parte horizontal)
function GMeter({ ax, ay }: { ax: number; ay: number }) {
  const R = 60, k = R / 3, x = clamp(ay, -3, 3) * k, y = clamp(ax, -3, 3) * k
  return (
    <svg className="dd-tilt" viewBox="-70 -70 140 140" style={{ maxWidth: 140 }}>
      {[1, 2, 3].map((r) => <circle key={r} r={r * k} fill="none" stroke="#333" />)}
      <path d={`M-${R} 0H${R}M0 -${R}V${R}`} stroke="#333" />
      <circle cx={x} cy={-y} r="6" fill="#43bde0" />
      <text x="0" y="-62" textAnchor="middle" fontSize="9" fill="#777">+X (adelante)</text>
      <text x="66" y="3" textAnchor="end" fontSize="9" fill="#777">+Y</text>
    </svg>
  )
}

const SCENES: Record<Play, { title: string; hint: string; View: (p: Scene) => React.JSX.Element }> = {
  giro: { title: 'Giro', hint: 'Arrastra para girar el sensor; si lo sueltas en movimiento sigue girando y se frena solo. Rueda: ±5°. Con el lienzo enfocado, ←→ giran. La aguja blanca es el giro real y la cian lo que mide el sensor.', View: Giro },
  inclinacion: { title: 'Inclinación', hint: 'Arrastra el punto para inclinar el sensor (pitch arriba/abajo, roll izquierda/derecha). Doble clic: a nivel.', View: Inclinacion },
  traslacion: { title: 'Traslación', hint: 'Arrastra el robot por la pista y suéltalo con un gesto para lanzarlo: rebota en las paredes y se frena. Los golpes y frenazos aparecen como fuerzas G en el acelerómetro. Rueda: gira el robot ±5°.', View: Traslacion },
  libre: { title: 'Libre', hint: 'Arrastra sobre el cubo para girarlo en 3D (horizontal: giro; vertical: inclinación); la rueda lo gira sobre el eje de la vista.', View: Libre },
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Imu
  const fixed = d.mode === 'fixed', cal = d.cal.left > 0
  const mode = (m: Mode) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set(m === 'playground' ? { mode: m, att: { yaw: baseYaw(d) + d.heading, pitch: d.pitch, roll: d.roll }, prev: null, w: 0 } : { mode: m })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  const v = (key: 'gyro' | 'accel', c: 'x' | 'y' | 'z', min: number, max: number, step: number, unit: string) => <Num key={key + c} label={`${key === 'gyro' ? 'Gyro' : 'Accel'} ${c.toUpperCase()}`} unit={unit} min={min} max={max} step={step} value={d[key][c]} onChange={(n) => set({ [key]: { ...d[key], [c]: n } })} />
  const att: Att = { yaw: d.heading, pitch: d.pitch, roll: d.roll }, q = quaternion(att), sc = SCENES[d.play]
  const measured = d.att.yaw * (1 + d.scale) + d.err
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      {fixed ? (
        <>
          <Num label="Heading" unit="°" min={0} max={359.99} step={0.01} value={d.heading} onChange={(n) => set({ heading: n })} />
          <Num label="Rotation" unit="°" min={-3600} max={3600} step={0.01} value={d.rotation} onChange={(n) => set({ rotation: n })} />
          <Num label="Pitch" unit="°" min={-180} max={180} step={0.01} value={d.pitch} onChange={(n) => set({ pitch: n })} />
          <Num label="Roll" unit="°" min={-180} max={180} step={0.01} value={d.roll} onChange={(n) => set({ roll: n })} />
          {(['x', 'y', 'z'] as const).map((c) => v('gyro', c, -2000, 2000, 0.1, 'dps'))}
          {(['x', 'y', 'z'] as const).map((c) => v('accel', c, -16, 16, 0.001, 'g'))}
        </>
      ) : (
        <>
          <div className="up-types">{(Object.keys(SCENES) as Play[]).map((p) => <button key={p} className={'up-type' + (d.play === p ? ' sel' : '')} onClick={() => set({ play: p })}>{SCENES[p].title}</button>)}</div>
          <sc.View d={d} set={set} />
          <div className="dev-note">{sc.hint}</div>
          <div className="dd-tilts"><Tilt label="Pitch" deg={d.pitch} /><Tilt label="Roll" deg={d.roll} /><GMeter ax={d.accel.x - Math.sin(d.pitch * rad)} ay={d.accel.y + Math.cos(d.pitch * rad) * Math.sin(d.roll * rad)} /></div>
          <Num label="Distancia al eje" unit="m" min={0} max={0.5} step={0.01} value={d.radius ?? 0.15} onChange={(n) => set({ radius: n })} />
          <div className="dd-read">
            <span>Heading <b>{d.heading.toFixed(2)}°</b></span><span>Rotation <b>{d.rotation.toFixed(2)}°</b></span>
            <span>Pitch <b>{d.pitch.toFixed(2)}°</b></span><span>Roll <b>{d.roll.toFixed(2)}°</b></span>
            <span>Gyro <b>{[d.gyro.x, d.gyro.y, d.gyro.z].map((n) => n.toFixed(1)).join(', ')}</b></span>
            <span>Accel <b>{[d.accel.x, d.accel.y, d.accel.z].map((n) => n.toFixed(2)).join(', ')}</b></span>
            <span>Fuerza G <b>{(Math.hypot(d.accel.x, d.accel.y, d.accel.z) - 0).toFixed(2)} g</b></span>
            <span>Quat <b>{[q.w, q.x, q.y, q.z].map((n) => n.toFixed(2)).join(', ')}</b></span>
            <span>Deriva <b>{(d.bias * 60).toFixed(2)} °/min</b></span>
            <span>Error acumulado <b>{(measured - d.att.yaw).toFixed(2)}°</b></span>
          </div>
        </>
      )}
      <div className="dd-h">Sensor</div>
      <div className={'dd-warn' + (cal ? ' on' : '')}>
        {cal ? `Calibrando… ${d.cal.left.toFixed(1)} s. Si lo mueves ahora, la deriva posterior será mayor.` : 'Calibrar dura 2 s: el sensor debe estar quieto. Puedes moverlo durante la calibración para ver cómo aparece deriva.'}
      </div>
      <div className="dd-btns">
        <button className="dev-type" disabled={cal} onClick={() => set(calibrate(d)!)}>Calibrar ({statusText(d)})</button>
        <button className="dev-type" onClick={() => set(fixed ? { rotation: 0 } : { tareYaw: measured, rotation: 0 })}>Tare rotation</button>
      </div>
      <label className="dd-row"><span>Orientación</span>
        <select value={d.orientation} onChange={(e) => set({ orientation: e.target.value })}>{ORIENTATIONS.map((o) => <option key={o}>{o}</option>)}</select>
      </label>
    </div>
  )
}
