import { useEffect, useRef, useState } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import { AMBIENT, CART_COLOR, CART_NAME, cmd, electric, FAULT, fixed, FLAG, fromUnits, inUnits, LEVELS, RATIO, rated, reconfig, SPEC, ticksPerRev, UNIT, type Brake, type Cart, type Motor, type Units, type View } from './model.ts'
import { CH, CW, VIEWS, type Sample } from './views.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
type Tab = 'velocity' | 'voltage' | 'position' | 'brake'
const CARTS: Cart[] = ['red', 'green', 'blue']
const BRAKES: Record<Brake, { name: string; pros: string; hint: string }> = {
  coast: { name: 'Coast', pros: 'E_MOTOR_BRAKE_COAST', hint: 'Al parar, el motor se suelta y el eje sigue girando por inercia hasta que la fricción lo frena.' },
  brake: { name: 'Brake', pros: 'E_MOTOR_BRAKE_BRAKE', hint: 'Al parar, el motor se pone en cortocircuito: frena rápido, pero luego se puede empujar el eje.' },
  hold: { name: 'Hold', pros: 'E_MOTOR_BRAKE_HOLD', hint: 'Al parar, el motor vuelve activamente a la posición donde paró y la mantiene (gasta corriente si lo empujas).' },
}
const UNITS: Record<Units, string> = { degrees: 'Grados (E_MOTOR_ENCODER_DEGREES)', rotations: 'Vueltas (E_MOTOR_ENCODER_ROTATIONS)', counts: 'Cuentas (E_MOTOR_ENCODER_COUNTS)' }
const GEAR_PROS: Record<Cart, string> = { red: 'E_MOTOR_GEAR_RED', green: 'E_MOTOR_GEAR_GREEN', blue: 'E_MOTOR_GEAR_BLUE' }
const LOADS: { name: string; inertia: number; friction: number }[] = [
  { name: 'Sin carga', inertia: 0, friction: 0.02 },
  { name: 'Rueda', inertia: 0.0008, friction: 0.05 },
  { name: 'Brazo', inertia: 0.01, friction: 0.15 },
  { name: 'Volante pesado', inertia: 0.05, friction: 0.05 },
]
const TEETH = [12, 24, 36, 48, 60, 72, 84]
const bits = (v: number, names: Record<string, number>) => Object.entries(names).filter(([, b]) => v & b).map(([n]) => n).join(', ') || 'ninguno'

// Historial de las gráficas (no se guarda: solo mientras el editor está abierto)
function useHistory(d: Motor) {
  const h = useRef<Sample[]>([])
  useEffect(() => {
    if (h.current.length && d.stamp < h.current.at(-1)!.t) h.current = []
    h.current.push({ t: d.stamp, v: d.velocity, tv: d.cmd.kind === 'velocity' ? d.cmd.rpm : null, i: d.current, mv: d.voltage, temp: d.temperature })
    while (h.current.length > 220) h.current.shift()
  }, [d.stamp]) // eslint-disable-line react-hooks/exhaustive-deps
  return h.current
}

function ViewCanvas({ d, hist }: { d: Motor; hist: Sample[] }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    g.fillStyle = '#141414'; g.fillRect(0, 0, CW, CH); g.lineCap = 'butt'; g.setLineDash([])
    VIEWS[d.view].draw(g, d, hist)
  })
  return <canvas ref={cv} className="dd-cv" width={CW} height={CH} style={{ cursor: 'default' }} />
}

