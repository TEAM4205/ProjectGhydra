import { DEVICES, deviceDef } from '../devices/registry.ts'
import { useDevices } from '../store/devices.ts'
import { triportText, useTriports } from '../store/triports.ts'

// Editor externo del puerto seleccionado: conectar/desconectar un dispositivo y editar sus datos con el editor de su tipo
export function DevicePanel() {
  const { smart, selected, connect, setData } = useDevices()
  const triport = useTriports((s) => (selected?.kind === 'adi' ? s.ports[selected.n - 1] : undefined))
  if (!selected) return <div className="dev-empty">Selecciona un puerto en el Brain.</div>
  const label = selected.kind === 'smart' ? `Puerto ${selected.n}` : `Puerto ${'ABCDEFGH'[selected.n - 1]}`
  const head = <div className="dev-head"><span className="codicon codicon-plug" />{label}</div>

  if (selected.kind === 'adi')
    return (
      <div className="dev">
        {head}
        <div className="dev-note">Modo actual: <b>{triport && triportText(triport)[0]}</b>. Los dispositivos de 3 hilos llegarán más adelante.</div>
      </div>
    )

  const d = smart[selected.n - 1]
  const def = d && deviceDef(d.type)
  if (!d)
    return (
      <div className="dev">
        {head}
        <div className="dev-note">Vacío. Conecta un dispositivo:</div>
        <div className="dev-types">
          {DEVICES.map((t) => (
            <button key={t.type} className="dev-type" onClick={() => connect(selected.n, { type: t.type, data: { ...t.defaults } })}>
              <img src={t.icon} alt="" />{t.name}
            </button>
          ))}
          {!DEVICES.length && <div className="dev-note">Aún no hay tipos de dispositivo definidos.</div>}
        </div>
      </div>
    )
  return (
    <div className="dev">
      {head}
      <div className="dev-title">{def?.name ?? d.type}</div>
      {def ? <def.Editor port={selected.n} data={d.data} set={(p) => setData(selected.n, p)} /> : <div className="dev-note">Tipo desconocido: {d.type}</div>}
      <button className="dev-off" onClick={() => connect(selected.n, null)}><span className="codicon codicon-debug-disconnect" /> Desconectar</button>
    </div>
  )
}
