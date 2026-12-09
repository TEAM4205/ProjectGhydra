import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import { ballRadius, FOV, NONE, RANGE, sizeName, WORLD, type Dist, type Mode } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }

const PX = 160 // píxeles del lienzo por metro
const CW = WORLD.w * PX, CH = WORLD.h * PX
const ROBOT_R = 0.13 // m (solo dibujo y toque)
const HANDLE = 0.36 // m: distancia del asa de giro al centro del robot
const MAX_THROW = 6 // m/s

function Playground({ d, set }: { d: Dist; set: Props['set'] }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const live = useRef({ d, set }); live.current = { d, set }
  const drag = useRef<{ what: 'ball' | 'robot' | 'handle'; ox: number; oy: number; trail: { x: number; y: number; t: number }[] } | null>(null)

  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    g.clearRect(0, 0, CW, CH)
    g.fillStyle = '#141414'; g.fillRect(0, 0, CW, CH)
    g.strokeStyle = '#222'; g.lineWidth = 1
    for (let m = 0.5; m < WORLD.w; m += 0.5) { g.beginPath(); g.moveTo(m * PX, 0); g.lineTo(m * PX, CH); g.stroke() }
    for (let m = 0.5; m < WORLD.h; m += 0.5) { g.beginPath(); g.moveTo(0, m * PX); g.lineTo(CW, m * PX); g.stroke() }
    const { robot: R, ball: B } = d, r = ballRadius(d.ballSize), seen = d.distance !== NONE
    // cono del sensor hasta su alcance
    g.fillStyle = seen ? 'rgba(67,189,224,.16)' : 'rgba(255,255,255,.05)'
    g.beginPath(); g.moveTo(R.x * PX, R.y * PX)
    g.arc(R.x * PX, R.y * PX, (RANGE / 1000) * PX, R.a - FOV, R.a + FOV); g.closePath(); g.fill()
    if (seen) {
      const k = (d.distance / 1000 + r) / Math.hypot(B.x - R.x, B.y - R.y)
      g.strokeStyle = '#43bde0'; g.lineWidth = 2
      g.beginPath(); g.moveTo(R.x * PX, R.y * PX); g.lineTo((R.x + (B.x - R.x) * k) * PX, (R.y + (B.y - R.y) * k) * PX); g.stroke()
    }
    // bola y su velocidad
    g.fillStyle = '#808080'; g.beginPath(); g.arc(B.x * PX, B.y * PX, r * PX, 0, 7); g.fill()
    if (B.vx || B.vy) { g.strokeStyle = '#ed1c24'; g.lineWidth = 2; g.beginPath(); g.moveTo(B.x * PX, B.y * PX); g.lineTo((B.x + B.vx * 0.25) * PX, (B.y + B.vy * 0.25) * PX); g.stroke() }
    // robot con su sensor y el asa de giro
    g.save(); g.translate(R.x * PX, R.y * PX); g.rotate(R.a)
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2
    g.beginPath(); g.roundRect(-ROBOT_R * PX, -ROBOT_R * PX, 2 * ROBOT_R * PX, 2 * ROBOT_R * PX, 6); g.fill(); g.stroke()
    g.fillStyle = '#00acd7'; g.fillRect(ROBOT_R * PX - 8, -6, 8, 12)
    g.strokeStyle = '#1ba1e2'; g.beginPath(); g.moveTo(ROBOT_R * PX, 0); g.lineTo(HANDLE * PX, 0); g.stroke()
    g.fillStyle = '#1ba1e2'; g.beginPath(); g.arc(HANDLE * PX, 0, 6, 0, 7); g.fill()
    g.restore()
  }, [d])

  const world = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect()
    return { x: ((e.clientX - b.left) / b.width) * WORLD.w, y: ((e.clientY - b.top) / b.height) * WORLD.h }
  }
  const down = (e: RPointerEvent) => {
    const { x, y } = world(e), { robot: R, ball: B } = live.current.d
    const hx = R.x + Math.cos(R.a) * HANDLE, hy = R.y + Math.sin(R.a) * HANDLE
    const near = (px: number, py: number, rad: number) => Math.hypot(x - px, y - py) <= rad
    const what = near(hx, hy, 0.07) ? 'handle' : near(B.x, B.y, ballRadius(live.current.d.ballSize) + 0.04) ? 'ball' : near(R.x, R.y, ROBOT_R + 0.03) ? 'robot' : null
    if (!what) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const o = what === 'ball' ? B : R
    drag.current = { what, ox: o.x - x, oy: o.y - y, trail: [{ x, y, t: performance.now() }] }
  }
  const move = (e: RPointerEvent) => {
    const s = drag.current
    if (!s) return
    const { d: cur, set: put } = live.current, { x, y } = world(e), now = performance.now()
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    if (s.what === 'ball') {
      const r = ballRadius(cur.ballSize)
      s.trail.push({ x, y, t: now }); while (s.trail.length > 2 && now - s.trail[0].t > 100) s.trail.shift()
      put({ ball: { x: clamp(x + s.ox, r, WORLD.w - r), y: clamp(y + s.oy, r, WORLD.h - r), vx: 0, vy: 0 } })
    } else if (s.what === 'robot') put({ robot: { ...cur.robot, x: clamp(x + s.ox, ROBOT_R, WORLD.w - ROBOT_R), y: clamp(y + s.oy, ROBOT_R, WORLD.h - ROBOT_R) } })
    else put({ robot: { ...cur.robot, a: Math.atan2(y - cur.robot.y, x - cur.robot.x) } })
  }
  const up = () => {
    const s = drag.current
    drag.current = null
    if (s?.what !== 'ball') return
    // Lanzamiento: la velocidad con que se movía el puntero en los últimos 100 ms
    const a = s.trail[0], b = s.trail[s.trail.length - 1], dt = (b.t - a.t) / 1000
    if (dt < 0.01 || performance.now() - b.t > 80) return
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt
    const sp = Math.hypot(vx, vy)
    if (sp > MAX_THROW) { vx *= MAX_THROW / sp; vy *= MAX_THROW / sp }
    live.current.set({ ball: { ...live.current.d.ball, vx, vy } })
  }
  // Rueda sobre la bola: tamaño
  const wheel = (e: React.WheelEvent) => {
    const { x, y } = world(e), { ball: B, ballSize } = live.current.d
    if (Math.hypot(x - B.x, y - B.y) > ballRadius(ballSize) + 0.04) return
    live.current.set({ ballSize: Math.min(400, Math.max(5, ballSize - Math.sign(e.deltaY) * 10)) })
  }

  return (
    <canvas ref={cv} className="dd-cv" width={CW} height={CH} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} />
  )
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Dist
  const fixed = d.mode === 'fixed'
  const none = d.distance === NONE
  const mode = (m: Mode) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set({ mode: m })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      {fixed ? (
        <>
          <label className="dd-chk"><input type="checkbox" checked={none} onChange={(e) => set(e.target.checked ? { distance: NONE, size: 0, velocity: 0, confidence: 0 } : { distance: 500, size: 75, confidence: 63 })} />Sin objeto (9999)</label>
          <Num label="Distance" unit="mm" min={0} max={RANGE} step={1} value={none ? RANGE : d.distance} disabled={none} onChange={(v) => set({ distance: v, confidence: v > 200 ? 63 : 10 })} />
          <Num label="Size" min={0} max={400} step={1} value={d.size} disabled={none} onChange={(v) => set({ size: v })} />
          <Num label="Velocity" unit="m/s" min={-5} max={5} step={0.01} value={d.velocity} disabled={none} onChange={(v) => set({ velocity: v })} />
          <Num label="Confidence" min={0} max={63} step={1} value={d.confidence} disabled={none} onChange={(v) => set({ confidence: v })} />
        </>
      ) : (
        <>
          <Playground d={d} set={set} />
          <div className="dev-note">Arrastra la bola para moverla y suéltala en movimiento para lanzarla (rueda sobre ella: tamaño). Arrastra el robot, y su punto azul para girarlo.</div>
          <Num label="Ball size" min={5} max={400} step={1} value={d.ballSize} onChange={(v) => set({ ballSize: v })} />
          <div className="dd-read">
            <span>Distance <b>{d.distance} mm</b></span><span>Size <b>{sizeName(d.size)} ({d.size})</b></span>
            <span>Velocity <b>{d.velocity.toFixed(2)} m/s</b></span><span>Confidence <b>{d.confidence}</b></span>
          </div>
          <button className="dev-type" onClick={() => set({ ball: { ...d.ball, vx: 0, vy: 0 } })}>Detener la bola</button>
        </>
      )}
    </div>
  )
}
