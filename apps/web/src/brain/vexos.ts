// Pantallas de VEXos en el canvas 480x272 del Brain, a partir de capturas reales a resolución nativa.
import arrowDownUrl from './assets/arrow-down.png'
import arrowUpUrl from './assets/arrow-up.png'
import brainUrl from './assets/brain.png'
import teamUrl from './assets/team.png'
import ctrl1Url from './assets/ctrl1.png'
import ctrl2Url from './assets/ctrl2.png'
import devicesUrl from './assets/devices.png'
import eventlogUrl from './assets/eventlog.png'
import hdrCtrl2Url from './assets/hdr-ctrl2.png'
import homeUrl from './assets/home.png'
import programUrl from './assets/program.png'
import triportsUrl from './assets/triports.png'
import type { Ev, Kind } from '../store/eventlog.ts'
import { deviceDef, deviceIcon } from '../devices/registry.ts'
import { ROTATIONS } from '../store/settings.ts'
import type { Device } from '../store/devices.ts'
import { triportText, type Triport } from '../store/triports.ts'
import { CREDITS_PAGES, drawCredits } from './credits.ts'
import { FONT, fit, frame, H, line, mono, rect, text, W } from './gfx.ts'
import { drawUserIcon, userIconsReady } from './usericons.ts'

export { H, W } from './gfx.ts'

const HEADER = 32
const BG = '#191919'
export const VEMUOS_VERSION = '0.1.0 alpha'

export type ScreenId = 'home' | 'programs' | 'program' | 'triports' | 'device' | 'devices' | 'brain' | 'eventlog' | 'credits' | 'settings' | 'confirm' | 'about'
export type Tile = { id: string; label: string; enabled: boolean; x: number; y: number; w: number; h: number }

const img = (url: string) => { const i = new Image(); i.src = url; return i }
const IMG = { home: img(homeUrl), devices: img(devicesUrl), brain: img(brainUrl), team: img(teamUrl), eventlog: img(eventlogUrl), arrowUp: img(arrowUpUrl), arrowDown: img(arrowDownUrl), ctrl1: img(ctrl1Url), ctrl2: img(ctrl2Url), hdrCtrl2: img(hdrCtrl2Url), program: img(programUrl), triports: img(triportsUrl) }
// El canvas no espera a las fuentes web: se cargan junto con las imágenes antes de arrancar
export const ready = Promise.all([...Object.values(IMG).map((i) => i.decode()), userIconsReady, document.fonts.load('20px "Noto Sans"'), document.fonts.load('bold 20px "Noto Sans"')])

// Home: rejilla 4x2 de 120 px. Recuadro medido en la captura: x 112..246, y 36..157 (Devices).
// shortcut: la fila de abajo se estima por simetría, medirla cuando haya captura con un slot seleccionado.
const home = (id: string, label: string, col: number, row: number, enabled: boolean): Tile =>
  ({ id, label, enabled, x: 112 + (col - 1) * 120, y: row ? 158 : 36, w: 135, h: row ? 112 : 122 })

// Device Info: rejilla de 7 columnas (centros medidos) y filas de 60 px; recuadro de 69x60 (x 136..204, y 32..91 en el Brain).
const DCOL = [33, 101, 170, 239, 308, 377, 446]
const dev = (id: string, label: string, col: number, row: number): Tile =>
  ({ id, label, enabled: true, x: DCOL[col] - 34, y: 32 + row * 60, w: 69, h: 60 })

const PAGER: Tile[] = [
  { id: 'pgup', label: '', enabled: true, x: 430, y: 32, w: 49, h: 49 },
  { id: 'pgdown', label: '', enabled: true, x: 430, y: 224, w: 49, h: 48 },
]

