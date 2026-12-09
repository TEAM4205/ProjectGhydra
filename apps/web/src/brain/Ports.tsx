import { adiDef, adiOwner } from '../devices/adi/adi.ts'
import { deviceDef } from '../devices/registry.ts'
import { ADI_PORTS, SMART_PORTS, useDevices } from '../store/devices.ts'
import { triportText, useTriports } from '../store/triports.ts'

// Un botón por puerto: seleccionarlo abre su editor en el panel Dispositivo
export function Ports() {
  const { smart, adi, selected, select } = useDevices()
  const triports = useTriports((s) => s.ports)
  const used = smart.filter(Boolean).length
  return (
    <div className="ports-card">
      <div className="ports-head"><span>Smart Ports</span><em>{used}/{SMART_PORTS}</em></div>
      <div className="ports smart">
        {smart.map((d, i) => {
          const sel = selected?.kind === 'smart' && selected.n === i + 1
          return (
            <button key={i} className={'port' + (d ? ' used' : '') + (sel ? ' sel' : '')} aria-pressed={sel}
              title={`Puerto ${i + 1}: ${d ? deviceDef(d.type)?.name ?? d.type : 'vacío'}`} onClick={() => select({ kind: 'smart', n: i + 1 })}>
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="ports-head"><span>ADI (3-Wire)</span></div>
      <div className="ports adi">
        {Array.from({ length: ADI_PORTS }, (_, i) => {
          const sel = selected?.kind === 'adi' && selected.n === i + 1
          const o = adiOwner(adi, i), dev = o >= 0 ? adiDef(adi[o]!.type)?.name ?? adi[o]!.type : null
          return (
            <button key={i} className={'port adi' + (dev ? ' used' : '') + (sel ? ' sel' : '')} aria-pressed={sel}
              title={`Puerto ${'ABCDEFGH'[i]}: ${dev ? dev + ' · ' : ''}${triportText(triports[i])[0]}`} onClick={() => select({ kind: 'adi', n: i + 1 })}>
              {'ABCDEFGH'[i]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
