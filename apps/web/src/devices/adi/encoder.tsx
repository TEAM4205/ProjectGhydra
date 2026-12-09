import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, CW, CH, CYAN, MODES, RAD, Rotary, Tabs, txt, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Encoder óptico de cuadratura (2 cables: arriba en A/C/E/G y abajo en el siguiente): 360 ticks por vuelta.
// El estado físico es `pos` (grados del eje, sin límite); `zero` lo fija reset(). En 'playground' el eje gira con la mano y sigue por inercia.
type E = { mode: Mode; reversed: boolean; pos: number; zero: number; w: number; held: boolean; free: boolean }
const defaults: DeviceData = { mode: 'playground', reversed: false, pos: 0, zero: 0, w: 0, held: false, free: true } satisfies E
const sg = (d: E) => (d.reversed ? -1 : 1)
const ticks = (d: E) => Math.round(sg(d) * (d.pos - d.zero))

function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as E
  if (d.mode !== 'playground' || d.held || !d.w) return null
  const w = d.free && Math.abs(d.w) >= 0.5 ? d.w * Math.exp(-0.9 * dt) : 0
  return { w: Math.round(w * 1e3) / 1e3, pos: Math.round((d.pos + w * dt) * 1e4) / 1e4 }
}

function Editor({ data, set }: Props) {
  const d = data as unknown as E, n = ticks(d)
  const draw = (g: CanvasRenderingContext2D) => {
    const cx = CW / 2, cy = 112
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(cx, cy, 84, 0, 7); g.fill()
    g.save(); g.translate(cx, cy); g.rotate(d.pos * RAD)
    g.strokeStyle = '#9a9a9a'; g.lineWidth = 8
    for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.beginPath(); g.moveTo(0, -60); g.lineTo(0, -76); g.stroke() } // las ranuras que cuenta el sensor
    g.fillStyle = '#ff9f1a'; g.beginPath(); g.arc(0, -40, 6, 0, 7); g.fill(); g.restore()
    g.fillStyle = '#c9c9c9'; g.fillRect(cx - 9, cy - 9, 18, 18); g.fillStyle = CYAN; g.fillRect(cx - 1.5, cy - 100, 3, 12)
    txt(g, `${n} ticks · ${(n / 360).toFixed(2)} vueltas`, CW / 2, CH - 16, 13, '#fff', 'center', 700)
  }
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode, w: 0, held: false })} />
      {d.mode === 'fixed'
        ? <Num label="Ticks" min={-36000} max={36000} step={1} value={n} onChange={(v) => set({ pos: d.zero + sg(d) * v, w: 0 })} />
        : (
          <>
            <Rotary draw={draw} onTurn={(dp) => set({ pos: d.pos + dp })} onHold={(held) => set({ held, w: 0 })} onRelease={(w) => set({ w: Math.max(-1080, Math.min(1080, w)) })} />
            <div className="dev-note">Gira el eje arrastrando alrededor del centro; si lo sueltas en movimiento sigue y se frena solo. Rueda del ratón: ±5°.</div>
            <label className="dd-chk"><input type="checkbox" checked={d.free} onChange={(e) => set({ free: e.target.checked })} />Seguir girando al soltar</label>
          </>
        )}
      <label className="dd-chk"><input type="checkbox" checked={d.reversed} onChange={(e) => set({ reversed: e.target.checked })} />Invertido (reverse del constructor): cuenta en sentido contrario</label>
      <div className="dd-btns"><button className="dev-type" onClick={() => set({ zero: d.pos })}>reset()</button></div>
      <Api cls="pros::ADIEncoder" rows={[['get_value()', n, 'Ticks desde el último reset(): 360 por vuelta, negativos al girar al revés.']]} />
    </div>
  )
}

// shortcut: la pantalla Triports no enseña nada derivable de un encoder (sus 2 puertos quedan como estén); añadir si hay captura
export const encoder: AdiDef = { type: 'encoder', name: 'Encoder', icon: icons.encoder, ports: 2, defaults, tick, Editor }