export const TILES: Record<ScreenId, Tile[]> = {
  home: [
    home('drive', 'Drive', 0, 0, false),
    home('devices', 'Devices', 1, 0, true),
    home('settings', 'Settings', 2, 0, true),
    home('vex', 'VEX', 3, 0, false),
    home('slot1', '', 0, 1, false),
    home('slot2', '', 1, 1, false),
    home('slot3', '', 2, 1, false),
    home('programs', 'Programs', 3, 1, true),
  ],
  // User Programs: la misma rejilla 4x2 que Home, con los 8 slots de programa
  programs: Array.from({ length: 8 }, (_, i) => home('slot' + (i + 1), '', i % 4, i >> 2, false)),
  // Menú de un programa: Run y Timed Run aún no tienen pantalla (sin zona táctil); Match, Wiring y Controls abren un aviso
  program: [
    { id: 'match', label: 'Match', enabled: false, x: 240, y: 32, w: 120, h: 120 },
    { id: 'wiring', label: 'Wiring', enabled: false, x: 360, y: 32, w: 120, h: 120 },
    { id: 'controls', label: 'Controls', enabled: false, x: 360, y: 152, w: 120, h: 120 },
  ],
  // 3-Wire Ports: 8 celdas de 240x60 (A..D a la izquierda, E..H a la derecha); tocar una cambia el modo del puerto
  triports: Array.from({ length: 8 }, (_, i) => ({ id: 'tp' + i, label: 'ABCDEFGH'[i], enabled: true, x: (i >> 2) * 240, y: 32 + (i % 4) * 60, w: 240, h: 60 })),
  device: [], // la pantalla de cada dispositivo la define su tipo (devices/registry.ts)
  devices: [
    dev('controller2', 'Controller 2', 0, 0),
    dev('controller1', 'Controller 1', 1, 0),
    dev('brain', 'Brain', 2, 0),
    dev('battery', 'Battery', 3, 0),
    dev('triports', 'Triports', 4, 0),
    ...Array.from({ length: 21 }, (_, i) => dev('port' + (i + 1), 'Port ' + (i + 1), i % 7, 1 + Math.floor(i / 7))),
  ],
  // Brain (Device Info → Brain): celdas de 119x59/60 separadas por líneas en x=119 e y=91/151/211
  // Event Log: flechas de página (la de arriba va a la página anterior, la de abajo a la siguiente)
  eventlog: PAGER,
  credits: PAGER,
  // Settings: 5 filas de ajustes a la izquierda y 6 acciones a la derecha, de 40 px
  settings: [
    ...['language', 'brightness', 'theme', 'rotation', 'radio'].map((id, i) => ({ id, label: id, enabled: true, x: 0, y: 32 + i * 40, w: 239, h: 40 })),
    ...['reset', 'delete', 'ctrlserial', 'vemuserial', 'aboutos', 'aboutproject'].map((id, i) => ({ id, label: id, enabled: true, x: 240, y: 32 + i * 40, w: 240, h: 40 })),
  ],
  confirm: [
    { id: 'ok', label: 'Ok', enabled: true, x: 0, y: 229, w: 164, h: 43 },
    { id: 'cancel', label: 'Cancel', enabled: true, x: 320, y: 229, w: 160, h: 43 },
  ],
  about: [],
  brain: [
    { id: 'eventlog', label: 'Event Log', enabled: true, x: 120, y: 32, w: 119, h: 59 },
    { id: 'oscredits', label: 'VEMUos Credits', enabled: true, x: 0, y: 212, w: 119, h: 60 },
  ],
}

