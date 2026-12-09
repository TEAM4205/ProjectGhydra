import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num, Tilt } from '../ui.tsx'
import { drive, FOV, HALF, LIMIT, wrap, type Gps, type Mode } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }

const S = 160 // píxeles del lienzo por metro
const CS = 2 * HALF * S
const FT = 0.3048
const BODY = 0.18 // semilado del robot (m)
const HANDLE = 0.42 // m
const MAX_PUSH = 3 // m/s
const rad = Math.PI / 180
const KEYS: Record<string, [number, number]> = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }

function Playground({ d, set }: { d: Gps; set: Props['set'] }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const live = useRef({ d, set }); live.current = { d, set }
  const drag = useRef<{ what: 'robot' | 'handle'; ox: number; oy: number; trail: { x: number; y: number; t: number }[] } | null>(null)

  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    const px = (m: number) => (m + HALF) * S, py = (m: number) => (HALF - m) * S
    g.fillStyle = '#141414'; g.fillRect(0, 0, CS, CS)
    g.lineWidth = 1
    // cuadrícula: un pie (fina) y una baldosa de 2 pies (gruesa); ejes en cian
    for (let i = -6; i <= 6; i++) {
      const m = i * FT, major = i % 2 === 0
      g.strokeStyle = major ? '#3a3a3a' : '#242424'
      g.beginPath(); g.moveTo(px(m), 0); g.lineTo(px(m), CS); g.moveTo(0, py(m)); g.lineTo(CS, py(m)); g.stroke()
    }
    g.strokeStyle = '#3fb0cf'; g.beginPath(); g.moveTo(px(0), 0); g.lineTo(px(0), CS); g.moveTo(0, py(0)); g.lineTo(CS, py(0)); g.stroke()
    g.strokeStyle = '#777'; g.lineWidth = 3; g.strokeRect(0, 0, CS, CS)
    const { pose: P } = d, a = P.h * rad // adelante = (sin h, cos h)
    // cono de la cámara
    g.fillStyle = 'rgba(255,255,255,.07)'
    g.beginPath(); g.moveTo(px(P.x), py(P.y))
    for (const k of [-FOV, FOV]) g.lineTo(px(P.x + Math.sin((P.h + k) * rad) * 4), py(P.y + Math.cos((P.h + k) * rad) * 4))
    g.closePath(); g.fill()
    // robot (inclinado visualmente con una sombra desplazada) y su sensor
    g.save(); g.translate(px(P.x), py(P.y)); g.rotate(a)
    const sh = Math.sin(d.roll * rad) * 10, sv = Math.sin(d.pitch * rad) * 10
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-BODY * S + sh, -BODY * S - sv, 2 * BODY * S, 2 * BODY * S)
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2
    g.beginPath(); g.roundRect(-BODY * S, -BODY * S, 2 * BODY * S, 2 * BODY * S, 6); g.fill(); g.stroke()
    g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(0, -BODY * S + 8); g.lineTo(9, -BODY * S + 26); g.lineTo(-9, -BODY * S + 26); g.fill()
    g.fillStyle = '#00acd7'; g.fillRect(d.offset.x * S - 5, -d.offset.y * S - 5, 10, 10) // sensor: x a la derecha, y hacia delante
    g.strokeStyle = '#1ba1e2'; g.beginPath(); g.moveTo(0, -BODY * S); g.lineTo(0, -HANDLE * S); g.stroke()
    g.fillStyle = '#1ba1e2'; g.beginPath(); g.arc(0, -HANDLE * S, 6, 0, 7); g.fill()
    g.restore()
  }, [d])

  const world = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect()
    return { x: ((e.clientX - b.left) / b.width) * 2 * HALF - HALF, y: HALF - ((e.clientY - b.top) / b.height) * 2 * HALF }
  }
  const down = (e: RPointerEvent) => {
    cv.current!.focus()
    const { x, y } = world(e), P = live.current.d.pose, a = P.h * rad
    const hx = P.x + Math.sin(a) * HANDLE, hy = P.y + Math.cos(a) * HANDLE
    const what = Math.hypot(x - hx, y - hy) < 0.07 ? 'handle' : Math.hypot(x - P.x, y - P.y) < BODY * 1.5 ? 'robot' : null
    if (!what) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { what, ox: P.x - x, oy: P.y - y, trail: [{ x, y, t: performance.now() }] }
  }
  const move = (e: RPointerEvent) => {
    const s = drag.current
    if (!s) return
    const { d: cur, set: put } = live.current, { x, y } = world(e), now = performance.now(), P = cur.pose
    const clamp = (v: number) => Math.min(LIMIT, Math.max(-LIMIT, v))
    if (s.what === 'robot') {
      s.trail.push({ x, y, t: now }); while (s.trail.length > 2 && now - s.trail[0].t > 100) s.trail.shift()
      put({ pose: { ...P, x: clamp(x + s.ox), y: clamp(y + s.oy), vx: 0, vy: 0 } })
    } else put({ pose: { ...P, h: Math.round(wrap(Math.atan2(x - P.x, y - P.y) / rad) * 100) / 100, vx: 0, vy: 0 } })
  }
  const up = () => {
    const s = drag.current
    drag.current = null
    if (s?.what !== 'robot') return
    // Empujón: la velocidad que llevaba el puntero en los últimos 100 ms
    const a = s.trail[0], b = s.trail[s.trail.length - 1], dt = (b.t - a.t) / 1000
    if (dt < 0.01 || performance.now() - b.t > 80) return
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt
    const sp = Math.hypot(vx, vy)
    if (sp > MAX_PUSH) { vx *= MAX_PUSH / sp; vy *= MAX_PUSH / sp }
    live.current.set({ pose: { ...live.current.d.pose, vx, vy } })
  }
  const key = (e: React.KeyboardEvent, on: boolean) => {
    const k = KEYS[e.key]
    if (!k) return
    e.preventDefault()
    if (k[0]) drive.f = on ? k[0] : drive.f === k[0] ? 0 : drive.f
    if (k[1]) drive.t = on ? k[1] : drive.t === k[1] ? 0 : drive.t
  }
  useEffect(() => () => { drive.f = drive.t = 0 }, [])
  const wheel = (e: React.WheelEvent) => {
    const { x, y } = world(e), P = live.current.d.pose
    if (Math.hypot(x - P.x, y - P.y) < BODY * 1.5) live.current.set({ pose: { ...P, h: wrap(P.h + Math.sign(e.deltaY) * 5) } })
  }
  return (
    <canvas ref={cv} className="dd-cv sq" width={CS} height={CS} tabIndex={0}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
      onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={() => { drive.f = drive.t = 0 }} />
  )
}

