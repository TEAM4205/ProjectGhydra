import { useState } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, clamp, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Tira de LEDs direccionables: el programa pinta con set_pixel/set_all/clear y update(). Cada pixel es 0xRRGGBB (0 = apagado).
// Mientras no haya programa, se pinta a mano. shortcut: máximo 64 LEDs (no hay dato en la documentación); subir si hace falta
type L = { length: number; pixels: number[] }
const MAX = 64
const defaults: DeviceData = { length: 16, pixels: Array(16).fill(0) } satisfies L
const css = (c: number) => '#' + c.toString(16).padStart(6, '0')

function Editor({ data, set }: Props) {
  const d = data as unknown as L
  const [color, setColor] = useState('#ff0000'), [erase, setErase] = useState(false)
  const rgb = parseInt(color.slice(1), 16)
  const paint = (c: number, i?: number) => set({ pixels: d.pixels.map((p, k) => (i === undefined || k === i ? c : p)) })
  return (
    <div className="dd">
      <div className="mot-spec"><b>ADILed</b> · tira de LEDs · {d.length} píxeles</div>
      <Num label="Length" min={1} max={MAX} step={1} value={d.length} onChange={(v) => set({ length: v, pixels: Array.from({ length: v }, (_, i) => d.pixels[i] ?? 0) })} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(22px, 1fr))', gap: 4 }}>
        {d.pixels.map((p, i) => (
          <button key={i} title={`píxel ${i}: ${css(p)}`} aria-label={`píxel ${i}`} onClick={() => paint(erase ? 0 : rgb, i)}
            style={{ height: 22, border: '1px solid #444', borderRadius: '50%', background: p ? css(p) : '#141414', cursor: 'pointer', boxShadow: p ? `0 0 8px ${css(p)}` : undefined }} />
        ))}
      </div>
      <div className="dd-btns">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Color" />
        <label className="dd-chk"><input type="checkbox" checked={erase} onChange={(e) => setErase(e.target.checked)} />Borrar al tocar (clear_pixel)</label>
      </div>
      <div className="dd-btns">
        <button className="dev-type" onClick={() => paint(rgb)}>set_all(color)</button>
        <button className="dev-type" onClick={() => paint(0)}>clear_all()</button>
      </div>
      <div className="dev-note">Lo pinta el programa; por ahora lo pintas tú tocando los píxeles.</div>
      <Api cls="pros::ADILed" rows={[
        ['length()', clamp(d.length, 1, MAX), 'Número de píxeles de la tira.'],
        ['operator[i]', d.pixels.slice(0, 3).map((p) => '0x' + p.toString(16).padStart(6, '0')).join(' '), 'Color de los primeros píxeles (0xRRGGBB).'],
      ]} />
    </div>
  )
}

// shortcut: la pantalla Triports no enseña nada derivable de una tira de LEDs; añadir si hay captura
export const led: AdiDef = { type: 'led', name: 'ADI LED', icon: icons.led, ports: 1, defaults, Editor }
