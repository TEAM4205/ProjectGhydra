import { TEAM_RE, useBrain } from '../store/brain.ts'
import { linkState, radioPort, useDevices } from '../store/devices.ts'

export function Switch(p: { icon: string; label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={p.on} disabled={p.disabled} title={p.hint} className={'ctl-switch' + (p.on ? ' on' : '')} onClick={() => p.onChange(!p.on)}>
      <span className={'codicon codicon-' + p.icon} />
      <span className="ctl-label">{p.label}</span>
      <span className="ctl-hint">{p.hint}</span>
      <span className="ctl-track"><i /></span>
    </button>
  )
}

export function ConfigPanel() {
  const b = useBrain()
  const smart = useDevices((s) => s.smart)
  const hasRadio = radioPort(smart) > 0, { radioOn } = linkState(smart, b)
  const teamOk = TEAM_RE.test(b.team)
  return (
    <section className="pane cfg">
      <div className="ctl-config">
        <div className="ctl-title"><span className="codicon codicon-circuit-board" /> Brain</div>
        <label className={'ctl-field' + (b.team && !teamOk ? ' bad' : '')}>
          <span className="codicon codicon-organization" />
          <span className="ctl-label">Team Number</span>
          <input value={b.team} onChange={(e) => b.setTeam(e.target.value)} placeholder="4205J" maxLength={6} spellCheck={false}
            aria-invalid={!!b.team && !teamOk} title="12345A o ABCDE1 (2 a 6 caracteres)" />
        </label>
        {b.team && !teamOk && <div className="ctl-error">Formato: 12345A o ABCDE1 (2 a 6 caracteres)</div>}
        <label className="ctl-field">
          <span className="codicon codicon-tag" />
          <span className="ctl-label">Robot Name</span>
          <input value={b.robot} onChange={(e) => b.setRobot(e.target.value)} maxLength={16} spellCheck={false} />
        </label>
        <Switch icon="save" label="Tarjeta SD" on={b.sd} onChange={b.setSd} />
      </div>

      <div className="ctl-config">
        <div className="ctl-title"><span className="codicon codicon-game" /> Controles</div>
        <Switch icon="broadcast" label="Radio VEXnet" on={b.radio && hasRadio} onChange={b.setRadio} disabled={!hasRadio}
          hint={!hasRadio ? 'Conecta antes una radio' : undefined} />
        <Switch icon="game" label="Control principal (radio)" on={radioOn && b.main} onChange={b.setMain} disabled={!radioOn}
          hint={!radioOn ? 'Requiere la radio' : undefined} />
        <Switch icon="organization" label="Control partner (radio)" on={radioOn && b.partner} onChange={b.setPartner} disabled={!radioOn || !b.main}
          hint={!radioOn ? 'Requiere la radio' : !b.main ? 'Conecta antes el principal' : undefined} />
        <Switch icon="plug" label="Competition Switch" on={b.comp} onChange={b.setComp} />
      </div>
    </section>
  )
}