export function hit(screen: ScreenId, x: number, y: number): Tile | undefined {
  return TILES[screen].find((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h)
}

// ── Renderizado nativo ──────────────────────────────────────────────────────────────────────────
// VEMUos solo dibuja como lo haría el Brain: rectángulos, líneas, texto y bitmaps en coordenadas enteras,
// colores sólidos de 16 bits (RGB565), sin alfa, degradados, sombras ni transformaciones, doble buffer
// y las animaciones a ~20 fotogramas por segundo (ver docs/research/03-v5-brain-hardware.md y 02-vex-sdk-abi.md).
// Los efectos "suaves" son fundidos por pasos discretos (un paso por fotograma).
export const FPS = 20 // el Brain anima entre 10 y 29 fps; 20 da fundidos fluidos sin aspecto moderno

export type Link = { main: boolean; partner: boolean; radio: boolean }
export type Slot = { icon: string; name: string; desc: string; type: string } | null // programa cargado en un slot
export type Info = { team: string; robot: string; vexnet: string; memMB: number; sd: boolean; events: Ev[]; page: number; slots: Slot[]; open: number; triports: Triport[]; smart: (Device | null)[]; settings: { brightness: number; rotation: number; ctrlSerial: boolean; vemuSerial: boolean }; confirm: string[] } // open: slot del programa o puerto del dispositivo abierto

// Cabecera derecha recompuesta con sprites de la captura de Home (x 370..480):
// mando(s) + barras de señal si hay radio, mando + cable si no, solo Brain si no hay nada.
// Todo mide 30 px de alto desde y=2; el degradado de la barra es uniforme en x, así que los recortes encajan.
const BAR_X = [418, 422, 426, 430, 434]
const BAR_TOP = [17, 14, 11, 8, 5]

function drawHeader(g: CanvasRenderingContext2D, l: Link, step: number) {
  g.drawImage(IMG.home, 300, 0, 1, HEADER, 370, 0, W - 370, HEADER) // fondo
  g.drawImage(IMG.home, 443, 2, 32, 30, 443, 2, 32, 30) // Brain con su batería
  const ctrl1 = (x: number) => g.drawImage(IMG.home, 377, 2, 34, 30, x, 2, 34, 30)
  // El 2 va a la izquierda del 1. Con radio se juntan contra las barras; sin radio el 1 queda donde estaba.
  const x1 = l.partner && l.radio ? 382 : 377
  if (l.main) ctrl1(x1)
  if (l.main && l.partner) g.drawImage(IMG.hdrCtrl2, x1 - 38, 2)
  if (l.radio) {
    // Sin mando conectado las barras se apagan y se encienden de la más alta a la más baja (0,5 s por paso)
    const n = step % 10
    BAR_X.forEach((x, i) => {
      const lit = l.main || (n <= 5 ? i < 5 - n : i >= 10 - n)
      if (lit) g.drawImage(IMG.home, x, BAR_TOP[i], 2, 22 - BAR_TOP[i], x, BAR_TOP[i], 2, 22 - BAR_TOP[i])
      else rect(g, x, BAR_TOP[i], 2, 22 - BAR_TOP[i], '#6b6b6b') // apagada: gris sólido, sin alfa
    })
    g.drawImage(IMG.home, 424, 23, 7, 9, 424, 23, 7, 9) // la V de VEXnet
  } else if (l.main) {
    // shortcut: cables inventados (sin captura real): 1 → Brain y, si hay partner, 2 → 1
    const pts = [[413, 13], [423, 13], [431, 19], [441, 19]]
    for (let k = 0; k < 3; k++) for (const dy of [0, 1]) line(g, pts[k][0], pts[k][1] + dy, pts[k + 1][0], pts[k + 1][1] + dy, '#d6d6d6')
    if (l.partner) for (const dy of [0, 1]) line(g, x1 - 4, 16 + dy, x1 + 1, 16 + dy, '#d6d6d6')
  }
}

// Slot de programa (medido en una captura de Home con programas): el icono de Home (~80 % del de la lista) va centrado
// en la celda de 120 px a y=199 (fila de abajo; la de arriba 120 px más arriba), con la etiqueta "N:nombre" de 15 px
// centrada bajo él (baseline 262). El cuadrado con el número se tapa con el fondo.
const cell = (col: number, row: number) => ({ x: col * 120, y: row ? 0 : -120 }) // medidas de la fila de abajo
function drawSlot(g: CanvasRenderingContext2D, s: NonNullable<Slot>, n: number, col: number, row: number) {
  const { x, y } = cell(col, row)
  rect(g, x, y + 158, 120, 112, BG)
  drawUserIcon(g, s.icon, x + 60, y + 199, true)
  text(g, `${n}:${s.name}`, x + 58, y + 262, 15, '#fff', 'center')
}
// Con algún programa cargado, la carpeta de Home se llama "User" en vez de "Programs"
function drawHomeSlots(g: CanvasRenderingContext2D, slots: Slot[]) {
  slots.slice(0, 3).forEach((s, k) => s && drawSlot(g, s, k + 1, k, 1))
  if (slots.some(Boolean)) {
    rect(g, 376, 244, 88, 26, BG)
    text(g, 'User', 419, 262, 15, '#fff', 'center')
  }
}

// Slot vacío: cuadrado de 3 px con otro macizo detrás y el número (medido en Home, #414042)
function placeholder(g: CanvasRenderingContext2D, n: number, col: number, row: number) {
  const { x, y } = cell(col, row), PH = '#414042'
  rect(g, x + 35, y + 178, 58, 52, PH)
  rect(g, x + 27, y + 185, 58, 52, PH)
  rect(g, x + 30, y + 188, 52, 46, BG)
  text(g, String(n), x + 56, y + 227, 42, PH, 'center', true)
}

// User Programs: sin captura; cabecera de Home con otro título y los 8 slots
function drawProgramsScreen(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  rect(g, 0, 0, W, H, BG)
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, 'User Programs', 8, 24, 22, '#fff')
  drawHeader(g, link, step)
  for (let n = 1; n <= 8; n++) {
    const s = info.slots[n - 1]
    if (s) drawSlot(g, s, n, (n - 1) % 4, (n - 1) >> 2)
    else placeholder(g, n, (n - 1) % 4, (n - 1) >> 2)
  }
  const t = TILES.programs.find((t) => t.id === pressed)
  if (t) frameHome(g, t, !!info.slots[+t.id.slice(4) - 1])
}

