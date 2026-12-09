import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, clamp, CW, CYAN, MODES, RAD, Rotary, Tabs, txt, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Potenciómetro: gira solo dentro de su recorrido (250° el original, 330° el V2) y da una lectura analógica proporcional.
type Kind = 'edr' | 'v2'
type P = { mode: Mode; kind: Kind; angle: number }
const RANGE: Record<Kind, number> = { edr: 250, v2: 330 }
const defaults: DeviceData = { mode: 'playground', kind: 'edr', angle: 125 } satisfies P
const adc = (d: P) => Math.round((d.angle / RANGE[d.kind]) * 4095)

function Editor({ data, set }: Props) {
  const d = data as unknown as P, R = RANGE[d.kind]
  const draw = (g: CanvasRenderingContext2D) => {
    const cx = CW / 2, cy = 120, r = 90, a0 = (-R / 2 - 90) * RAD
    g.strokeStyle = '#3c3c3c'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, r, a0, (R / 2 - 90) * RAD); g.stroke()
    g.strokeStyle = CYAN; g.beginPath(); g.arc(cx, cy, r, a0, (d.angle - R / 2 - 90) * RAD); g.stroke()
    g.fillStyle = '#2b2b2b'; g.strokeStyle = '#9a9a9a'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 62, 0, 7); g.fill(); g.stroke()
    const t = (d.angle - R / 2) * RAD
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(t) * 56, cy - Math.cos(t) * 56); g.stroke()
    txt(g, `${d.angle.toFixed(1)}° de ${R}° · lectura ${adc(d)}`, CW / 2, 238, 13, '#fff', 'center', 700)
  }
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode })} />
      <Tabs value={d.kind} items={[['edr', 'Original (250°)'], ['v2', 'V2 (330°)']]} onChange={(kind) => set({ kind, angle: clamp(d.angle, 0, RANGE[kind]) })} />
      {d.mode === 'fixed'
        ? <Num label="Ángulo" unit="°" min={0} max={R} step={0.1} value={d.angle} onChange={(angle) => set({ angle })} />
        : <><Rotary draw={draw} cy={120} onTurn={(dp) => set({ angle: clamp(d.angle + dp, 0, R) })} /><div className="dev-note">Gira la perilla arrastrando alrededor de su centro (o con la rueda del ratón); se detiene en los topes.</div></>}
      <Api cls="pros::ADIPotentiometer" rows={[
        ['get_angle()', Math.round(d.angle * 10), 'Ángulo en décimas de grado: 0–2500 el original, 0–3300 el V2.'],
        ['get_value()', adc(d), 'Lectura analógica de 12 bits, 0–4095 (la que ve la pantalla Triports).'],
      ]} />
    </div>
  )
}

export const potentiometer: AdiDef = { type: 'potentiometer', name: 'Potentiometer', icon: icons.potentiometer, ports: 1, defaults, triport: (d) => ['analogIn', adc(d as unknown as P)], Editor }
