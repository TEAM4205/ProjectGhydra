import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import { beam, DIR_NAME, fire, fixed, FAR_LIMIT, hsv, LED_STEPS, PALETTE, proxName, RANGE, seen, type Dir, type Obj, type Opt } from './model.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
const CW = 360, CH = 288, MAXOBJ = 8
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const css = (R: number, G: number, B: number) => `rgb(${Math.round(R)},${Math.round(G)},${Math.round(B)})`
// Luz sobre un objeto: ambiente + LED (cae con el cuadrado de la distancia), igual que en el sensor
const lightAt = (d: Opt, z: number) => Math.min(1.2, d.ambient * 0.8 + (d.led / 100) * 1.5 * (30 / (z + 20)) ** 2)
// Color con el que se ve el bloque en el editor (nunca del todo negro, para poder verlo)
const lit = (d: Opt, o: Obj) => { const k = 0.25 + 0.75 * Math.min(1, lightAt(d, o.z)), [R, G, B] = hsv(o.h, o.s, o.v); return css(R * k, G * k, B * k) }

type Live = { d: Opt; set: Props['set'] }
const pos = (e: { clientX: number; clientY: number }, cv: HTMLCanvasElement) => { const b = cv.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * CW, y: ((e.clientY - b.top) / b.height) * CH } }

// ── Vista 2D: el sensor (abajo) mira hacia arriba; los bloques se arrastran por el plano (x, z) ──────────────────────
const TOP = { px: 1.5, sx: 180, sy: 262 } // px por mm; posición del sensor
const topXY = (o: Obj) => ({ x: TOP.sx + o.x * TOP.px, y: TOP.sy - 12 - o.z * TOP.px }) // cara frontal
function drawTop(g: CanvasRenderingContext2D, d: Opt) {
  const amb = 14 + d.ambient * 40
  g.fillStyle = css(amb, amb, amb * 1.05); g.fillRect(0, 0, CW, CH)
  // luz del LED: cono cálido que llega hasta donde aún alumbra
  if (d.led) {
    const gr = g.createRadialGradient(TOP.sx, TOP.sy - 12, 4, TOP.sx, TOP.sy - 12, 140)
    gr.addColorStop(0, `rgba(255,240,200,${0.55 * (d.led / 100)})`); gr.addColorStop(1, 'rgba(255,240,200,0)')
    g.fillStyle = gr; g.beginPath(); g.moveTo(TOP.sx, TOP.sy - 12); g.arc(TOP.sx, TOP.sy - 12, 140, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); g.closePath(); g.fill()
  }
  g.strokeStyle = '#ffffff18'; g.lineWidth = 1
  for (let z = 0; z <= FAR_LIMIT; z += 25) { g.beginPath(); g.moveTo(0, TOP.sy - 12 - z * TOP.px); g.lineTo(CW, TOP.sy - 12 - z * TOP.px); g.stroke() }
  g.fillStyle = '#9a9a9a'; g.font = '10px system-ui'; g.textAlign = 'left'
  for (let z = 25; z <= FAR_LIMIT; z += 25) g.fillText(`${z} mm`, 4, TOP.sy - 12 - z * TOP.px - 2)
  // haz y alcance
  g.strokeStyle = '#43bde0'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath()
  g.moveTo(TOP.sx - beam(0) * TOP.px, TOP.sy - 12); g.lineTo(TOP.sx - beam(RANGE) * TOP.px, TOP.sy - 12 - RANGE * TOP.px)
  g.moveTo(TOP.sx + beam(0) * TOP.px, TOP.sy - 12); g.lineTo(TOP.sx + beam(RANGE) * TOP.px, TOP.sy - 12 - RANGE * TOP.px); g.stroke()
  g.strokeStyle = '#ff9f1a'; g.beginPath(); g.moveTo(TOP.sx - 60, TOP.sy - 12 - RANGE * TOP.px); g.lineTo(TOP.sx + 60, TOP.sy - 12 - RANGE * TOP.px); g.stroke(); g.setLineDash([])
  g.fillStyle = '#ff9f1a'; g.fillText('100 mm (alcance)', TOP.sx + 64, TOP.sy - 12 - RANGE * TOP.px + 4)
  const hit = seen(d)
  for (const o of [...d.objs].sort((a, b) => b.z - a.z)) {
    const { x, y } = topXY(o), s = o.size * TOP.px
    g.fillStyle = lit(d, o); g.fillRect(x - s / 2, y - s, s, s)
    g.lineWidth = o.id === d.sel ? 2.5 : o === hit ? 2 : 1; g.strokeStyle = o.id === d.sel ? '#fff' : o === hit ? '#43bde0' : '#00000088'; g.strokeRect(x - s / 2, y - s, s, s)
  }
  // sensor
  g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.fillRect(TOP.sx - 22, TOP.sy - 12, 44, 24); g.strokeRect(TOP.sx - 22, TOP.sy - 12, 44, 24)
  g.fillStyle = '#43bde0'; g.beginPath(); g.arc(TOP.sx, TOP.sy - 12, 6, Math.PI, 0); g.fill()
  g.fillStyle = d.led ? '#fff4cc' : '#555'; g.fillRect(TOP.sx - 14, TOP.sy - 14, 6, 4); g.fillRect(TOP.sx + 8, TOP.sy - 14, 6, 4)
  g.fillStyle = '#9a9a9a'; g.textAlign = 'center'; g.fillText('Optical', TOP.sx, TOP.sy + 8)
}

