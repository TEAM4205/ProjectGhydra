import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'

// Piezas comunes de los editores ADI
export type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
export type Mode = 'fixed' | 'playground'
export const MODES: [Mode, string][] = [['fixed', 'Fijo'], ['playground', 'Playground']]
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const RAD = Math.PI / 180
export const CYAN = '#43bde0', MUTED = '#777'

export function Tabs<T extends string>({ value, items, onChange }: { value: T; items: [T, string][]; onChange: (v: T) => void }) {
  return <div className="up-types">{items.map(([k, l]) => <button key={k} className={'up-type' + (value === k ? ' sel' : '')} onClick={() => onChange(k)}>{l}</button>)}</div>
}

// Qué lee el programa: [llamada, valor, explicación]
export function Api({ cls, rows }: { cls: string; rows: [string, string | number, string][] }) {
  return (
    <details className="mot-sec" open>
      <summary>Lo que lee el programa ({cls})</summary>
      <div className="mot-api">{rows.map(([f, v, h]) => <div key={f} title={h}><code>{f}</code><b>{v}</b><span>{h}</span></div>)}</div>
    </details>
  )
}

export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 400) {
  g.font = `${weight} ${size}px system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y)
}

// Lienzo de 5:4 (el aspecto que fuerza .dd-cv) con el que se gira un eje arrastrando alrededor de (cx, cy).
// onTurn recibe los grados girados en cada movimiento; onRelease, la velocidad con que iba el puntero al soltar (°/s). Sin onTurn solo dibuja.
export const CW = 320, CH = 256
export function Rotary({ draw, onTurn, onRelease, onHold, cx = CW / 2, cy = CH / 2 }: {
  draw: (g: CanvasRenderingContext2D) => void; onTurn?: (deg: number) => void; onRelease?: (vel: number) => void; onHold?: (held: boolean) => void; cx?: number; cy?: number
}) {
  const cv = useRef<HTMLCanvasElement>(null)
  const live = useRef({ onTurn, onRelease, onHold }); live.current = { onTurn, onRelease, onHold }
  const s = useRef<{ last: number; p: number; trail: { p: number; t: number }[] } | null>(null)
  useEffect(() => { const g = cv.current!.getContext('2d')!; g.fillStyle = '#141414'; g.fillRect(0, 0, CW, CH); draw(g) })
  const ang = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect()
    return Math.atan2(((e.clientX - b.left) / b.width) * CW - cx, cy - ((e.clientY - b.top) / b.height) * CH) / RAD
  }
  const move = (e: RPointerEvent) => {
    if (!s.current) return
    const a = ang(e), dp = ((a - s.current.last + 540) % 360) - 180, t = performance.now()
    s.current.last = a; s.current.p += dp; s.current.trail.push({ p: s.current.p, t })
    while (s.current.trail.length > 2 && t - s.current.trail[0].t > 100) s.current.trail.shift()
    live.current.onTurn?.(dp)
  }
  const up = () => {
    const k = s.current; s.current = null
    if (!k) return
    const a = k.trail[0], b = k.trail[k.trail.length - 1], dt = a && b ? (b.t - a.t) / 1000 : 0
    live.current.onHold?.(false)
    live.current.onRelease?.(dt > 0.01 && performance.now() - b.t < 80 ? (b.p - a.p) / dt : 0)
  }
  if (!onTurn) return <canvas ref={cv} className="dd-cv" style={{ cursor: 'default' }} width={CW} height={CH} />
  return <canvas ref={cv} className="dd-cv" width={CW} height={CH}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.current = { last: ang(e), p: 0, trail: [] }; live.current.onHold?.(true) }}
    onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e) => live.current.onTurn?.(Math.sign(e.deltaY) * 5)} />
}

// Últimos ~4 s de una lectura (se añade una muestra cada vez que el editor se repinta, es decir, cada 50 ms en el playground)
export function Trace({ value, min, max }: { value: number; min: number; max: number }) {
  const cv = useRef<HTMLCanvasElement>(null), buf = useRef<number[]>([])
  useEffect(() => {
    const b = buf.current; b.push(value); if (b.length > 80) b.shift()
    const g = cv.current!.getContext('2d')!
    g.fillStyle = '#141414'; g.fillRect(0, 0, 320, 96)
    g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath()
    b.forEach((v, i) => { const y = 90 - ((v - min) / (max - min)) * 84; if (i) g.lineTo(i * 4, y); else g.moveTo(0, y) })
    g.stroke()
  })
  return <canvas ref={cv} className="dd-cv" style={{ aspectRatio: '10 / 3', cursor: 'default' }} width={320} height={96} />
}