const v3 = (p: { x: number; y: number; z: number }, s: (v: number) => string) => `${s(p.x)}, ${s(p.y)}, ${s(p.z)}`

export function Editor({ data, set }: Props) {
  const d = data as unknown as Gps
  const fixed = d.mode === 'fixed'
  const mode = (m: Mode) => (
    <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set(m === 'playground' ? { mode: m, pose: { ...d.status, vx: 0, vy: 0 } } : { mode: m })}>
      {m === 'fixed' ? 'Fijo' : 'Playground'}
    </button>
  )
  const st = (k: 'x' | 'y' | 'h', v: number) => set({ status: { ...d.status, [k]: v }, ...(k === 'h' ? { yaw: v } : {}) })
  const vec = (key: 'accel' | 'gyro', label: string, min: number, max: number, step: number, unit: string) =>
    (['x', 'y', 'z'] as const).map((c) => <Num key={key + c} label={`${label} ${c.toUpperCase()}`} unit={unit} min={min} max={max} step={step} value={d[key][c]} onChange={(v) => set({ [key]: { ...d[key], [c]: v } })} />)
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      {fixed ? (
        <>
          <div className="dd-h">Status</div>
          <Num label="X" unit="m" min={-3.7} max={3.7} step={0.01} value={d.status.x} onChange={(v) => st('x', v)} />
          <Num label="Y" unit="m" min={-3.7} max={3.7} step={0.01} value={d.status.y} onChange={(v) => st('y', v)} />
          <Num label="Heading" unit="°" min={-180} max={180} step={0.01} value={d.status.h} onChange={(v) => st('h', v)} />
        </>
      ) : (
        <>
          <Playground d={d} set={set} />
          <div className="dev-note">Arrastra el robot para moverlo; si lo sueltas en movimiento, sale empujado. Su punto azul lo gira (o la rueda sobre él). Con el lienzo enfocado, ↑↓ avanzan y ←→ giran.</div>
          <div className="dd-read">
            <span>X <b>{d.status.x.toFixed(2)} m</b></span><span>Y <b>{d.status.y.toFixed(2)} m</b></span>
            <span>Heading <b>{d.status.h.toFixed(2)}°</b></span><span>Yaw <b>{d.yaw.toFixed(2)}°</b></span>
            <span>Accel <b>{v3(d.accel, (v) => v.toFixed(2))}</b></span><span>Gyro <b>{v3(d.gyro, (v) => v.toFixed(1))}</b></span>
          </div>
        </>
      )}
      <div className="dd-h">Sensor</div>
      <Num label="Offset X" unit="m" min={-0.5} max={0.5} step={0.01} value={d.offset.x} onChange={(v) => set({ offset: { ...d.offset, x: v } })} />
      <Num label="Offset Y" unit="m" min={-0.5} max={0.5} step={0.01} value={d.offset.y} onChange={(v) => set({ offset: { ...d.offset, y: v } })} />
      <Num label="Error" unit="m" min={0} max={0.5} step={0.005} value={d.error} onChange={(v) => set({ error: v })} />
      <Num label="Pitch" unit="°" min={-90} max={90} step={0.1} value={d.pitch} onChange={(v) => set({ pitch: v })} />
      <Num label="Roll" unit="°" min={-90} max={90} step={0.1} value={d.roll} onChange={(v) => set({ roll: v })} />
      <div className="dd-tilts"><Tilt label="Pitch" deg={d.pitch} /><Tilt label="Roll" deg={d.roll} /></div>
      {fixed && (
        <>
          <Num label="Yaw" unit="°" min={-180} max={180} step={0.1} value={d.yaw} onChange={(v) => set({ yaw: v })} />
          <div className="dd-h">Raw</div>
          {vec('accel', 'Accel', -4, 4, 0.001, 'g')}
          {vec('gyro', 'Gyro', -2000, 2000, 0.1, '°/s')}
        </>
      )}
    </div>
  )
}