// Parte `text` en líneas de como mucho `max` px (por palabras; una palabra más larga que la línea se corta por letras)
function wrap(g: CanvasRenderingContext2D, text: string, size: number, max: number) {
  g.font = `${size}px ${FONT}`
  const out: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    for (let w = word; w; ) {
      const trial = cur ? `${cur} ${w}` : w
      if (g.measureText(trial).width <= max) { cur = trial; break }
      if (cur) { out.push(cur); cur = ''; continue }
      let n = w.length
      while (n > 1 && g.measureText(w.slice(0, n)).width > max) n--
      out.push(w.slice(0, n)); w = w.slice(n)
    }
  }
  if (cur) out.push(cur)
  return out
}

// Menú de un programa (captura de "Drive Forward", sin el marco de selección ni los textos variables): el nombre en la
// cabecera y, en las cajas grises, Description, Slot y Program Type.
function drawProgramScreen(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  g.drawImage(IMG.program, 0, 0)
  drawHeader(g, link, step)
  // Marco rojo de 4 px medido en Run (x 24..104, y 36..152), desplazado a su celda.
  // shortcut: el de Controls se estima (no hay captura): la celda entera con un margen de 2 px
  const t = TILES.program.find((t) => t.id === pressed)
  if (t) t.id === 'controls' ? frame(g, t.x + 2, t.y + 2, t.w - 4, t.h - 4, 4, '#ff2600') : frame(g, t.x + 24, 36, 81, 117, 4, '#ff2600')
  const p = info.slots[info.open - 1]
  if (!p) return
  text(g, p.name, 8, 24, 22, '#fff')
  wrap(g, p.desc, 15, 218).slice(0, 5).forEach((l, i) => text(g, l, 10, 188 + i * 18, 15, '#ddd'))
  text(g, String(info.open), 299, 197, 20, '#ddd', 'center')
  text(g, p.type, 299, 257, 20, '#ddd', 'center')
}

// 3-Wire Ports (medido en dos capturas): celdas de 240x60 separadas por líneas de 1 px #989898; icono de 25x26 en
// (6,16); el modo en la primera línea (x=41) y el valor en la segunda, alineado a la derecha en x=180.
function drawTriports(g: CanvasRenderingContext2D, link: Link, step: number, info: Info) {
  rect(g, 0, 0, W, H, BG)
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, '3-Wire Ports', 8, 24, 22, '#fff')
  drawHeader(g, link, step)
  rect(g, 239, HEADER, 1, H - HEADER, '#989898')
  for (const y of [91, 151, 211]) rect(g, 0, y, W, 1, '#989898')
  info.triports.forEach((p, i) => {
    const x = (i >> 2) * 240, y = 32 + (i % 4) * 60, [mode, value] = triportText(p)
    g.drawImage(IMG.triports, i * 25, 0, 25, 26, x + 6, y + 16, 25, 26)
    mono(g, mode, x + 41, y + 25, '#fff')
    mono(g, value, x + 180 - value.length * 12.04, y + 49, '#fff')
  })
}

// Pantalla de un dispositivo: fondo, cabecera y título comunes; el cuerpo lo dibuja su tipo
function drawDeviceScreen(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  rect(g, 0, 0, W, H, BG)
  rect(g, 0, 0, W, HEADER, '#505050')
  drawHeader(g, link, step)
  const d = info.smart[info.open - 1], def = d && deviceDef(d.type)
  if (!d || !def) return
  text(g, def.title?.(info.open) ?? def.name, 8, 24, 22, '#fff')
  def.draw(g, { port: info.open, data: d.data, step, pressed })
}