// ── Vista de frente: lo que ve el sensor; los bloques se arrastran en (x, y) y la rueda los acerca o aleja ─────────────
const scaleAt = (z: number) => (6 * 60) / (z + 60) // px por mm: lo cercano se ve más grande
const frontXY = (o: Obj) => ({ x: CW / 2 + o.x * scaleAt(o.z), y: CH / 2 - o.y * scaleAt(o.z), s: o.size * scaleAt(o.z) })
function drawFront(g: CanvasRenderingContext2D, d: Opt) {
  const amb = 12 + d.ambient * 40
  g.fillStyle = css(amb, amb, amb * 1.05); g.fillRect(0, 0, CW, CH)
  // la zona de gestos (±60 mm a 100 mm) y las cuatro direcciones
  const zs = scaleAt(100) * 60, zn = scaleAt(0) * 60
  g.strokeStyle = '#ffffff22'; g.lineWidth = 1; g.strokeRect(CW / 2 - zn, CH / 2 - zn, zn * 2, zn * 2)
  g.strokeStyle = '#ff9f1a66'; g.setLineDash([4, 4]); g.strokeRect(CW / 2 - zs, CH / 2 - zs, zs * 2, zs * 2); g.setLineDash([])
  g.beginPath(); g.moveTo(CW / 2, 6); g.lineTo(CW / 2, CH - 6); g.moveTo(6, CH / 2); g.lineTo(CW - 6, CH / 2); g.strokeStyle = '#ffffff14'; g.stroke()
  g.fillStyle = '#9a9a9a'; g.font = '11px system-ui'; g.textAlign = 'center'
  g.fillText('arriba (cable)', CW / 2, 16); g.fillText('abajo', CW / 2, CH - 6); g.textAlign = 'left'; g.fillText('izq.', 6, CH / 2 - 6); g.textAlign = 'right'; g.fillText('der.', CW - 6, CH / 2 - 6)
  const hit = seen(d)
  for (const o of [...d.objs].sort((a, b) => b.z - a.z)) {
    const { x, y, s } = frontXY(o)
    g.fillStyle = lit(d, o); g.fillRect(x - s / 2, y - s / 2, s, s)
    g.lineWidth = o.id === d.sel ? 3 : o === hit ? 2 : 1; g.strokeStyle = o.id === d.sel ? '#fff' : o === hit ? '#43bde0' : '#00000088'; g.strokeRect(x - s / 2, y - s / 2, s, s)
    g.fillStyle = '#000000aa'; g.font = '10px system-ui'; g.textAlign = 'center'; g.fillText(`${Math.round(o.z)} mm`, x, y + s / 2 - 4)
  }
  // el sensor, en el centro, como una mira
  g.strokeStyle = '#43bde0'; g.lineWidth = 2; g.beginPath(); g.arc(CW / 2, CH / 2, 10, 0, 7); g.moveTo(CW / 2 - 18, CH / 2); g.lineTo(CW / 2 - 12, CH / 2); g.moveTo(CW / 2 + 12, CH / 2); g.lineTo(CW / 2 + 18, CH / 2); g.stroke()
  if (d.led) { g.fillStyle = `rgba(255,244,204,${0.2 + 0.5 * (d.led / 100)})`; g.beginPath(); g.arc(CW / 2, CH / 2, 4, 0, 7); g.fill() }
  // último gesto detectado
  const age = Date.now() - d.gest.t
  if (d.gest.dir && age < 1500) { g.fillStyle = '#43bde0'; g.font = 'bold 22px system-ui'; g.textAlign = 'center'; g.fillText('↑↓→←'[d.gest.dir - 1] + ' ' + DIR_NAME[d.gest.dir], CW / 2, CH - 24) }
}

