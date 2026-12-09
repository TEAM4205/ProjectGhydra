import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import { coords, detName, FH, FW, hsv, MAX_SIGS, project, sigName, view, type Det, type Obj, type Sig, type Vis } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
type Live = { d: Vis; set: Props['set'] }
const S = 360 / FW, CW = 360, CH = Math.round(FH * S), MAXOBJ = 8
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const css = (c: number[]) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
const PALETTE = [['Rojo', 0], ['Naranja', 30], ['Amarillo', 55], ['Verde', 120], ['Azul', 225], ['Violeta', 285]] as const

// Lo que ve la cámara (con las cajas que detecta, como la Vision Utility); los bloques se arrastran y la rueda cambia su distancia
function Scene({ d, set }: Live) {
  const cv = useRef<HTMLCanvasElement>(null), live = useRef<Live>({ d, set }), drag = useRef<{ id: number; dx: number; dy: number } | null>(null)
  live.current = { d, set }
  useEffect(() => {
    const g = cv.current!.getContext('2d')!, v = view(d)
    g.imageSmoothingEnabled = false; g.drawImage(v.img, 0, 0, CW, CH)
    g.font = '10px system-ui'; g.lineWidth = 1.5
    if (d.boxes) for (const t of v.dets) {
      g.strokeStyle = '#fff'; g.strokeRect(t.left * S, t.top * S, t.width * S, t.height * S)
      g.fillStyle = '#fff'; g.fillText(t.type === 'code' ? detName(t) : sigName(d.sigs.find((s) => s.id === t.sig) ?? { id: t.sig, hue: 0, range: 0 }), t.left * S, Math.max(10, t.top * S - 3))
    }
    if (d.mode === 'playground') { // el bloque seleccionado, con una marca discontinua
      const o = d.objs.find((x) => x.id === d.sel)
      if (o) { const p = project(o); g.strokeStyle = '#43bde0'; g.setLineDash([4, 3]); g.strokeRect((p.cx - p.w / 2) * S - 3, (p.cy - p.h / 2) * S - 3, p.w * S + 6, p.h * S + 6); g.setLineDash([]) }
    }
  })
  const pt = (e: RPointerEvent) => { const b = cv.current!.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * FW, y: ((e.clientY - b.top) / b.height) * FH } }
  const down = (e: RPointerEvent) => {
    if (d.mode !== 'playground') return
    const p = pt(e)
    for (const o of [...d.objs].sort((a, b) => a.z - b.z)) { // el más cercano a la cámara está delante
      const q = project(o)
      if (Math.abs(p.x - q.cx) <= q.w / 2 && Math.abs(p.y - q.cy) <= q.h / 2) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: o.id, dx: p.x - q.cx, dy: p.y - q.cy }; set({ sel: o.id }); return }
    }
  }
  const move = (e: RPointerEvent) => {
    if (!drag.current) return
    const { d: cur, set: put } = live.current, p = pt(e), { id, dx, dy } = drag.current
    put({ objs: cur.objs.map((o) => { const k = Math.max(o.z, 30) / 206; return o.id !== id ? o : { ...o, x: Math.round(clamp((p.x - dx - FW / 2) * k, -600, 600)), y: Math.round(clamp((FH / 2 - (p.y - dy)) * k, -400, 400)) } }) })
  }
  return <canvas ref={cv} className="dd-cv" style={{ aspectRatio: `${CW} / ${CH}` }} width={CW} height={CH} onPointerDown={down} onPointerMove={move}
    onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
    onWheel={(e) => { const s = Math.sign(e.deltaY); set({ objs: d.objs.map((o) => (o.id === d.sel ? { ...o, z: clamp(Math.round(o.z * (1 + s * 0.06)), 150, 2000) } : o)) }) }} />
}

const patchObj = (d: Vis, p: Partial<Obj>) => ({ objs: d.objs.map((o) => (o.id === d.sel ? { ...o, ...p } : o)) })

