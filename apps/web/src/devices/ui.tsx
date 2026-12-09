// Piezas comunes de los editores de dispositivo
export function Num({ label, unit, min, max, step, value, onChange, disabled }: { label: string; unit?: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const put = (s: string) => { const v = parseFloat(s); if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v))) }
  return (
    <label className="dd-row">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => put(e.target.value)} />
      <input type="number" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => put(e.target.value)} />
      <em>{unit}</em>
    </label>
  )
}



// Vistas laterales del cabeceo y el alabeo: solo para ver la inclinación
export function Tilt({ label, deg }: { label: string; deg: number }) {
  return (
    <svg className="dd-tilt" viewBox="0 0 80 46" aria-label={`${label} ${deg}°`}>
      <line x1="4" y1="38" x2="76" y2="38" stroke="#444" />
      <g transform={`rotate(${-deg} 40 30)`}>
        <rect x="18" y="22" width="44" height="12" rx="3" fill="#2f2f2f" stroke="#e8e9ea" strokeWidth="1.5" />
        <circle cx="26" cy="36" r="4" fill="#555" /><circle cx="54" cy="36" r="4" fill="#555" />
        <rect x="56" y="18" width="6" height="6" fill="#00acd7" />
      </g>
      <text x="4" y="10" fontSize="9" fill="#888">{label}</text>
    </svg>
  )
}