function Scene({ d, set }: Live) {
  const cv = useRef<HTMLCanvasElement>(null), live = useRef<Live>({ d, set }), drag = useRef<{ id: number; dx: number; dy: number } | null>(null)
  live.current = { d, set }
  const top = d.scene === 'top'
  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    g.setLineDash([]); g.textAlign = 'left'; (top ? drawTop : drawFront)(g, d)
  })
  // el gesto se enseña 1,5 s: redibuja hasta que caduque
  useEffect(() => { if (!d.gest.t) return; const t = setTimeout(() => cv.current && (top ? drawTop : drawFront)(cv.current.getContext('2d')!, live.current.d), 1600 - Math.min(1600, Date.now() - d.gest.t)); return () => clearTimeout(t) }, [d.gest.t, top])
  const pick = (e: RPointerEvent) => {
    const { d: cur } = live.current, p = pos(e, cv.current!)
    for (const o of [...cur.objs].sort((a, b) => a.z - b.z)) { // el más cercano al sensor está delante
      if (top) { const t = topXY(o), s = o.size * TOP.px; if (p.x >= t.x - s / 2 && p.x <= t.x + s / 2 && p.y <= t.y && p.y >= t.y - s) return { o, dx: p.x - t.x, dy: p.y - t.y } }
      else { const t = frontXY(o); if (Math.abs(p.x - t.x) <= t.s / 2 && Math.abs(p.y - t.y) <= t.s / 2) return { o, dx: p.x - t.x, dy: p.y - t.y } }
    }
    return null
  }
  const move = (e: RPointerEvent) => {
    if (!drag.current) return
    const { d: cur, set: put } = live.current, p = pos(e, cv.current!), id = drag.current.id
    const objs = cur.objs.map((o) => {
      if (o.id !== id) return o
      if (top) return { ...o, x: Math.round(clamp((p.x - drag.current!.dx - TOP.sx) / TOP.px, -120, 120)), z: Math.round(clamp((TOP.sy - 12 - (p.y - drag.current!.dy)) / TOP.px, 0, FAR_LIMIT)) }
      const k = scaleAt(o.z)
      return { ...o, x: Math.round(clamp((p.x - drag.current!.dx - CW / 2) / k, -120, 120) * 10) / 10, y: Math.round(clamp((CH / 2 - (p.y - drag.current!.dy)) / k, -90, 90) * 10) / 10 }
    })
    put({ objs })
  }
  return <canvas ref={cv} className="dd-cv" width={CW} height={CH}
    onPointerDown={(e) => { const h = pick(e); if (!h) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: h.o.id, dx: h.dx, dy: h.dy }; set({ sel: h.o.id }) }}
    onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
    onWheel={(e) => { const s = Math.sign(e.deltaY); set({ objs: d.objs.map((o) => o.id === d.sel ? (top ? { ...o, size: clamp(o.size - s * 4, 10, 80) } : { ...o, z: clamp(o.z + s * 5, 0, FAR_LIMIT) }) : o) }) }} />
}

const patchObj = (d: Opt, p: Partial<Obj>) => ({ objs: d.objs.map((o) => (o.id === d.sel ? { ...o, ...p } : o)) })