function Playground({ d, set }: Live) {
  const o = d.objs.find((x) => x.id === d.sel) ?? d.objs[0]
  const add = () => { const id = Math.max(0, ...d.objs.map((x) => x.id)) + 1; set({ objs: [...d.objs, { id, x: ((id * 97) % 300) - 150, y: ((id * 41) % 100) - 50, z: 600, w: 100, h: 100, hue: d.sigs[id % d.sigs.length]?.hue ?? 0, sat: 1, val: 1 }], sel: id }) }
  return (
    <>
      <Scene d={d} set={set} />
      <div className="dev-note">Es lo que ve la cámara (316×212 px). Arrastra los bloques; la rueda los aleja o acerca (lo lejano se ve más pequeño). Las cajas blancas son lo que detecta, igual que en la Vision Utility.</div>
      <label className="dd-chk"><input type="checkbox" checked={d.boxes} onChange={(e) => set({ boxes: e.target.checked })} />Mostrar las cajas detectadas</label>
      <div className="dd-btns">
        <button className="dev-type" disabled={d.objs.length >= MAXOBJ} onClick={add}>Añadir bloque</button>
        <button className="dev-type" disabled={d.objs.length <= 1} onClick={() => { const objs = d.objs.filter((x) => x.id !== d.sel); set({ objs, sel: objs[0].id }) }}>Quitar el seleccionado</button>
      </div>
      <div className="up-types">{d.objs.map((x, i) => <button key={x.id} className={'up-type' + (d.sel === x.id ? ' sel' : '')} onClick={() => set({ sel: x.id })}><i className="opt-dot" style={{ background: css(hsv(x.hue, x.sat, x.val)) }} />Bloque {i + 1}</button>)}</div>
      {o && (
        <>
          <div className="up-types">{PALETTE.map(([n, hue]) => <button key={n} className="up-type" onClick={() => set(patchObj(d, { hue, sat: 1, val: 1 }))}><i className="opt-dot" style={{ background: css(hsv(hue, 1, 1)) }} />{n}</button>)}</div>
          <Num label="Matiz" unit="°" min={0} max={359} step={1} value={o.hue} onChange={(hue) => set(patchObj(d, { hue }))} />
          <Num label="Saturación" unit="" min={0} max={1} step={0.01} value={o.sat} onChange={(sat) => set(patchObj(d, { sat }))} />
          <Num label="Claridad" unit="" min={0} max={1} step={0.01} value={o.val} onChange={(val) => set(patchObj(d, { val }))} />
          <Num label="Distancia" unit="mm" min={150} max={2000} step={10} value={o.z} onChange={(z) => set(patchObj(d, { z }))} />
          <Num label="Ancho" unit="mm" min={20} max={400} step={5} value={o.w} onChange={(w) => set(patchObj(d, { w }))} />
          <Num label="Alto" unit="mm" min={20} max={400} step={5} value={o.h} onChange={(h) => set(patchObj(d, { h }))} />
        </>
      )}
      <div className="dd-h">Luz y exposición</div>
      <Num label="Luz ambiente" unit="" min={0} max={1} step={0.01} value={d.ambient} onChange={(ambient) => set({ ambient })} />
      <Num label="Exposición" unit="" min={0} max={150} step={1} value={d.exposure} onChange={(exposure) => set({ exposure })} />
      <div className="dev-note">set_exposure(0–150). Con poca luz o poca exposición los colores se oscurecen hasta que la cámara ya no los distingue; con demasiada se queman hacia el blanco. La firma compara el croma (el color), no el brillo, así que aguanta cambios moderados de luz.</div>
    </>
  )
}

const patchDet = (d: Vis, p: Partial<Det>) => ({ fdets: d.fdets.map((t, i) => (i === d.fsel ? { ...t, ...p } : t)) })
function FixedMode({ d, set }: Live) {
  const t = d.fdets[d.fsel] ?? d.fdets[0]
  return (
    <>
      <Scene d={d} set={set} />
      <div className="dev-note">Pones a mano lo que detecta la cámara (cajas en píxeles del fotograma); nada cambia solo.</div>
      <div className="dd-btns">
        <button className="dev-type" disabled={d.fdets.length >= 12} onClick={() => set({ fdets: [...d.fdets, { sig: d.sigs[0]?.id ?? 1, type: 'normal', left: 20, top: 20, width: 40, height: 40, angle: 0 }], fsel: d.fdets.length })}>Añadir objeto</button>
        <button className="dev-type" disabled={!d.fdets.length} onClick={() => set({ fdets: d.fdets.filter((_, i) => i !== d.fsel), fsel: 0 })}>Quitar el seleccionado</button>
      </div>
      <div className="up-types">{d.fdets.map((x, i) => <button key={i} className={'up-type' + (d.fsel === i ? ' sel' : '')} onClick={() => set({ fsel: i })}>{detName(x)}</button>)}</div>
      {t && (
        <>
          <Num label="Firma" unit="" min={1} max={MAX_SIGS} step={1} value={t.sig} onChange={(sig) => set(patchDet(d, { sig }))} />
          <Num label="Izquierda" unit="px" min={0} max={FW - 1} step={1} value={t.left} onChange={(left) => set(patchDet(d, { left, width: Math.min(t.width, FW - left) }))} />
          <Num label="Arriba" unit="px" min={0} max={FH - 1} step={1} value={t.top} onChange={(top) => set(patchDet(d, { top, height: Math.min(t.height, FH - top) }))} />
          <Num label="Ancho" unit="px" min={1} max={FW - t.left} step={1} value={t.width} onChange={(width) => set(patchDet(d, { width }))} />
          <Num label="Alto" unit="px" min={1} max={FH - t.top} step={1} value={t.height} onChange={(height) => set(patchDet(d, { height }))} />
        </>
      )}
    </>
  )
}

