import { ADI_DEVICES, adiDef, adiFits, adiOwner } from '../devices/adi/adi.ts'
import { DEVICES, deviceDef } from '../devices/registry.ts'
import { useDevices } from '../store/devices.ts'
import { triportText, useTriports } from '../store/triports.ts'

// Editor externo del puerto seleccionado: conectar/desconectar un dispositivo y editar sus datos con el editor de su tipo
export function DevicePanel() {
  const { smart, adi, selected, connect, setData, connectAdi, setAdiData, select } = useDevices()
  const triport = useTriports((s) => (selected?.kind === 'adi' ? s.ports[selected.n - 1] : undefined))
  if (!selected) return <div className="dev-empty">Selecciona un puerto en el Brain.</div>
  const label = selected.kind === 'smart' ? `Puerto ${selected.n}` : `Puerto ${'ABCDEFGH'[selected.n - 1]}`
  const head = <div className="dev-head"><span className="codicon codicon-plug" />{label}</div>

  if (selected.kind === 'adi') {
    const i = selected.n - 1, o = adiOwner(adi, i), d = o >= 0 ? adi[o] : null, def = d && adiDef(d.type)
    const mode = <div className="dev-note">Pantalla Triports: <b>{triport && triportText(triport)[0]}</b>.</div>
    if (!d)
      return (
        <div className="dev">
          {head}
          <div className="dev-note">Vacío. Conecta un dispositivo de 3 hilos (no aparece en la pantalla del Brain: solo cambia lo que enseña Triports):</div>
          <div className="dev-types">
            {ADI_DEVICES.map((t) => (
              <button key={t.type} className="dev-type" disabled={!adiFits(adi, i, t.ports)} title={t.ports === 2 && !adiFits(adi, i, 2) ? 'Ocupa 2 puertos: el primero debe ser A, C, E o G y el siguiente estar libre' : undefined}
                onClick={() => connectAdi(selected.n, { type: t.type, data: structuredClone(t.defaults) })}>
                <img src={t.icon} alt="" />{t.name}{t.ports === 2 && ' (2 cables)'}
              </button>
            ))}
          </div>
          {mode}
        </div>
      )
    return (
      <div className="dev">
        {head}
        <div className="dev-title">{def?.name ?? d.type}</div>
        {o !== i && <div className="dev-note">Este puerto es la segunda mitad de un dispositivo de 2 cables. <button className="dev-type" onClick={() => select({ kind: 'adi', n: o + 1 })}>Ir al puerto {'ABCDEFGH'[o]}</button></div>}
        {o === i && (def ? <def.Editor port={selected.n} data={d.data} set={(p) => setAdiData(selected.n, p)} /> : <div className="dev-note">Tipo desconocido: {d.type}</div>)}
        {o === i && mode}
        {o === i && <button className="dev-off" onClick={() => connectAdi(selected.n, null)}><span className="codicon codicon-debug-disconnect" /> Desconectar</button>}
      </div>
    )
  }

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
