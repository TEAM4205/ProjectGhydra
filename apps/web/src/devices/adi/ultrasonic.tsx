import { useRef, type PointerEvent as RPointerEvent } from 'react'
import type { DeviceData } from '../registry.ts'
import { Num } from '../ui.tsx'
import type { AdiDef } from './adi.ts'
import { Api, clamp, CW, CH, CYAN, MODES, Tabs, txt, type Mode, type Props } from './common.tsx'
import { icons } from './icons.ts'

// Ultrasonido (2 cables: ping en A/C/E/G y echo en el siguiente): get_value() en cm, 0 si no ve nada.
// Playground: vista cenital a 1 px por cm, con el sensor a la izquierda mirando a la derecha y un objeto redondo que se arrastra.
// shortcut: alcance 3–300 cm y cono de ±15° inventados (el sensor real da lecturas raras con objetos redondos o blandos); ajustar con datos reales
type U = { mode: Mode; cm: number; obj: { x: number; y: number }; r: number }
export const MIN = 3, MAX = 300, FOV = 15 * Math.PI / 180
const SENSOR = { x: 20, y: CH / 2 }
const defaults: DeviceData = { mode: 'playground', cm: 150, obj: { x: 170, y: CH / 2 }, r: 20 } satisfies U

export function sense(d: Pick<U, 'obj' | 'r'>) {
  const dx = d.obj.x - SENSOR.x, dy = d.obj.y - SENSOR.y, cm = Math.round(Math.hypot(dx, dy) - d.r)
  return dx > 0 && Math.abs(dy) - d.r <= dx * Math.tan(FOV) && cm >= MIN && cm <= MAX ? cm : 0
}
function tick(raw: DeviceData): DeviceData | null {
  const d = raw as unknown as U, cm = sense(d)
  return d.mode === 'playground' && cm !== d.cm ? { cm } : null
}

function Scene({ d, set }: { d: U; set: Props['set'] }) {
  const cv = useRef<HTMLCanvasElement>(null), live = useRef({ d, set }), drag = useRef<{ ox: number; oy: number } | null>(null)
  live.current = { d, set }
  const draw = (el: HTMLCanvasElement | null) => {
    cv.current = el
    const g = el?.getContext('2d')
    if (!g) return
    g.fillStyle = '#141414'; g.fillRect(0, 0, CW, CH)
    g.fillStyle = d.cm ? 'rgba(67,189,224,.16)' : 'rgba(255,255,255,.05)'
    g.beginPath(); g.moveTo(SENSOR.x, SENSOR.y); g.arc(SENSOR.x, SENSOR.y, MAX, -FOV, FOV); g.closePath(); g.fill()
    if (d.cm) { // rayo hasta la superficie del objeto
      const a = Math.atan2(d.obj.y - SENSOR.y, d.obj.x - SENSOR.x)
      g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.moveTo(SENSOR.x, SENSOR.y); g.lineTo(SENSOR.x + Math.cos(a) * d.cm, SENSOR.y + Math.sin(a) * d.cm); g.stroke()
    }
    g.fillStyle = '#808080'; g.beginPath(); g.arc(d.obj.x, d.obj.y, d.r, 0, 7); g.fill()
    g.fillStyle = '#2f2f2f'; g.strokeStyle = '#e8e9ea'; g.lineWidth = 2; g.fillRect(0, SENSOR.y - 22, 22, 44); g.strokeRect(0, SENSOR.y - 22, 22, 44)
    g.fillStyle = '#00acd7'; g.fillRect(18, SENSOR.y - 10, 4, 20)
    txt(g, d.cm ? `${d.cm} cm` : 'sin objeto (0)', CW / 2, CH - 14, 13, '#fff', 'center', 700)
  }
  const at = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect()
    return { x: ((e.clientX - b.left) / b.width) * CW, y: ((e.clientY - b.top) / b.height) * CH }
  }
  const down = (e: RPointerEvent) => {
    const { x, y } = at(e), { obj, r } = live.current.d
    if (Math.hypot(x - obj.x, y - obj.y) > r + 10) return
    e.currentTarget.setPointerCapture(e.pointerId); drag.current = { ox: obj.x - x, oy: obj.y - y }
  }
  const move = (e: RPointerEvent) => {
    if (!drag.current) return
    const { x, y } = at(e), r = live.current.d.r
    live.current.set({ obj: { x: clamp(x + drag.current.ox, r, CW - r), y: clamp(y + drag.current.oy, r, CH - r) } })
  }
  return <canvas ref={draw} className="dd-cv" width={CW} height={CH} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
    onWheel={(e) => live.current.set({ r: clamp(live.current.d.r - Math.sign(e.deltaY) * 2, 4, 60) })} />
}

function Editor({ data, set }: Props) {
  const d = data as unknown as U
  return (
    <div className="dd">
      <Tabs value={d.mode} items={MODES} onChange={(mode) => set({ mode })} />
      <div className="mot-spec"><b>ADIUltrasonic</b> · {MIN}–{MAX} cm · 0 = no ve ningún objeto</div>
      {d.mode === 'fixed'
        ? <Num label="Distancia" unit="cm" min={0} max={MAX} step={1} value={d.cm} onChange={(cm) => set({ cm })} />
        : (
          <>
            <Scene d={d} set={set} />
            <div className="dev-note">Arrastra el objeto; con la rueda sobre el lienzo cambia su tamaño. Solo lo ve si cae dentro del cono.</div>
            <Num label="Radio" unit="cm" min={4} max={60} step={1} value={d.r} onChange={(r) => set({ r })} />
          </>
        )}
      <Api cls="pros::ADIUltrasonic" rows={[['get_value()', d.cm, 'Distancia al objeto más cercano en cm; 0 si no hay ninguno.']]} />
    </div>
  )
}

// shortcut: la pantalla Triports no enseña nada derivable de un ultrasonido (sus 2 puertos quedan como estén); añadir si hay captura
export const ultrasonic: AdiDef = { type: 'ultrasonic', name: 'Ultrasonic', icon: icons.ultrasonic, ports: 2, defaults, tick, Editor }