function Signatures({ d, set }: Live) {
  const put = (id: number, p: Partial<Sig>) => set({ sigs: d.sigs.map((s) => (s.id === id ? { ...s, ...p } : s)) })
  const free = [1, 2, 3, 4, 5, 6, 7].find((i) => !d.sigs.some((s) => s.id === i))
  return (
    <>
      <div className="dd-h">Firmas de color (Vision Utility)</div>
      <div className="dev-note">Hasta 7. Cada una guarda el color que se le enseñó; la tolerancia es el «range» de signature_from_utility (más alto = admite colores más lejanos).</div>
      {d.sigs.map((s) => (
        <div key={s.id} className="dd-row">
          <i className="opt-dot" style={{ background: css(hsv(s.hue, 1, 1)) }} /><b>{sigName(s)}</b>
          <Num label="Matiz" unit="°" min={0} max={359} step={1} value={s.hue} onChange={(hue) => put(s.id, { hue })} />
          <Num label="Range" unit="" min={0.5} max={5} step={0.1} value={s.range} onChange={(range) => put(s.id, { range })} />
          <button className="dev-type" onClick={() => set({ sigs: d.sigs.filter((x) => x.id !== s.id) })}>Quitar</button>
        </div>
      ))}
      <div className="dd-btns"><button className="dev-type" disabled={free === undefined} onClick={() => set({ sigs: [...d.sigs, { id: free!, hue: 300, range: 2.5 }].sort((a, b) => a.id - b.id) })}>Añadir firma</button></div>
      <label className="dd-chk"><input type="checkbox" checked={d.code.on} onChange={(e) => set({ code: { ...d.code, on: e.target.checked } })} />Código de color: la firma A pegada a la izquierda de la B (se ve como un solo objeto con ángulo)</label>
      {d.code.on && (
        <div className="up-types">
          {(['a', 'b'] as const).map((k) => (
            <select key={k} className="dev-type" value={d.code[k]} onChange={(e) => set({ code: { ...d.code, [k]: +e.target.value } })}>
              {d.sigs.map((s) => <option key={s.id} value={s.id}>{k.toUpperCase()}: {sigName(s)}</option>)}
            </select>
          ))}
        </div>
      )}
    </>
  )
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Vis
  const mode = (m: Vis['mode']) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set({ mode: m })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  const big = d.dets[0], c = big && coords(d, big)
  const rows: [string, string, string][] = [
    ['get_object_count()', String(d.dets.length), 'Cuántos objetos ve (normales y códigos de color).'],
    ['get_by_size(0).signature', big ? String(big.sig) : '255 (error)', 'Firma del objeto más grande. Un código de color devuelve el id del código.'],
    ['.type', big ? { normal: 'E_VISION_OBJECT_NORMAL', code: 'E_VISION_OBJECT_COLOR_CODE', line: 'E_VISION_OBJECT_LINE' }[big.type] : '—', 'Normal, código de color o línea.'],
    ['.left_coord / .top_coord', c ? `${c.left}, ${c.top}` : '—', 'Esquina superior izquierda de la caja.'],
    ['.width / .height', big ? `${big.width} × ${big.height}` : '—', 'Tamaño de la caja en píxeles.'],
    ['.x_middle_coord / .y_middle_coord', c ? `${c.x}, ${c.y}` : '—', 'Centro de la caja.'],
    ['.angle', big ? `${big.angle}°` : '—', 'Solo tiene sentido en códigos de color (orientación de las dos firmas).'],
  ]
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      {d.mode === 'playground' ? <Playground d={d} set={set} /> : <FixedMode d={d} set={set} />}
      <Signatures d={d} set={set} />
      <div className="dd-h">Punto cero (set_zero_point)</div>
      <div className="up-types">{(['topleft', 'center'] as const).map((z) => <button key={z} className={'up-type' + (d.zero === z ? ' sel' : '')} onClick={() => set({ zero: z })}>{z === 'topleft' ? 'Esquina superior izquierda' : 'Centro'}</button>)}</div>
      <details className="mot-sec" open>
        <summary>Lo que lee el programa (pros::Vision)</summary>
        <div className="mot-api">{rows.map(([f, v, h]) => <div key={f} title={h}><code>{f}</code><b>{v}</b><span>{h}</span></div>)}</div>
      </details>
      <div className="dev-note">En el Brain: «Object Color» filtra por color (todos → rojo → verde → azul → amarillo) y el botón de abajo alterna entre el plano de objetos y la imagen de la cámara.</div>
    </div>
  )
}