// Settings (captura de VEXos): filas de 40 px, ajuste a la izquierda con su valor a la derecha, acciones a la derecha.
// Las acciones «Enable…» llevan una casilla; el resto de textos son los de VEXos.
function drawSettings(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  rect(g, 0, 0, W, H, BG)
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, 'Settings', 8, 24, 22, '#fff')
  drawHeader(g, link, step)
  rect(g, 239, HEADER, 1, H - HEADER, '#989898')
  for (const y of [71, 111, 151, 191, 231]) rect(g, 0, y, W, 1, '#989898')
  const s = info.settings
  const left: [string, string][] = [['Language', 'English'], ['Brightness', `${s.brightness}%`], ['Theme', 'Dark'], ['Rotation', ROTATIONS[s.rotation]], ['Radio', 'VEXnet']]
  left.forEach(([k, v], i) => {
    text(g, k, 8, 60 + i * 40, 20, '#fff')
    g.font = `20px ${FONT}`
    text(g, v, 229, 60 + i * 40, fit(g, v, 20, 215 - g.measureText(k).width), '#fff', 'right')
  })
  const right: [string, boolean | null][] = [['Reset settings...', null], ['Delete programs...', null], ['Enable V5 Controller by Serial', s.ctrlSerial], ['Enable VEMU Serial', s.vemuSerial], ['About VEMUos', null], ['About VEMU Project (Ghydra)', null]]
  right.forEach(([k, on], i) => {
    text(g, k, 248, 60 + i * 40, fit(g, k, 20, on === null ? 225 : 192), '#fff')
    if (on === null) return
    frame(g, 455, 43 + i * 40, 16, 16, 2, '#cfcfcf')
    if (on) rect(g, 459, 47 + i * 40, 8, 8, '#43bde0')
  })
  const t = TILES.settings.find((t) => t.id === pressed)
  if (t) frame(g, t.x + 1, t.y + 1, t.w - 2, t.h - 1, 3, '#fe0000')
}

// Confirm (captura): fondo marrón con el texto en gris y, abajo, Ok a la izquierda y Cancel a la derecha;
// el botón pulsado lleva marco blanco y relleno más claro.
function drawConfirm(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  rect(g, 0, 0, W, H, '#000')
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, 'Confirm', 8, 24, 22, '#b0b0b0')
  drawHeader(g, link, step)
  rect(g, 0, HEADER, W, 197, '#84400f')
  info.confirm.forEach((l, i) => text(g, l, W / 2, 118 + i * 30, 22, '#a8a29a', 'center'))
  for (const [t, label] of [[TILES.confirm[0], 'Ok'], [TILES.confirm[1], 'Cancel']] as const) {
    if (pressed === t.id) {
      rect(g, t.x, t.y, t.w, t.h, '#fff')
      rect(g, t.x + 8, t.y + 9, t.w - 16, t.h - 16, '#5d5d5d')
      text(g, label, t.x + t.w / 2, t.y + 29, 20, '#000', 'center')
    } else {
      rect(g, t.x, t.y, t.w, t.h, '#3b3b3b')
      text(g, label, t.x + t.w / 2, t.y + 29, 20, '#a0a0a0', 'center')
    }
  }
}

// About: título en la cabecera y el texto debajo; info.open elige VEMUos (1) o el proyecto (2)
const ABOUT: [string, [string, string][]][] = [
  ['About VEMUos', [
    ['VEMUos ' + VEMUOS_VERSION, 'title'], ['Based on: VEXos 1.1.5', 'dim'],
    ['VEMUos is the operating system of the virtual Robot Brain in VEMU. It follows the look and behavior of VEXos as closely as possible: Home, Devices, Programs, the Event Log and the screen of each device.', ''],
    ['VEX and VEXos are trademarks of VEX Robotics, Inc. VEMUos is not affiliated with VEX Robotics.', 'dim'],
  ]],
  ['About VEMU Project (Ghydra)', [
    ['VEMU Project (Ghydra)', 'title'], ['Made by Team 4205 - github.com/TEAM4205/ProjectGhydra', 'dim'],
    ['VEMU is a VEX V5 emulator that runs entirely in your web browser. It brings together the virtual Robot Brain (VEMUos), Smart Port and 3-Wire devices, the V5 Controller, the Competition Switch, a code editor and a console.', ''],
    ['Its first goal is to run PROS 4 (C++) programs the way a real V5 Brain does.', ''],
  ]],
]
function drawAbout(g: CanvasRenderingContext2D, link: Link, step: number, info: Info) {
  const [title, blocks] = ABOUT[info.open === 2 ? 1 : 0]
  rect(g, 0, 0, W, H, BG)
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, title, 8, 24, 22, '#fff')
  drawHeader(g, link, step)
  let y = 58
  for (const [t, kind] of blocks) {
    if (kind === 'title') { text(g, t, 12, y + 4, 22, '#fff', 'left', true); y += 26; continue }
    wrap(g, t, 15, 456).forEach((l) => { text(g, l, 12, y, 15, kind === 'dim' ? '#9a9a9a' : '#ddd'); y += 19 })
    y += 8
  }
}

