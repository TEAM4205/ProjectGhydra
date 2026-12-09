import { controllers, useDevices } from '../../store/devices.ts'
import type { DeviceData } from '../registry.ts'

type Props = { port: number; data: DeviceData; set: (patch: DeviceData) => void }
const RED = '#e0312c'

// Ilustración del V5 Controller (solo decorativa: el mapeo de teclas llegará después)
function Art() {
  const key = (x: number, y: number, glyph: React.ReactNode) => <g key={`${x},${y}`}><circle cx={x} cy={y} r="11.5" fill="#0b0b0b" stroke="#2a2a2a" /><g fill={RED} fontSize="11" fontWeight="700" textAnchor="middle">{glyph}</g></g>
  const tri = (x: number, y: number, rot: number) => <polygon points="0,-4.5 4.5,3.5 -4.5,3.5" transform={`translate(${x} ${y}) rotate(${rot})`} fill={RED} />
  const stick = (x: number) => <g><circle cx={x} cy="96" r="30" fill="#0a0a0a" stroke="#262626" strokeWidth="2" /><circle cx={x} cy="96" r="21" fill="#1b1b1b" stroke="#2f2f2f" /><circle cx={x - 3} cy="93" r="13" fill="#232323" /></g>
  const label = (x: number, y: number, t: string) => <text x={x} y={y} fill={RED} fontSize="10" fontWeight="700" textAnchor="middle">{t}</text>
  return (
    <svg className="ctl-art" viewBox="0 0 340 230" role="img" aria-label="V5 Controller">
      {/* cuerpo y empuñaduras */}
      <path d="M52 30Q170 4 288 30Q330 44 335 112Q340 205 300 222Q268 230 254 192Q246 168 214 166H126Q94 168 86 192Q72 230 40 222Q0 205 5 112Q10 44 52 30Z" fill="#141414" stroke="#0a0a0a" strokeWidth="2" />
      {/* gatillos */}
      <path d="M62 24Q76 10 104 12L100 26Z M278 24Q264 10 236 12L240 26Z" fill="#2a2d30" />
      {/* placa */}
      <path d="M64 40Q170 18 276 40Q300 48 296 80L286 142Q170 166 54 142L44 80Q40 48 64 40Z" fill="#4a4e53" />
      <path d="M64 110Q170 96 276 110L286 142Q170 166 54 142Z" fill="#40444a" />
      {/* pantalla */}
      <rect x="121" y="44" width="98" height="60" rx="3" fill="#111" />
      <rect x="125" y="48" width="90" height="52" fill="#9aa5a6" />
      <text x="129" y="60" fill="#161a1a" fontSize="11">Home</text>
      <g fill="#161a1a"><rect x="187" y="51" width="8" height="6" rx="1" /><rect x="198" y="51" width="8" height="6" rx="1" /><rect x="208" y="52" width="3" height="5" /></g>
      <rect x="129" y="63" width="27" height="24" fill="#141818" />
      <rect x="157" y="63" width="27" height="24" fill="#7f8b8c" /><rect x="185" y="63" width="27" height="24" fill="#7f8b8c" />
      <path d="M134 83q-3-9 2-12q3-2 6-1h4q3-1 6 1q5 3 2 12q-2 2-4 0l-3-3h-6l-3 3q-2 2-4 0z" fill="#9aa5a6" />
      <path d="M163 82V68h12v14zM166 72h6M166 76h6" stroke="#161a1a" strokeWidth="1.4" fill="none" />
      <path d="M200 83l8-12M198 71l5 5" stroke="#161a1a" strokeWidth="2.4" fill="none" />
      <rect x="129" y="88" width="82" height="10" fill="#141818" />
      <text x="170" y="96.5" fill="#cfd8d8" fontSize="8.5" textAnchor="middle">Drive</text><polygon points="204,90.5 204,95.5 208,93" fill="#cfd8d8" />
      {/* joysticks, marcas de ejes */}
      {stick(62)}{stick(278)}
      {label(32, 44, '▴▾3')}{label(48, 66, '◂▸4')}{label(308, 44, '2▴▾')}{label(292, 66, '1◂▸')}
      {/* cruceta y botones */}
      {key(100, 112, tri(100, 112, 0))}
      {key(80, 130, tri(80, 130, -90))}{key(120, 130, tri(120, 130, 90))}{key(100, 148, tri(100, 148, 180))}
      {key(240, 112, <text x="240" y="116">X</text>)}{key(221, 130, <text x="221" y="134">Y</text>)}{key(259, 130, <text x="259" y="134">A</text>)}{key(240, 148, <text x="240" y="152">B</text>)}
      {/* logo y botón de salida */}
      <text x="170" y="122" fill={RED} fontSize="17" fontWeight="800" textAnchor="middle" letterSpacing="1" fontStyle="italic">VEX</text>
      <rect x="157" y="132" width="26" height="26" rx="3" fill="#0b0b0b" stroke="#2a2a2a" />
      <path d="M163 145h8M167 141l-4 4 4 4M173 140a8 8 0 1 1-2 14" fill="none" stroke={RED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Editor({ port, data, set }: Props) {
  const smart = useDevices((s) => s.smart)
  const { slot, count, total } = controllers(smart), mine = slot[port]
  const partner = !!data.partner
  return (
    <div className="dd">
      <Art />
      <label className="dd-chk"><input type="checkbox" checked={partner} onChange={(e) => set({ partner: e.target.checked })} />Tiene un partner conectado</label>
      <div className="dd-read">
        <span>Brain lo ve como <b>{mine ? `Controller ${mine}` : 'ninguno'}</b></span>
        <span>{partner && mine ? `Partner: Controller ${mine + 1}${mine + 1 > 2 ? ' (ignorado)' : ''}` : 'Sin partner'}</span>
      </div>
      <div className="dev-note">Sin pantalla en VEXos: tocar su puerto muestra un aviso. Con «partner» marcado este mando trae al partner enchufado; si no, el partner es otro mando en otro puerto. Esta ilustración es solo decorativa: el mapeo de teclas llegará más adelante.</div>
      {(total > 2 || count > 2 || (!mine && total > 0)) && (
        <div className="dd-warn on">El Brain solo atiende a los dos primeros mandos conectados{mine ? '' : ' y este no cuenta'}; los demás se ignoran hasta que se desconecte alguno.</div>
      )}
    </div>
  )
}
