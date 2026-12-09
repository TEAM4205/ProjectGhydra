import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, clamp, MODES, Tabs, Trace, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Sensor analógico genérico (línea, luz, acelerómetro...): get_value() es de 12 bits (0 = 0 V, 4095 = 5 V). En 'fixed' lo pones tú;
// en 'playground' lo genera una señal (seno, triángulo, cuadrada o ruido) para probar filtros y calibración.
type Wave = 'sine' | 'triangle' | 'square' | 'noise'
type A = { mode: Mode; raw: number; base: number; wave: Wave; center: number; amp: number; hz: number; t: number }
const WAVES: [Wave, string][] = [['sine', 'Seno'], ['triangle', 'Triángulo'], ['square', 'Cuadrada'], ['noise', 'Ruido']]
const defaults: DeviceData = { mode: 'fixed', raw: 2048, base: 0, wave: 'sine', center: 2048, amp: 1000, hz: 0.5, t: 0 } satisfies A

const shape = (w: Wave, t: number, hz: number) => {
  const p = (t * hz) % 1
  return w === 'sine' ? Math.sin(2 * Math.PI * p) : w === 'triangle' ? 1 - 4 * Math.abs(p - 0.5) : w === 'square' ? (p < 0.5 ? 1 : -1) : Math.random() * 2 - 1
}
function tick(raw: DeviceData, dt: number): DeviceData | null {
  const d = raw as unknown as A
  if (d.mode !== 'playground') return null
  const t = Math.round((d.t + dt) * 1000) / 1000
  return { t, raw: clamp(Math.round(d.center + d.amp * shape(d.wave, t, d.hz)), 0, 4095) }
}

function Editor({ data, set }: Props) {
  const d = data as unknown as A, fix = d.mode === 'fixed'
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode })} />
      <div className="mot-spec"><b>ADIAnalogIn</b> · 12 bits: 0 = 0 V, 4095 = 5 V · ahora {(d.raw / 4095 * 5).toFixed(2)} V</div>
      {fix ? <Num label="Valor" min={0} max={4095} step={1} value={d.raw} onChange={(raw) => set({ raw })} /> : (
        <>
          <Tabs value={d.wave} items={WAVES} onChange={(wave) => set({ wave })} />
          <Trace value={d.raw} min={0} max={4095} />
          <Num label="Centro" min={0} max={4095} step={1} value={d.center} onChange={(center) => set({ center })} />
          <Num label="Amplitud" min={0} max={2048} step={1} value={d.amp} onChange={(amp) => set({ amp })} />
          <Num label="Frecuencia" unit="Hz" min={0.1} max={5} step={0.1} value={d.hz} onChange={(hz) => set({ hz })} />
        </>
      )}
      <div className="dd-btns"><button className="dev-type" onClick={() => set({ base: d.raw })}>calibrate()</button><button className="dev-type" onClick={() => set({ base: 0 })}>Quitar calibración</button></div>
      <div className="dev-note">calibrate() guarda la lectura de este momento como referencia (en el robot promedia 0,5 s: aquí es instantánea).</div>
      <Api cls="pros::ADIAnalogIn" rows={[
        ['get_value()', d.raw, 'Lectura de 12 bits, 0–4095.'],
        ['get_value_calibrated()', clamp(d.raw - d.base, -4095, 4095), 'Diferencia con la referencia de calibrate(), de −4095 a 4095.'],
        ['get_value_calibrated_HR()', clamp((d.raw - d.base) * 4, -16384, 16384), 'Igual con más precisión, de −16384 a 16384 (la lectura × 4).'],
      ]} />
    </div>
  )
}

// shortcut: la versión HR es la lectura × 4 (el rango −16384..16384 de la documentación); confirmar con el SDK de PROS
export const analogIn: AdiDef = { type: 'analogIn', name: 'Analog In', icon: icons.analogIn, ports: 1, defaults, triport: (d) => ['analogIn', (d as unknown as A).raw], tick, Editor }
