import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Salida analógica: la escribe el programa (0 = 0 V, 4095 = 5 V). Mientras no haya programa, se prueba a mano.
type A = { value: number }
const defaults: DeviceData = { value: 0 } satisfies A

function Editor({ data, set }: Props) {
  const v = (data as unknown as A).value
  return (
    <div className="dd">
      <div className="mot-spec"><b>ADIAnalogOut</b> · 0–4095 → 0–5 V · ahora {(v / 4095 * 5).toFixed(2)} V</div>
      <Num label="Valor" min={0} max={4095} step={1} value={v} onChange={(value) => set({ value })} />
      <div className="dev-note">Lo escribe el programa; por ahora lo cambias tú.</div>
      <Api cls="pros::ADIAnalogOut" rows={[['set_value()', v, 'Último valor escrito, 0–4095.']]} />
    </div>
  )
}

export const analogOut: AdiDef = { type: 'analogOut', name: 'Analog Out', icon: icons.analogOut, ports: 1, defaults, triport: (d) => ['analogOut', (d as unknown as A).value], Editor }
