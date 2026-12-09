import type { DeviceData } from '../registry.ts'
import type { AdiDef } from './adi.ts'
import { Api, Tabs, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Salida digital (LED, solenoide de neumática): la escribe el programa con set_value(). Mientras no haya programa, se prueba a mano.
type Kind = 'lamp' | 'piston'
type D = { kind: Kind; value: 0 | 1 }
const defaults: DeviceData = { kind: 'piston', value: 0 } satisfies D

function Editor({ data, set }: Props) {
  const d = data as unknown as D, on = !!d.value
  return (
    <div className="dd">
      <Tabs value={d.kind} items={[['piston', 'Cilindro'], ['lamp', 'LED']]} onChange={(kind) => set({ kind })} />
      <svg viewBox="0 0 200 90" className="dd-cv" style={{ aspectRatio: '20 / 9', cursor: 'default' }} aria-label={on ? 'HIGH' : 'LOW'}>
        {d.kind === 'lamp' ? (
          <>
            <circle cx="100" cy="45" r={on ? 34 : 0} fill="#f1c40f" opacity=".25" />
            <circle cx="100" cy="45" r="20" fill={on ? '#f1c40f' : '#2b2b2b'} stroke="#9a9a9a" strokeWidth="2" />
          </>
        ) : (
          <>
            <rect x="30" y="30" width="80" height="30" rx="3" fill="#2b2b2b" stroke="#9a9a9a" strokeWidth="2" />
            <rect x={on ? 110 : 80} y="42" width={on ? 60 : 30} height="6" fill="#cfd8dc" style={{ transition: 'all .25s' }} />
            <rect x={on ? 168 : 138} y="34" width="6" height="22" fill="#1ba1e2" style={{ transition: 'all .25s' }} />
          </>
        )}
      </svg>
      <button className="dev-type" onClick={() => set({ value: on ? 0 : 1 })}>set_value({on ? 'LOW' : 'HIGH'})</button>
      <div className="dev-note">Lo escribe el programa; por ahora lo cambias tú.</div>
      <Api cls="pros::ADIDigitalOut" rows={[['set_value()', on ? 'HIGH (1)' : 'LOW (0)', 'Último valor escrito.']]} />
    </div>
  )
}

export const digitalOut: AdiDef = { type: 'digitalOut', name: 'Digital Out', icon: icons.digitalOut, ports: 1, defaults, triport: (d) => [(d as unknown as D).value ? 'digitalHigh' : 'digitalLow', (d as unknown as D).value], Editor }