function Playground({ d, set }: Live) {
  const o = d.objs.find((x) => x.id === d.sel) ?? d.objs[0]
  const add = () => { const id = Math.max(0, ...d.objs.map((x) => x.id)) + 1; set({ objs: [...d.objs, { id, x: ((id * 37) % 60) - 30, y: ((id * 23) % 40) - 20, z: 70, size: 35, h: (id * 70) % 360, s: 1, v: 1 }], sel: id }) }
  return (
    <>
      <div className="up-types">
        {(['top', 'front'] as const).map((s) => <button key={s} className={'up-type' + (d.scene === s ? ' sel' : '')} onClick={() => set({ scene: s })}>{s === 'top' ? 'Vista 2D (desde arriba)' : 'De frente (gestos)'}</button>)}
      </div>
      <Scene d={d} set={set} />
      <div className="dev-note">
        {d.scene === 'top'
          ? 'El sensor mira hacia arriba y su haz (azul) se abre con la distancia: ve el bloque más cercano que lo cruza. Arrastra los bloques; la rueda cambia el tamaño del seleccionado. Lo que alumbra el LED y el ambiente cambia el color y el brillo que mide.'
          : 'Es lo que ve el sensor: lo cercano se ve más grande. Arrastra los bloques de lado a lado o de arriba abajo cerca del sensor (a menos de 100 mm y dentro del recuadro naranja) para hacer gestos; la rueda los acerca o aleja.'}
      </div>
      <div className="dd-btns">
        <button className="dev-type" disabled={d.objs.length >= MAXOBJ} onClick={add}>Añadir bloque</button>
        <button className="dev-type" disabled={d.objs.length <= 1} onClick={() => { const objs = d.objs.filter((x) => x.id !== d.sel); set({ objs, sel: objs[0].id }) }}>Quitar el seleccionado</button>
      </div>
      <div className="up-types">{d.objs.map((x, i) => <button key={x.id} className={'up-type' + (d.sel === x.id ? ' sel' : '')} onClick={() => set({ sel: x.id })}><i className="opt-dot" style={{ background: css(...hsv(x.h, x.s, x.v)) }} />Bloque {i + 1}</button>)}</div>
      {o && (
        <>
          <div className="up-types">{PALETTE.map((c) => <button key={c.name} className="up-type" onClick={() => set(patchObj(d, c))}><i className="opt-dot" style={{ background: css(...hsv(c.h, c.s, c.v)) }} />{c.name}</button>)}</div>
          <Num label="Matiz" unit="°" min={0} max={359} step={1} value={o.h} onChange={(h) => set(patchObj(d, { h }))} />
          <Num label="Saturación" unit="" min={0} max={1} step={0.01} value={o.s} onChange={(s) => set(patchObj(d, { s }))} />
          <Num label="Claridad" unit="" min={0} max={1} step={0.01} value={o.v} onChange={(v) => set(patchObj(d, { v }))} />
          <Num label="Distancia" unit="mm" min={0} max={FAR_LIMIT} step={1} value={o.z} onChange={(z) => set(patchObj(d, { z }))} />
          <Num label="Tamaño" unit="mm" min={10} max={80} step={1} value={o.size} onChange={(size) => set(patchObj(d, { size }))} />
        </>
      )}
      <div className="dd-h">Luz</div>
      <Num label="Ambiente" unit="" min={0} max={1} step={0.01} value={d.ambient} onChange={(ambient) => set({ ambient })} />
      <div className="dev-note">0 = oscuridad total (sin luz el sensor no distingue colores; solo el LED y el infrarrojo de la proximidad siguen funcionando). 1 = mucha luz.</div>
    </>
  )
}

