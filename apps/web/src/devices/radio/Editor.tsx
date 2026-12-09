import { radioCount, radioPort, useDevices } from '../../store/devices.ts'
import { useSystem } from '../../store/system.ts'
import type { DeviceData } from '../registry.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
const STATE = {
  idle: { name: 'Standby', note: 'LED rojos fijos' },
  transfer: { name: 'Transferencia de datos', note: 'LED rojos parpadeando (subiendo o escribiendo un programa)' },
  running: { name: 'Dentro de un programa', note: 'LED verde parpadeando' },
}

export function Editor({ port }: Props) {
  const smart = useDevices((s) => s.smart)
  const activity = useSystem((s) => s.activity)
  const first = radioPort(smart), count = radioCount(smart), active = first === port
  // Una radio que no es la primera se queda siempre en standby
  const state = active ? activity : 'idle'
  const led = state === 'running' ? 'green blink' : state === 'transfer' ? 'red blink' : 'red'
  return (
    <div className="dd">
      <svg className="radio-svg" viewBox="0 0 120 200" role="img" aria-label={`V5 Robot Radio: ${STATE[state].name}`}>
        <rect x="28" y="6" width="64" height="188" rx="12" fill="#1c1c1c" stroke="#3a3a3a" strokeWidth="2" />
        {[10, 18, 26].map((r) => <path key={r} d={`M ${60 - r} ${44 - r * 0.2} A ${r} ${r} 0 0 1 ${60 + r} ${44 - r * 0.2}`} fill="none" stroke="#4a4a4a" strokeWidth="2.5" strokeLinecap="round" />)}
        <text x="60" y="86" textAnchor="middle" fill="#8a8a8a" fontSize="16" fontWeight="700" letterSpacing="3">VEX</text>
        <rect className={'radio-led ' + led} x="34" y="104" width="14" height="8" rx="2" />
        <rect className={'radio-led ' + led} x="72" y="104" width="14" height="8" rx="2" />
        <text x="60" y="160" textAnchor="middle" fill="#555" fontSize="7">V5 Robot Radio</text>
        <rect x="46" y="178" width="28" height="10" rx="2" fill="#0e0e0e" stroke="#333" />
      </svg>
      <div className="dd-read"><span>Estado <b>{STATE[state].name}</b></span><span>{STATE[state].note}</span></div>
      <div className="dev-note">El estado de la radio lo pone el sistema y no se puede editar. Sin una radio conectada en algún puerto no hay enlace VEXnet: la opción de radio de Configuración queda desactivada.</div>
      {count > 1 && (
        <div className="dd-warn on">
          {active ? `Hay ${count} radios conectadas: solo funciona esta (la primera, puerto ${first}); las demás quedan siempre en standby.`
            : `Esta radio está en standby: la radio activa es la del puerto ${first}. Solo funciona la primera radio conectada; si la desconectas, la siguiente pasa a funcionar.`}
        </div>
      )}
    </div>
  )
}
