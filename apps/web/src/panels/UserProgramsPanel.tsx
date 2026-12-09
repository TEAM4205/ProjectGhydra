import { USER_ICON_CHOICES, USER_ICON_URL, USER_ICONS } from '../brain/usericons.ts'
import { DESC_MAX, NAME_MAX, PROGRAM_TYPES, useProgram } from '../store/programs.ts'
import { Switch } from './ConfigPanel.tsx'

// Icono del atlas encajado (sin deformar) en un cuadrado de `size` px
function Thumb({ id, size }: { id: string; size: number }) {
  const i = USER_ICONS[id]
  if (!i) return null
  const k = Math.min(1, size / Math.max(i.w, i.h))
  return (
    <span className="up-thumb" style={{ width: size, height: size }}>
      <i style={{ width: i.w, height: i.h, background: `url(${USER_ICON_URL}) -${i.x}px -${i.y}px`, transform: `translate(-50%,-50%) scale(${k})` }} />
    </span>
  )
}

export function UserProgramsPanel() {
  const { slots, selected, select, setLoaded, patch } = useProgram()
  const p = slots[selected]
  return (
    <section className="up">
      <div className="up-body">
        <div className="up-slots" role="listbox" aria-label="Slots">
          {slots.map((s, i) => (
            <button key={i} role="option" aria-selected={i === selected} className={'up-slot' + (i === selected ? ' sel' : '')} onClick={() => select(i)}
              title={s ? `${i + 1}: ${s.name}` : `Slot ${i + 1} (vacío)`}>
              <span className="up-n">{i + 1}</span>
              {s && <Thumb id={s.icon} size={30} />}
            </button>
          ))}
        </div>
        <div className="up-form">
          <Switch icon="file-code" label={`Slot ${selected + 1}: tiene programa`} on={!!p} onChange={(v) => setLoaded(selected, v)} />
          {p && (
            <>
              <div className="up-icons" role="listbox" aria-label="Icono">
                {USER_ICON_CHOICES.map(([id, names]) => (
                  <button key={id} role="option" aria-selected={p.icon === id} className={'up-ic' + (p.icon === id ? ' sel' : '')} title={names.split('/').map((n) => `USER${n}x`).join(' · ')} onClick={() => patch(selected, { icon: id })}>
                    <Thumb id={id} size={38} />
                  </button>
                ))}
              </div>
              <label className="up-field">
                <span>Nombre</span>
                <input value={p.name} maxLength={NAME_MAX} spellCheck={false} onChange={(e) => patch(selected, { name: e.target.value })} />
                <em>{p.name.length}/{NAME_MAX}</em>
              </label>
              <label className="up-field">
                <span>Descripción</span>
                <input value={p.desc} maxLength={DESC_MAX} spellCheck={false} onChange={(e) => patch(selected, { desc: e.target.value })} />
                <em>{p.desc.length}/{DESC_MAX}</em>
              </label>
              <div className="up-field">
                <span>Tipo</span>
                <div className="up-types" role="radiogroup" aria-label="Tipo de programa">
                  {PROGRAM_TYPES.map((t) => (
                    <button key={t} role="radio" aria-checked={p.type === t} className={'up-type' + (p.type === t ? ' sel' : '')} onClick={() => patch(selected, { type: t })}>{t}</button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