function FixedMode({ d, set }: Live) {
  const put = (p: Partial<Opt>) => set(fixed(d, p))
  return (
    <>
      <div className="dev-note">Pones a mano lo que lee el sensor; RGB y fotodiodos se deducen. Nada cambia solo.</div>
      <Num label="Matiz" unit="°" min={0} max={359} step={1} value={d.hue} onChange={(hue) => put({ hue })} />
      <Num label="Saturación" unit="" min={0} max={1} step={0.01} value={d.sat} onChange={(sat) => put({ sat })} />
      <Num label="Brillo" unit="" min={0} max={1} step={0.01} value={d.bri} onChange={(bri) => put({ bri })} />
      <Num label="Proximidad" unit="/255" min={0} max={255} step={1} value={d.prox} onChange={(prox) => put({ prox })} />
      <div className="dd-h">Gesto (get_gesture)</div>
      <div className="dd-btns">{([1, 2, 4, 3] as Dir[]).map((g) => <button key={g} className="dev-type" onClick={() => set(fire(d, g))}>{'↑↓→←'[g - 1]} {DIR_NAME[g]}</button>)}<button className="dev-type" onClick={() => set(fire(d, 0))}>Ninguno</button></div>
    </>
  )
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Opt
  const mode = (m: Opt['mode']) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set({ mode: m })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  const g = Date.now() - d.gest.t < 1500 ? d.gest.dir : 0
  const rows: [string, string, string][] = [
    ['get_hue()', `${d.hue}°`, 'Matiz del color detectado (0–359).'],
    ['get_saturation()', d.sat.toFixed(3), 'Pureza del color (0–1).'],
    ['get_brightness()', d.bri.toFixed(3), 'Brillo detectado (0–1): depende del objeto y de la luz que recibe.'],
    ['get_proximity()', `${d.prox} · ${proxName(d.prox)}`, 'Infrarrojo reflejado (0–255, rango nominal 100 mm). En el Brain: NEAR / MEDIUM / FAR.'],
    ['get_rgb()', `${d.rgb.r.toFixed(0)}, ${d.rgb.g.toFixed(0)}, ${d.rgb.b.toFixed(0)} · brillo ${d.bri.toFixed(2)}`, 'Rojo, verde, azul y claridad.'],
    ['get_gesture()', `${d.gest.dir} · ${DIR_NAME[d.gest.dir]}${g ? ' (en pantalla)' : ''}`, 'Último gesto: 1 arriba (hacia el cable), 2 abajo, 3 derecha, 4 izquierda. Hay que activarlos con enable_gesture().'],
    ['get_gesture_raw()', `u${d.raw.u} d${d.raw.d} l${d.raw.l} r${d.raw.r} · n=${d.gest.n}`, 'Lectura de los cuatro fotodiodos del gesto y cuántos van.'],
    ['get_led_pwm()', `${Math.round(d.led)}`, 'Intensidad del LED blanco (0–100).'],
  ]
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      {d.mode === 'playground' ? <Playground d={d} set={set} /> : <FixedMode d={d} set={set} />}
      <div className="dd-h">Sensor</div>
      <Num label="LED" unit="%" min={0} max={100} step={1} value={d.led} onChange={(led) => set({ led })} />
      <div className="dd-btns">{LED_STEPS.map((l) => <button key={l} className={'up-type' + (d.led === l ? ' sel' : '')} onClick={() => set({ led: l })}>{l} %</button>)}</div>
      <div className="mot-lbl">Pantalla del Brain <em>(el botón «Mode»)</em></div>
      <div className="up-types">{(['color', 'gesture'] as const).map((m) => <button key={m} className={'up-type' + (d.disp === m ? ' sel' : '')} onClick={() => set({ disp: m })}>{m === 'color' ? 'Color' : 'Gesture'}</button>)}</div>
      <label className="dd-chk"><input type="checkbox" checked={d.gestureOn} onChange={(e) => set({ gestureOn: e.target.checked })} />Gestos activados por el programa (enable_gesture). En modo «Gesture» del Brain siempre lo están.</label>
      <details className="mot-sec" open>
        <summary>Lo que lee el programa (pros::Optical)</summary>
        <div className="mot-api">{rows.map(([f, v, h]) => <div key={f} title={h}><code>{f}</code><b>{v}</b><span>{h}</span></div>)}</div>
      </details>
      <div className="dev-note">En el Brain: «Mode» alterna la rueda de color y los gestos; «Led Brightness» sube de 25 en 25 (0 → 25 → 50 → 75 → 100 → 0).</div>
    </div>
  )
}
