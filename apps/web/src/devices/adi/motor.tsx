import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, CW, CH, CYAN, RAD, Rotary, txt, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Motor de 3 hilos (Cortex, con Motor Controller 29): set_value(-127..127), sin realimentación. El eje gira con inercia hacia la velocidad pedida.
// shortcut: 100 rpm a 127 y respuesta de primer orden de 0,25 s, inventados; ajustar con el motor real.
type M = { speed: number; pos: number; w: number }
const defaults: DeviceData = { speed: 0, pos: 0, w: 0 } satisfies M
const MAX_DPS = 600 // 100 rpm

function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as M, goal = (d.speed / 127) * MAX_DPS
  if (d.w === 0 && goal === 0) return null
  let w = d.w + (goal - d.w) * (1 - Math.exp(-dt / 0.25))
  if (Math.abs(w - goal) < 0.5) w = goal
  return { w: Math.round(w * 100) / 100, pos: Math.round(((d.pos + w * dt) % 360) * 100) / 100 }
}

function Editor({ data, set }: Props) {
  const d = data as unknown as M
  const draw = (g: CanvasRenderingContext2D) => {
    const cx = CW / 2, cy = 112
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(cx, cy, 80, 0, 7); g.fill()
    g.save(); g.translate(cx, cy); g.rotate(d.pos * RAD); g.strokeStyle = '#9a9a9a'; g.lineWidth = 8
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(14, 0); g.lineTo(70, 0); g.stroke() }
    g.fillStyle = '#ff9f1a'; g.beginPath(); g.arc(0, -70, 6, 0, 7); g.fill(); g.restore()
    g.fillStyle = '#c9c9c9'; g.fillRect(cx - 9, cy - 9, 18, 18)
    g.fillStyle = CYAN; g.fillRect(cx - 1.5, cy - 98, 3, 12)
    txt(g, `${d.speed} → ${Math.round(d.w / 6)} rpm`, CW / 2, CH - 16, 13, '#fff', 'center', 700)
  }
  return (
    <div className="dd">
      <div className="mot-spec"><b>ADIMotor</b> · motor Cortex de 3 hilos · -127 (atrás) a 127 (adelante), sin sensor</div>
      <Rotary draw={draw} />
      <Num label="Velocidad" min={-127} max={127} step={1} value={d.speed} onChange={(speed) => set({ speed })} />
      <div className="dd-btns"><button className="dev-type" onClick={() => set({ speed: 0 })}>stop()</button></div>
      <div className="dev-note">Lo escribe el programa; por ahora lo cambias tú. El eje acelera y frena con inercia.</div>
      <Api cls="pros::ADIMotor" rows={[['get_value()', d.speed, 'Última velocidad pedida (no la medida: este motor no tiene encoder).']]} />
    </div>
  )
}

export const adiMotor: AdiDef = { type: 'adiMotor', name: 'ADI Motor', icon: icons.motor, ports: 1, defaults, triport: (d) => ['pwm', (d as unknown as M).speed], tick, Editor }
