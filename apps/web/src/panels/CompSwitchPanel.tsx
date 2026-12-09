import { compMode, useBrain } from '../store/brain.ts'

const LABEL = { disabled: 'Disabled', driver: 'Driver', autonomous: 'Autonomous' }

// Interruptor deslizante vertical del Competition Switch: arriba = on
function Slide(p: { up: string; down: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={'cs-slide' + (p.disabled ? ' off' : '')}>
      <span className={p.on ? 'act' : ''}>{p.up}</span>
      <button type="button" role="switch" aria-checked={p.on} aria-label={`${p.up} / ${p.down}`} disabled={p.disabled}
        className={'cs-knob' + (p.on ? ' up' : '')} onClick={() => p.onChange(!p.on)}><i /></button>
      <span className={p.on ? '' : 'act'}>{p.down}</span>
    </div>
  )
}

export function CompSwitchPanel() {
  const b = useBrain()
  const mode = compMode(b)
  return (
    <section className="pane">
      <div className="cs">
        <div className="cs-switches">
          <Slide up="ENABLE" down="DISABLE" on={b.compEnabled} onChange={b.setCompEnabled} />
          <Slide up="DRIVER" down="AUTONOMOUS" on={b.compDriver} onChange={b.setCompDriver} disabled={!b.compEnabled} />
        </div>
        <div className="cs-brand"><b>VEXnet</b><span>COMPETITION SWITCH</span></div>
        <div className={'cs-mode ' + mode}>{mode && LABEL[mode]}</div>
      </div>
    </section>
  )
}