// Medidas de la captura: etiquetas 12.5 px #dedede en x=4/124 con baseline celda+14; valores 24 px blancos centrados.
function drawBrainInfo(g: CanvasRenderingContext2D, i: Info) {
  const LABEL = '#dedede'
  text(g, 'VEXnet Status', 4, 166, 13, LABEL)
  text(g, 'Memory Usage', 124, 166, 13, LABEL)
  text(g, 'VEMUos Credits', 4, 226, 13, LABEL)
  if (i.team) text(g, i.team, 59, 76, fit(g, i.team, 24, 110), '#fff', 'center')
  text(g, i.robot, 119, 135, fit(g, i.robot, 24, 228), '#fff', 'center')
  text(g, i.vexnet, 59, 198, fit(g, i.vexnet, 24, 110), '#fff', 'center')
  text(g, i.memMB.toFixed(1), 196, 198, 30, '#fff', 'right')
  text(g, 'MB', 210, 197, 15, '#fff')
  text(g, i.sd ? 'Yes' : 'No', 179, 258, 24, '#fff', 'center')
  // Pantalla del icono (x 282..427, y 110..191)
  text(g, 'VEMUos', 355, 136, 18, '#fff', 'center')
  text(g, VEMUOS_VERSION, 355, 160, 18, '#fff', 'center')
  text(g, '(Based on: VEXos 1.1.5)', 355, 180, 11, '#9a9a9a', 'center')
}

