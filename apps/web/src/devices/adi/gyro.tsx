import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, CW, CH, CYAN, MODES, RAD, Rotary, Tabs, txt, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Giroscopio analógico (Cortex): get_value() da el rumbo acumulado en décimas de grado × multiplicador (3600 = una vuelta), positivo en sentido horario.
// 'playground': vista cenital del robot que se gira arrastrando o con un giro continuo (°/s) para probar integraciones.
// shortcut: sin deriva ni los 1,1 s de calibración del arranque; añadirlos si hace falta probar un robot que las asuma
type G = { mode: Mode; heading: number; mult: number; rate: number; held: boolean }
const defaults: DeviceData = { mode: 'playground', heading: 0, mult: 1, rate: 0, held: false } satisfies G
const reading = (d: G) => Math.round(d.heading * 10 * d.mult * 100) / 100

function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as G
  return d.mode === 'playground' && d.rate && !d.held ? { heading: Math.round((d.heading + d.rate * dt) * 1e4) / 1e4 } : null
}

function Editor({ data, set }: Props) {
  const d = data as unknown as G
  const draw = (g: CanvasRenderingContext2D) => {
    const cx = CW / 2, cy = 112
    g.strokeStyle = '#3c3c3c'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 92, 0, 7); g.stroke()
    g.fillStyle = CYAN; g.fillRect(cx - 1.5, cy - 108, 3, 14) // norte = rumbo 0
    g.save(); g.translate(cx, cy); g.rotate(d.heading * RAD)
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.fillRect(-34, -44, 68, 88); g.strokeRect(-34, -44, 68, 88)
    g.fillStyle = '#ff0000'; g.beginPath(); g.moveTo(0, -38); g.lineTo(-12, -20); g.lineTo(12, -20); g.fill() // frente del robot
    g.restore()
    txt(g, `${(((d.heading % 360) + 360) % 360).toFixed(1)}° · acumulado ${d.heading.toFixed(1)}°`, CW / 2, CH - 16, 13, '#fff', 'center', 700)
  }
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode, held: false })} />
      {d.mode === 'fixed'
        ? <Num label="Rumbo" unit="°" min={-3600} max={3600} step={0.1} value={d.heading} onChange={(heading) => set({ heading })} />
        : (
          <>
            <Rotary draw={draw} onTurn={(dp) => set({ heading: d.heading + dp })} onHold={(held) => set({ held })} />
            <div className="dev-note">Gira el robot arrastrando alrededor de su centro (rueda del ratón: ±5°), o pon un giro continuo:</div>
            <Num label="Giro" unit="°/s" min={-360} max={360} step={1} value={d.rate} onChange={(rate) => set({ rate })} />
          </>
        )}
      <Num label="Multiplier" min={0.1} max={10} step={0.01} value={d.mult} onChange={(mult) => set({ mult })} />
      <div className="dd-btns"><button className="dev-type" onClick={() => set({ heading: 0, rate: 0 })}>reset()</button></div>
      <Api cls="pros::ADIGyro" rows={[['get_value()', reading(d), 'Rumbo acumulado en décimas de grado × multiplier: 3600 = una vuelta horaria.']]} />
    </div>
  )
}

// shortcut: la pantalla Triports no enseña nada derivable de un gyro (su puerto queda como esté); añadir si hay captura
export const gyro: AdiDef = { type: 'gyro', name: 'Gyro', icon: icons.gyro, ports: 1, defaults, tick, Editor }