// Medidor horizontal; `mid` = cero en el centro (tensión), `marks` = líneas (límites)
function Gauge({ label, value, text, lo, hi, color, mid, marks = [] }: { label: string; value: number; text: string; lo: number; hi: number; color: string; mid?: boolean; marks?: number[] }) {
  const p = (v: number) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100
  const a = mid ? p(0) : 0, b = p(value)
  return (
    <div className="mot-gauge">
      <span>{label}</span><b>{text}</b>
      <i><s style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%`, background: color }} />{marks.map((m) => <u key={m} style={{ left: `${p(m)}%` }} />)}</i>
    </div>
  )
}

function Playground({ d, set }: { d: Motor; set: Props['set'] }) {
  const hist = useHistory(d)
  const [tab, setTab] = useState<Tab>(d.cmd.kind === 'absolute' ? 'position' : d.cmd.kind === 'brake' ? 'brake' : d.cmd.kind)
  const [target, setTarget] = useState(0)
  const vr = rated(d.gearset), u = UNIT[d.units], view = VIEWS[d.view], e = electric(d.kind)
  const tabs: Record<Tab, string> = { velocity: 'Velocidad', voltage: 'Voltaje', position: 'Posición', brake: 'Frenar' }
  const go = (deg: number) => set(cmd.absolute(d, deg, d.cmd.vmax || vr))
  const lim = Math.min(d.ilim, SPEC[d.kind].imax) * [1, 0.5, 0.25, 0.125, 0][d.level]
  return (
    <>
      <div className="up-types">{(Object.keys(VIEWS) as View[]).map((v) => <button key={v} className={'up-type' + (d.view === v ? ' sel' : '')} onClick={() => set({ view: v })}>{VIEWS[v].title}</button>)}</div>
      <ViewCanvas d={d} hist={hist} />
      <div className="dev-note">{view.hint}</div>
      {d.view === 'engranajes' && (
        <div className="mot-teeth">
          {[0, 1].map((k) => (
            <label key={k} className="dd-row"><span>{k ? 'Conducido' : 'En el motor'}</span>
              <select value={d.load.teeth[k]} onChange={(ev) => { const t = [...d.load.teeth] as [number, number]; t[k] = +ev.target.value; set({ load: { ...d.load, teeth: t } }) }}>{TEETH.map((n) => <option key={n} value={n}>{n} dientes</option>)}</select>
            </label>
          ))}
        </div>
      )}
      {d.view === 'pista' && <div className="dd-btns"><button className="dev-type" onClick={() => set({ track0: d.rot, ...cmd.brake(d) })}>Centrar el robot</button></div>}

      <div className="mot-gauges">
        <Gauge label="Tensión" value={d.voltage} text={`${(d.voltage / 1000).toFixed(2)} V`} lo={-12000} hi={12000} color="#b48cff" mid marks={d.vlim < 12000 ? [-d.vlim, d.vlim] : []} />
        <Gauge label="Corriente" value={d.current} text={`${d.current} mA`} lo={0} hi={SPEC[d.kind].imax * 1.05} color={d.limited ? '#ff9f1a' : '#43bde0'} marks={[lim]} />
        <Gauge label="Temperatura" value={d.temperature} text={`${d.temperature.toFixed(1)} °C${d.level ? ` · nivel ${d.level}` : ''}`} lo={AMBIENT} hi={75} color={d.level ? '#ff4d4d' : '#f1c40f'} marks={LEVELS} />
        <Gauge label="Potencia" value={d.power} text={`${d.power.toFixed(1)} W · ${d.efficiency} %`} lo={0} hi={SPEC[d.kind].pmax * 2} color="#01af41" />
      </div>

      <div className="dd-h">Comando (lo que haría el programa)</div>
      <div className="up-types">{(Object.keys(tabs) as Tab[]).map((t) => <button key={t} className={'up-type' + (tab === t ? ' sel' : '')} onClick={() => setTab(t)}>{tabs[t]}</button>)}</div>
      {tab === 'velocity' && (
        <>
          <Num label="Velocidad" unit="rpm" min={-vr} max={vr} step={1} value={d.cmd.kind === 'velocity' ? d.cmd.rpm : 0} onChange={(v) => set(cmd.velocity(d, v))} />
          <div className="dd-btns">{[-1, -0.5, 0, 0.5, 1].map((p) => <button key={p} className="dev-type" onClick={() => set(cmd.velocity(d, p * vr))}>{p > 0 ? '+' : ''}{p * 100} %</button>)}</div>
          <div className="mot-code">motor.move_velocity({d.cmd.kind === 'velocity' ? Math.round(d.cmd.rpm) : 0}); <em>// el control interno (PID) ajusta la tensión para mantener las rpm</em></div>
        </>
      )}
      {tab === 'voltage' && (
        <>
          <Num label="Tensión" unit="mV" min={-12000} max={12000} step={100} value={d.cmd.kind === 'voltage' ? d.cmd.mv : 0} onChange={(v) => set(cmd.voltage(d, v))} />
          <div className="dd-btns">{[-12000, -6000, 0, 6000, 12000].map((v) => <button key={v} className="dev-type" onClick={() => set(cmd.voltage(d, v))}>{v / 1000} V</button>)}</div>
          <div className="mot-code">motor.move_voltage({d.cmd.kind === 'voltage' ? d.cmd.mv : 0}); <em>// sin control de velocidad: con carga, va más lento</em></div>
        </>
      )}
      {tab === 'position' && (
        <>
          <Num label="Objetivo" unit={u} min={-100000} max={100000} step={d.units === 'rotations' ? 0.1 : 1} value={target} onChange={setTarget} />
          <Num label="Vel. máx." unit="rpm" min={1} max={vr} step={1} value={Math.min(vr, d.cmd.vmax || vr)} onChange={(v) => set({ cmd: { ...d.cmd, vmax: v } })} />
          <div className="dd-btns">
            <button className="dev-type" onClick={() => go(fromUnits(d, target))}>move_absolute</button>
            <button className="dev-type" onClick={() => go(d.deg + fromUnits(d, target))}>move_relative</button>
            <button className="dev-type" onClick={() => go(d.deg + 90)}>+90°</button>
            <button className="dev-type" onClick={() => go(d.deg + 360)}>+1 vuelta</button>
            <button className="dev-type" onClick={() => go(d.deg - 360)}>−1 vuelta</button>
            <button className="dev-type" onClick={() => go(0)}>Volver a 0</button>
          </div>
          <div className="mot-code">motor.move_absolute({d.cmd.kind === 'absolute' ? +inUnits(d, d.cmd.target).toFixed(2) : '…'}, {Math.round(Math.min(vr, d.cmd.vmax || vr))}); <em>// acelera, frena a tiempo y se queda sujetando la posición</em></div>
        </>
      )}
      {tab === 'brake' && (
        <>
          <div className="dd-btns"><button className="dev-type" onClick={() => set(cmd.brake(d))}>Parar con «{BRAKES[d.brake].name}»</button></div>
          <div className="mot-code">motor.brake(); <em>// para según el modo de freno de la configuración: {BRAKES[d.brake].hint}</em></div>
        </>
      )}
      <div className="dd-btns">
        <button className="dev-type" onClick={() => set(cmd.tare(d))}>tare_position()</button>
        <button className="dev-type" onClick={() => set({ temp: AMBIENT })}>Enfriar a {AMBIENT} °C</button>
      </div>

      <div className="dd-h">Carga en el eje</div>
      <div className="up-types">{LOADS.map((l) => <button key={l.name} className={'up-type' + (d.load.inertia === l.inertia && d.load.friction === l.friction ? ' sel' : '')} onClick={() => set({ load: { ...d.load, inertia: l.inertia, friction: l.friction } })}>{l.name}</button>)}</div>
      <Num label="Inercia" unit="kg·m²" min={0} max={0.05} step={0.0001} value={d.load.inertia} onChange={(v) => set({ load: { ...d.load, inertia: v } })} />
      <Num label="Fricción" unit="N·m" min={0} max={2} step={0.01} value={d.load.friction} onChange={(v) => set({ load: { ...d.load, friction: v } })} />
      <label className="dd-chk"><input type="checkbox" checked={d.load.locked} onChange={(ev) => set({ load: { ...d.load, locked: ev.target.checked } })} />Bloquear el eje (calar el motor: corriente al límite y se calienta)</label>
      <div className="dev-note">Calado con este motor: {(e.tl * (d.kind === '5.5W' ? 18 : RATIO[d.cart])).toFixed(2)} N·m a {SPEC[d.kind].imax / 1000} A. Por encima de {LEVELS[0]} °C el motor recorta la corriente al 50 %, 25 %, 12,5 % y 0 % (niveles 1 a 4).</div>
    </>
  )
}

function Fixed({ d, set }: { d: Motor; set: Props['set'] }) {
  const vr = rated(d.gearset), tmax = electric(d.kind).tl * (d.kind === '5.5W' ? 18 : RATIO[d.cart]) * 1.6
  const put = (p: Partial<Motor>) => set(fixed(d, p))
  const u = UNIT[d.units], step = d.units === 'rotations' ? 0.001 : 1
  return (
    <>
      <div className="dev-note">Pones a mano lo que mide el motor; el resto (corriente, tensión, potencia, eficiencia y fallos) se calcula con el mismo modelo eléctrico del playground para que todo sea coherente. Nada se mueve solo.</div>
      <Num label="Posición" unit={u} min={-100000} max={100000} step={step} value={+inUnits(d).toFixed(3)} onChange={(v) => put({ deg: fromUnits(d, v) })} />
      <Num label="Velocidad" unit="rpm" min={-vr * 1.3} max={vr * 1.3} step={1} value={d.velocity} onChange={(v) => put({ velocity: v })} />
      <Num label="Par" unit="N·m" min={-tmax} max={tmax} step={0.01} value={d.torque} onChange={(v) => put({ torque: v })} />
      <Num label="Temperat." unit="°C" min={0} max={90} step={0.5} value={d.temperature} onChange={(v) => put({ temperature: v })} />
    </>
  )
}

function Config({ d, set }: { d: Motor; set: Props['set'] }) {
  const re = (p: Partial<Motor>) => set(reconfig(d, p))
  const put = (p: Partial<Motor>) => set(d.mode === 'fixed' ? fixed(d, p) : p)
  const cartBtn = (c: Cart, sel: boolean, onClick: () => void) => (
    <button key={c} className={'up-type mot-cart' + (sel ? ' sel' : '')} onClick={onClick}><i style={{ background: CART_COLOR[c] }} />{CART_NAME[c]} · {rated(c)} rpm</button>
  )
  return (
    <details className="mot-sec" open>
      <summary>Configuración del motor</summary>
      {d.kind === '11W' ? (
        <>
          <div className="mot-lbl">Cartucho montado <em>(físico: decide la velocidad y el par reales)</em></div>
          <div className="up-types">{CARTS.map((c) => cartBtn(c, d.cart === c, () => put({ cart: c })))}</div>
        </>
      ) : <div className="dev-note">El motor de 5.5W no tiene cartucho intercambiable: siempre da 200 rpm y 0,5 N·m.</div>}
      <div className="mot-lbl">Gearset configurado <em>(set_gearing · el botón «Gears» del Brain)</em></div>
      <div className="up-types">{CARTS.map((c) => cartBtn(c, d.gearset === c, () => re({ gearset: c })))}</div>
      {d.kind === '11W' && d.cart !== d.gearset && (
        <div className="dd-warn on">El gearset configurado ({CART_NAME[d.gearset]}) no es el cartucho montado ({CART_NAME[d.cart]}): las vueltas, los grados y las rpm salen escalados ×{(RATIO[d.cart] / RATIO[d.gearset]).toFixed(2)}, como en un robot real mal configurado. <button className="dev-type" onClick={() => re({ gearset: d.cart })}>Igualar</button></div>
      )}
      <label className="dd-chk"><input type="checkbox" checked={d.reversed} onChange={(ev) => re({ reversed: ev.target.checked })} />Invertido (set_reversed): cambia el signo de todo lo que se lee y se manda</label>
      <label className="dd-row"><span>Unidades</span><select value={d.units} onChange={(ev) => set({ units: ev.target.value as Units })}>{(Object.keys(UNITS) as Units[]).map((k) => <option key={k} value={k}>{UNITS[k]}</option>)}</select></label>
      <div className="mot-lbl">Modo de freno <em>(set_brake_mode)</em></div>
      <div className="up-types">{(Object.keys(BRAKES) as Brake[]).map((b) => <button key={b} className={'up-type' + (d.brake === b ? ' sel' : '')} onClick={() => set({ brake: b, ...(b === 'hold' ? { holdAt: d.deg } : {}) })}>{BRAKES[b].name}</button>)}</div>
      <div className="dev-note">{BRAKES[d.brake].hint}</div>
      <Num label="Lím. corr." unit="mA" min={0} max={SPEC[d.kind].imax} step={50} value={d.ilim} onChange={(v) => put({ ilim: v })} />
      <Num label="Lím. tens." unit="mV" min={0} max={12000} step={100} value={d.vlim} onChange={(v) => put({ vlim: v })} />
    </details>
  )
}

// Lo que devuelve cada función de lectura de pros::Motor con el estado actual
function Readings({ d }: { d: Motor }) {
  const u = UNIT[d.units], dp = d.units === 'rotations' ? 3 : d.units === 'counts' ? 0 : 2
  const rows: [string, string, string][] = [
    ['get_position()', `${inUnits(d).toFixed(dp)} ${u}`, 'Posición desde el último tare, en las unidades del encoder.'],
    ['get_raw_position(&ts)', `${d.raw} · ts ${d.stamp} ms`, `Cuentas del encoder sin restar el cero (${ticksPerRev(d.gearset)} por vuelta con ${CART_NAME[d.gearset]}) y el instante de la lectura.`],
    ['get_target_position()', d.cmd.kind === 'absolute' ? `${inUnits(d, d.cmd.target).toFixed(dp)} ${u}` : '—', 'Último objetivo de move_absolute / move_relative.'],
    ['get_actual_velocity()', `${d.velocity.toFixed(1)} rpm`, 'Velocidad medida, en rpm del gearset configurado.'],
    ['get_target_velocity()', `${d.cmd.kind === 'velocity' ? Math.round(d.cmd.rpm) : 0} rpm`, 'Velocidad pedida con move_velocity.'],
    ['get_current_draw()', `${d.current} mA`, 'Corriente que consume ahora.'],
    ['get_voltage()', `${d.voltage} mV`, 'Tensión que el motor aplica a su bobinado.'],
    ['get_torque()', `${d.torque.toFixed(3)} N·m`, 'Par en el eje de salida.'],
    ['get_power()', `${d.power.toFixed(2)} W`, 'Potencia eléctrica que consume.'],
    ['get_efficiency()', `${d.efficiency} %`, 'Potencia mecánica entregada ÷ eléctrica consumida (0 % parado o calado; ~100 % girando libre).'],
    ['get_temperature()', `${d.temperature.toFixed(1)} °C`, 'Temperatura interna.'],
    ['get_direction()', `${d.direction}`, '1 hacia delante, −1 hacia atrás.'],
    ['get_faults()', `0x${d.faults.toString(16)} (${bits(d.faults, FAULT)})`, 'Fallos: sobretemperatura, sobrecorriente…'],
    ['get_flags()', `0x${d.flags.toString(16)} (${bits(d.flags, FLAG)})`, 'Banderas: velocidad cero, posición cero…'],
    ['is_over_temp()', `${d.level > 0}`, `Verdadero desde ${LEVELS[0]} °C (ya recorta la corriente).`],
    ['is_over_current()', `${d.limited}`, 'Verdadero mientras el límite de corriente recorta el par.'],
    ['get_current_limit()', `${d.ilim} mA`, 'Límite configurado (set_current_limit).'],
    ['get_voltage_limit()', `${d.vlim} mV`, 'Límite configurado (set_voltage_limit).'],
    ['get_brake_mode()', BRAKES[d.brake].pros, 'Modo de freno al parar.'],
    ['get_gearing()', GEAR_PROS[d.gearset], 'Gearset configurado (no el cartucho montado).'],
    ['get_encoder_units()', `E_MOTOR_ENCODER_${d.units.toUpperCase()}`, 'Unidades de las posiciones.'],
    ['is_reversed()', `${d.reversed}`, 'Si el sentido está invertido.'],
    ['set_zero_position / tare', `cero en ${Math.round(d.zero * 50)} cuentas`, 'Dónde está el cero de get_position respecto a la cuenta cruda.'],
  ]
  return (
    <details className="mot-sec" open>
      <summary>Lo que lee el programa (pros::Motor)</summary>
      <div className="mot-api">{rows.map(([f, v, h]) => <div key={f} title={h}><code>{f}</code><b>{v}</b><span>{h}</span></div>)}</div>
    </details>
  )
}

export function Editor({ data, set }: Props) {
  const d = data as unknown as Motor
  const s = SPEC[d.kind], cart = d.kind === '5.5W' ? 'green' : d.cart
  const mode = (m: Motor['mode']) => <button className={'up-type' + (d.mode === m ? ' sel' : '')} onClick={() => set(m === 'fixed' ? { mode: m, cmd: { ...d.cmd, kind: 'brake' } } : { mode: m, rot: d.rot, wr: 0, integ: 0, cmd: { ...d.cmd, kind: 'brake' }, holdAt: d.deg })}>{m === 'fixed' ? 'Fijo' : 'Playground'}</button>
  return (
    <div className="dd">
      <div className="up-types">{mode('fixed')}{mode('playground')}</div>
      <div className="mot-spec">
        <b>V5 Smart Motor {d.kind}</b> · {d.kind === '11W' ? `cartucho ${CART_NAME[cart]}` : 'sin cartucho'} · {d.kind === '11W' ? rated(cart) : 200} rpm · calado {d.kind === '11W' ? (2.1 * RATIO[cart] / 36).toFixed(2) : s.tstall} N·m · {s.pmax} W
      </div>
      {d.mode === 'playground' ? <Playground d={d} set={set} /> : <Fixed d={d} set={set} />}
      <Config d={d} set={set} />
      <Readings d={d} />
      <div className="dev-note">En el Brain: «Gears» cambia el gearset configurado; las flechas giran el motor un 10 % más en cada toque (mantenidas, tras 1 s siguen subiendo) y el cuadrado lo para.</div>
    </div>
  )
}
