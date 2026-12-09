import type { DeviceData } from '../registry.ts'
import type { AdiDef } from './adi.ts'
import { Api, MODES, Tabs, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Entrada digital (final de carrera, bumper, interruptor): 1 = pulsado/HIGH, 0 = suelto/LOW.
// shortcut: pulsado = 1 (como dice get_new_press de PROS); si el cableado real lo invierte, añadir una opción "invertido".
type D = { mode: Mode; value: 0 | 1 }
const defaults: DeviceData = { mode: 'playground', value: 0 } satisfies D

function Editor({ data, set }: Props) {
  const d = data as unknown as D
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode })} />
      {d.mode === 'fixed'
        ? <label className="dd-chk"><input type="checkbox" checked={!!d.value} onChange={(e) => set({ value: e.target.checked ? 1 : 0 })} />Pulsado (HIGH)</label>
        : (
          <>
            <button className={'dev-type' + (d.value ? ' sel' : '')} style={{ justifyContent: 'center', height: 72, fontSize: 14, borderColor: d.value ? '#1ba1e2' : undefined, touchAction: 'none' }}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); set({ value: 1 }) }} onPointerUp={() => set({ value: 0 })} onPointerCancel={() => set({ value: 0 })}>
              {d.value ? 'Pulsado' : 'Mantén pulsado'}
            </button>
            <div className="dev-note">Se comporta como el bumper: vale 1 mientras lo mantienes pulsado y vuelve a 0 al soltar.</div>
          </>
        )}
      <Api cls="pros::ADIDigitalIn" rows={[
        ['get_value()', d.value ? 'HIGH (1)' : 'LOW (0)', 'Estado del pin.'],
      ]} />
      <div className="dev-note">get_new_press() devuelve 1 solo en el flanco 0 → 1 desde su última llamada: lo calcula el programa, no el sensor.</div>
    </div>
  )
}

export const digitalIn: AdiDef = { type: 'digitalIn', name: 'Digital In', icon: icons.digitalIn, ports: 1, defaults, triport: (d) => ['digitalIn', (d as unknown as D).value], Editor }