// Event Log: 9 entradas por página, del tiempo (blanco) y el texto (color según tipo). Medidas de la captura:
// tiempo en x=4, texto en x=92, tipografía de ~20 px, filas con baseline en BASE.
export const PER_PAGE = 9
export const pageCount = (n: number) => Math.max(1, Math.ceil(n / PER_PAGE))
export const arrowVisible = (id: string, page: number, last: number) => (id === 'pgup' ? page > 1 : id === 'pgdown' ? page < last : true)
const KIND_COLOR: Record<Kind, string> = { info: '#0000ff', error: '#ff0000', vexnet: '#ffff00', power: '#008000' }
const BASE = [52, 74, 98, 122, 146, 170, 194, 218, 242]
const hms = (t: number) => [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map((v) => String(v).padStart(2, '0')).join(':')

function drawEventLog(g: CanvasRenderingContext2D, i: Info, pressed?: string) {
  const last = pageCount(i.events.length), page = Math.min(Math.max(1, i.page), last)
  i.events.slice((page - 1) * PER_PAGE, page * PER_PAGE).forEach((e, k) => {
    text(g, hms(e.t), 4, BASE[k], 20, '#fff')
    text(g, e.text, 92, BASE[k], fit(g, e.text, 20, 335), KIND_COLOR[e.kind])
  })
  text(g, String(page).padStart(4, '0'), 455, 164, 12, '#fff', 'center')
  if (page > 1) g.drawImage(IMG.arrowUp, 432, 32)
  if (page < last) g.drawImage(IMG.arrowDown, 432, 224)
  const t = TILES.eventlog.find((t) => t.id === pressed)
  if (t && arrowVisible(t.id, page, last)) frame(g, t.x, t.y, t.w - 1, t.h, 2, '#ff2600') // marco rojo medido en la captura
}

// OS Credits: sin captura base; cabecera, título y contenido se dibujan con primitivas
function drawCreditsScreen(g: CanvasRenderingContext2D, link: Link, step: number, info: Info, pressed?: string) {
  rect(g, 0, 0, W, H, '#000')
  rect(g, 0, 0, W, HEADER, '#505050')
  text(g, 'OS Credits', 8, 24, 22, '#fff')
  drawHeader(g, link, step)
  const page = Math.min(Math.max(1, info.page), CREDITS_PAGES)
  drawCredits(g, page, { team: IMG.team, version: VEMUOS_VERSION })
  if (page > 1) g.drawImage(IMG.arrowUp, 432, 32)
  if (page < CREDITS_PAGES) g.drawImage(IMG.arrowDown, 432, 224)
  const t = PAGER.find((t) => t.id === pressed)
  if (t && arrowVisible(t.id, page, CREDITS_PAGES)) frame(g, t.x, t.y, t.w - 1, t.h, 2, '#ff2600')
}

// Marco de selección de Home/User Programs. Un slot con programa se comporta como un icono activo; lo no disponible
// (Drive, VEX, slots vacíos) se marca en rojo.
// shortcut: marco rojo medido solo en Drive (x 0..124, y 32..151, 5 px); el resto de celdas se deduce por simetría
function frameHome(g: CanvasRenderingContext2D, t: Tile, on: boolean) {
  if (on) frame(g, t.x, t.y, t.w, t.h, 6, '#fe8000')
  else frame(g, t.x + 8, t.y - (t.y < 100 ? 4 : 6), 125, 120, 5, '#fe0000')
}

export function draw(g: CanvasRenderingContext2D, screen: ScreenId, pressed: string | undefined, link: Link, step: number, info: Info) {
  g.imageSmoothingEnabled = false
  if (screen === 'credits') return drawCreditsScreen(g, link, step, info, pressed)
  if (screen === 'programs') return drawProgramsScreen(g, link, step, info, pressed)
  if (screen === 'device') return drawDeviceScreen(g, link, step, info, pressed)
  if (screen === 'settings') return drawSettings(g, link, step, info, pressed)
  if (screen === 'confirm') return drawConfirm(g, link, step, info, pressed)
  if (screen === 'about') return drawAbout(g, link, step, info)
  if (screen === 'triports') return drawTriports(g, link, step, info)
  if (screen === 'program') return drawProgramScreen(g, link, step, info, pressed)
  g.drawImage(IMG[screen], 0, 0)
  drawHeader(g, link, step)
  if (screen === 'brain') drawBrainInfo(g, info)
  if (screen === 'home') drawHomeSlots(g, info.slots)
  if (screen === 'devices') {
    // Mando conectado: su icono blanco sustituye al gris de su casilla
    for (const n of [link.main ? 1 : 0, link.partner ? 2 : 0]) {
      if (!n) continue
      const t = TILES.devices[n === 1 ? 1 : 0]
      rect(g, t.x + 6, 38, 56, 44, BG)
      g.drawImage(n === 1 ? IMG.ctrl1 : IMG.ctrl2, t.x + 8, 41)
    }
  }
  if (screen === 'devices') {
    // Dispositivo conectado: su bitmap (69 px de ancho, la casilla entera) sustituye al número del puerto, que pasa a ir debajo
    info.smart.forEach((d, i) => {
      const icon = d && deviceIcon(d.type, info.smart, i + 1)
      if (!icon) return
      const t = TILES.devices[5 + i], cx = DCOL[i % 7]
      g.fillStyle = 'rgb(25,25,25)'; g.fillRect(t.x, t.y, 69, 60) // el fondo de la captura (25), no el cuantizado a 16 bits
      g.drawImage(icon, cx - 34, t.y)
    })
    // Los números van en una segunda pasada: su base queda 2 px dentro de la casilla de abajo, que la primera borra
    info.smart.forEach((d, i) => { if (d && deviceIcon(d.type, info.smart, i + 1)) text(g, String(i + 1), DCOL[i % 7], TILES.devices[5 + i].y + 62, 14, '#e0e0e0', 'center', true) })
  }
  if (screen === 'eventlog') return drawEventLog(g, info, pressed)
  if (screen === 'brain') return // sin captura del resaltado en esta pantalla
  const t = TILES[screen].find((t) => t.id === pressed)
  if (!t) return
  if (screen === 'home') frameHome(g, t, t.id.startsWith('slot') ? !!info.slots[+t.id.slice(4) - 1] : t.enabled)
  else frame(g, t.x, t.y, t.w, t.h, 5, '#fe0000')
}

// Aviso modal. f = fotograma de animación (0 cerrado .. NOTICE_FRAMES abierto): el fondo se oscurece y el cuadro
// aparece con un fundido por pasos (un paso por fotograma).
// shortcut: aspecto aproximado (sin captura real de un aviso de VEXos); sustituir por la captura cuando exista.
export const NOTICE_FRAMES = 5
const NOTICE_LINE = 22
// Cuadro centrado: alto según el número de líneas; el botón OK queda en su parte baja
const noticeBox = (n: number) => { const h = 100 + n * NOTICE_LINE, y = Math.round((H - h) / 2); return { x: 50, y, w: 380, h, ok: { x: 190, y: y + h - 58, w: 100, h: 38 } } }
export const okHit = (x: number, y: number, n: number) => { const o = noticeBox(n).ok; return x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h }
const scratch = document.createElement('canvas').getContext('2d')!
export const noticeLines = (text: string) => wrap(scratch, text, 17, 340)

// Aviso breve no modal (como los de un IDE): aparece en la esquina inferior derecha, se mantiene ~3 s y se desvanece.
// Fundido por pasos de un fotograma; no bloquea el toque.
export const TOAST_FRAMES = 70 // 5 de entrada + 60 fijo + 5 de salida a 20 fps
export const toastLines = (text: string) => wrap(scratch, text, 14, 226)
export function drawToast(g: CanvasRenderingContext2D, lines: string[], k: number) {
  const w = 250, h = 22 + lines.length * 18, x = W - w - 10, y = H - h - 10
  g.globalAlpha = Math.max(0, Math.min(1, (k + 1) / 5, (TOAST_FRAMES - k) / 5))
  rect(g, x, y, w, h, '#6a6a6a')
  rect(g, x + 2, y + 2, w - 4, h - 4, '#2d2d2d')
  rect(g, x + 2, y + 2, 4, h - 4, '#fe8000')
  lines.forEach((l, i) => text(g, l, x + 18, y + 24 + i * 18, 14, '#fff'))
  g.globalAlpha = 1
}

// Cubre lo dibujado con negro a opacidad `a` (0..1); es lo único que se mezcla, y solo entre fotogramas
function veil(g: CanvasRenderingContext2D, a: number) {
  if (a <= 0) return
  g.globalAlpha = Math.min(1, a)
  rect(g, 0, 0, W, H, '#000')
  g.globalAlpha = 1
}

export function drawNotice(g: CanvasRenderingContext2D, lines: string[], okPressed: boolean, f: number) {
  if (f <= 0) return
  const a = Math.min(1, f / NOTICE_FRAMES)
  const { x, y, w, h, ok } = noticeBox(lines.length)
  veil(g, 0.6 * a)
  g.globalAlpha = a
  rect(g, x, y, w, h, '#6a6a6a')
  rect(g, x + 2, y + 2, w - 4, h - 4, '#2d2d2d')
  lines.forEach((l, i) => text(g, l, W / 2, y + 40 + i * NOTICE_LINE, 17, '#fff', 'center'))
  rect(g, ok.x, ok.y, ok.w, ok.h, okPressed ? '#8a8a8a' : '#5a5a5a')
  text(g, 'OK', ok.x + ok.w / 2, ok.y + 25, 18, '#fff', 'center', true)
  g.globalAlpha = 1
}

// Arranque de VEMUos a 20 fps (BOOT_FRAMES = 1,4 s): el logotipo aparece con un fundido, se llena la barra,
// sale la versión y todo se funde a negro. Después Home aparece con otro fundido (REVEAL_FRAMES). Todo en blanco y gris.
export const BOOT_FRAMES = 28
export const REVEAL_FRAMES = 6
export function drawBoot(g: CanvasRenderingContext2D, f: number) {
  rect(g, 0, 0, W, H, '#000')
  g.font = `bold 44px ${FONT}`
  const wv = g.measureText('VEMU').width
  g.font = `44px ${FONT}`
  const x = (W - wv - g.measureText('os').width) / 2
  g.globalAlpha = Math.max(0, Math.min(1, (f - 2) / 6))
  text(g, 'VEMU', x, 146, 44, '#fff', 'left', true)
  text(g, 'os', x + wv, 146, 44, '#fff')
  g.globalAlpha = 1
  if (f >= 8) {
    rect(g, 165, 170, 150, 3, '#2a2a2a')
    rect(g, 165, 170, Math.min(150, Math.round(((f - 8) * 150) / 14)), 3, '#d0d0d0')
  }
  if (f >= 12) {
    g.globalAlpha = Math.min(1, (f - 11) / 3)
    text(g, VEMUOS_VERSION, W / 2, 196, 11, '#7a7a7a', 'center')
    g.globalAlpha = 1
  }
  veil(g, (f - 23) / 4) // fundido a negro en los últimos fotogramas
}
// Home aparece desde negro
export function drawReveal(g: CanvasRenderingContext2D, k: number) {
  veil(g, 1 - (k + 1) / REVEAL_FRAMES)
}
