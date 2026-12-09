import { useEffect, useRef } from 'react'
import { compMode, TEAM_RE, useBrain } from '../store/brain.ts'
import { logEvent, startEventLog, useEventLog } from '../store/eventlog.ts'
import { log } from '../store/console.ts'
import { deviceDef } from '../devices/registry.ts'
import { linkState, useDevices } from '../store/devices.ts'
import { SLOTS, useProgram } from '../store/programs.ts'
import { useSettings } from '../store/settings.ts'
import { useTriports } from '../store/triports.ts'
import backUrl from './assets/back.png'
import { Ports } from './Ports.tsx'
import { CREDITS_PAGES } from './credits.ts'
import { arrowVisible, BOOT_FRAMES, draw, drawBoot, drawNotice, drawReveal, drawToast, FPS, H, hit, NOTICE_FRAMES, noticeLines, okHit, pageCount, ready, REVEAL_FRAMES, toastLines, TOAST_FRAMES, W, type Info, type Link, type ScreenId } from './vexos.ts'

const VEXNET = { disabled: 'Disabled', driver: 'Driver', autonomous: 'Autonomous' }

type Notice = { lines: string[]; f0: number; f1?: number } // fotogramas de apertura y de inicio del cierre

export function Brain() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const b = useBrain()
  const mode = compMode(b)
  const teamOk = TEAM_RE.test(b.team)
  const events = useEventLog((s) => s.events)
  const programs = useProgram((s) => s.slots)
  const triports = useTriports((s) => s.ports)
  const smart = useDevices((s) => s.smart)
  const { radioOn, main, partner } = linkState(smart, b) // la radio VEXnet exige una radio en algún puerto; los mandos, uno por cable o la radio
  const st = useSettings()
  const page = useRef(1) // página del Event Log (al abrirlo, la última) o de OS Credits
  useEffect(startEventLog, [])

  // Lo que dibuja el bucle se lee de refs para no reiniciarlo en cada render
  const live = useRef<{ link: Link; info: Info }>(null!)
  live.current = {
    link: { main, partner, radio: radioOn },
    // shortcut: Memory Usage fijo en 0 hasta que el Engine ejecute un programa (memoria Wasm del usuario)
    info: { team: teamOk ? b.team : '', robot: b.robot, vexnet: mode ? VEXNET[mode] : 'None', memMB: 0, sd: b.sd, events, page: page.current,
      slots: programs.map((p, i) => p && { icon: p.icon, name: p.name || `Program ${i + 1}`, desc: p.desc, type: p.type }), open: 0, triports, smart,
      settings: { brightness: st.brightness, rotation: st.rotation, ctrlSerial: st.ctrlSerial, vemuSerial: st.vemuSerial }, confirm: [] },
  }
  const toast = useRef<{ lines: string[]; f0: number } | null>(null)
  const confirm = useRef<{ kind: 'reset' | 'delete'; lines: string[] } | null>(null) // pregunta de la pantalla Confirm
  const open = useRef(0) // slot del programa cuyo menú está abierto
  const stack = useRef<ScreenId[]>(['home']) // pila de pantallas: el botón físico sale de una en una hasta Home
  const pressed = useRef<string | undefined>(undefined)
  const notice = useRef<Notice | null>(null)
  const held = useRef<{ t0: number; prev: number } | null>(null) // botón de un dispositivo mantenido pulsado
  // Botones con pulsación mantenida (p. ej. las flechas del motor): solo lee refs, así sirve desde el bucle
  const holdStep = () => {
    const h = held.current, id = pressed.current
    if (!h || !id || notice.current || stack.current.at(-1) !== 'device') return
    const n = open.current, d = useDevices.getState().smart[n - 1], ms = performance.now() - h.t0
    const patch = d && deviceDef(d.type)?.hold?.(id, d.data, ms, h.prev)
    h.prev = ms
    if (patch) useDevices.getState().setData(n, patch)
  }
  const booted = useRef<number | null>(null) // fotograma en que terminó el arranque
  const frameNow = useRef(0) // fotograma actual (reloj de 60 Hz)
  const searchFrame = useRef(0)
  const searching = radioOn && !main // la radio busca control: barras animadas
  useEffect(() => { if (searching) searchFrame.current = frameNow.current }, [searching])

  // Bucle del Brain: FPS fotogramas/s, dibujo en un buffer trasero y volcado de una vez (doble buffer).
  // Arranque (BOOT_FRAMES, esperando también a que carguen las imágenes), aviso animado y barras de búsqueda.
  useEffect(() => {
    const back = document.createElement('canvas')
    back.width = W
    back.height = H
    const bg = back.getContext('2d')!
    let raf = 0, last = -1, f0 = -1, loaded = false
    ready.then(() => { loaded = true })
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const fr = Math.floor((now * FPS) / 1000)
      if (fr === last) return
      last = fr
      frameNow.current = fr
      if (f0 < 0) f0 = fr
      const g = canvas.current?.getContext('2d')
      if (!g) return
      if (booted.current === null) {
        const bf = fr - f0
        if (bf >= BOOT_FRAMES && loaded) booted.current = fr
        else {
          drawBoot(bg, Math.min(bf, BOOT_FRAMES - 1)) // si las imágenes tardan, la barra espera llena
          g.drawImage(back, 0, 0)
          return
        }
      }
      const { link, info } = live.current
      const n = notice.current
      let nf = 0
      if (n) {
        nf = n.f1 === undefined ? Math.min(NOTICE_FRAMES, fr - n.f0) : Math.max(0, NOTICE_FRAMES - (fr - n.f1))
        if (n.f1 !== undefined && nf === 0) notice.current = null
      }
      const step = link.radio && !link.main ? Math.floor((fr - searchFrame.current) / (FPS / 2)) : 0 // 0,5 s por paso
      holdStep()
      draw(bg, stack.current.at(-1)!, notice.current ? undefined : pressed.current, link, step, { ...info, page: page.current, open: open.current, confirm: confirm.current?.lines ?? [] })
      if (notice.current) drawNotice(bg, notice.current.lines, pressed.current === 'ok', nf)
      const tk = toast.current ? fr - toast.current.f0 : 0
      if (toast.current && tk >= TOAST_FRAMES) toast.current = null
      if (toast.current) drawToast(bg, toast.current.lines, tk)
      const rk = fr - booted.current
      if (rk < REVEAL_FRAMES) drawReveal(bg, rk)
      g.drawImage(back, 0, 0)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const clamp = (v: number, max: number) => Math.min(max - 1, Math.max(0, Math.floor(v)))
    const x = clamp(((e.clientX - r.left) / r.width) * W, W), y = clamp(((e.clientY - r.top) / r.height) * H, H)
    // la pantalla rotada o en espejo se toca donde se ve: se deshace la transformación (bit 0 espejo, bit 1 giro de 180°)
    const rot = useSettings.getState().rotation
    const fy = rot & 2 ? H - 1 - y : y, fx = (rot & 2 ? W - 1 - x : x)
    return { x: rot & 1 ? W - 1 - fx : fx, y: fy }
  }
  const openNotice = (text: string) => { notice.current = { lines: noticeLines(text), f0: frameNow.current } }
  const openToast = (text: string) => { toast.current = { lines: toastLines(text), f0: frameNow.current } }
  const closeNotice = () => { if (notice.current && notice.current.f1 === undefined) notice.current.f1 = frameNow.current }
  const busy = () => booted.current === null || notice.current?.f1 !== undefined

  const lastPage = () => (stack.current.at(-1) === 'credits' ? CREDITS_PAGES : pageCount(events.length))

  // Botón bajo el dedo: los de la pantalla de un dispositivo salen de su definición; el resto, de TILES
  const hitAt = (x: number, y: number) => {
    const s = stack.current.at(-1)!
    if (s !== 'device') return hit(s, x, y)
    const d = smart[open.current - 1], t = d && deviceDef(d.type)?.tiles?.find((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h)
    return t && { ...t, label: '', enabled: true }
  }

  // Como en el Brain: al pulsar se resalta el icono; se activa al soltar sobre el mismo icono
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (busy()) return
    const { x, y } = point(e)
    log('system', `Toque en (${x},${y})`)
    e.currentTarget.setPointerCapture(e.pointerId)
    const t = notice.current ? undefined : hitAt(x, y)
    pressed.current = notice.current ? (okHit(x, y, notice.current.lines.length) ? 'ok' : undefined) : t && arrowVisible(t.id, page.current, lastPage()) ? t.id : undefined
    held.current = pressed.current ? { t0: performance.now(), prev: -1 } : null
    holdStep()
  }

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = point(e)
    const was = pressed.current
    pressed.current = undefined
    held.current = null
    if (busy() || !was) return
    if (notice.current) {
      if (was === 'ok' && okHit(x, y, notice.current.lines.length)) closeNotice()
      return
    }
    const h = hitAt(x, y)
    if (!h || h.id !== was) return
    if (stack.current.at(-1) === 'device') {
      // botón de la pantalla de un dispositivo: lo resuelve su definición
      const d = smart[open.current - 1], patch = d && deviceDef(d.type)?.press?.(h.id, d.data)
      if (patch) useDevices.getState().setData(open.current, patch)
      return
    }
    if (h.id === 'drive') openNotice('Drive mode is not supported by VEMUos.')
    else if (h.id === 'vex') openNotice('VEX programs are not supported by VEMUos.')
    else if (h.id.startsWith('port')) {
      // Tocar un puerto lo selecciona también en el panel Dispositivo; con dispositivo conectado abre su pantalla
      const n = +h.id.slice(4)
      useDevices.getState().select({ kind: 'smart', n })
      const d = smart[n - 1], toast = d && deviceDef(d.type)?.toast
      if (toast) openToast(toast)
      else if (d) { open.current = n; stack.current.push('device') }
    }
    else if (h.id.startsWith('tp')) useTriports.getState().cycle(+h.id.slice(2))
    else if (h.id === 'battery' || (h.id === 'controller1' && main) || (h.id === 'controller2' && partner)) openToast('This screen will arrive in a future update due to a lack of reference resources.')
    else if (h.id === 'settings') stack.current.push('settings')
    else if (stack.current.at(-1) === 'settings' || stack.current.at(-1) === 'confirm') settingsPress(h.id)
    else if (h.id === 'match') openNotice('Match mode has not been implemented in VEXos to date (v1.1.5) and is reserved for future updates (it has been that way since 2019).')
    else if (h.id === 'wiring') openNotice('The Wiring Table was discontinued along with VEX Coding Studio in August 2019.')
    else if (h.id === 'controls') openNotice('The Controls Selector is only available in Drive mode (which VEMUos does not support).')
    else if (h.id === 'pgup') page.current = Math.max(1, page.current - 1)
    else if (h.id === 'pgdown') page.current = Math.min(lastPage(), page.current + 1)
    else if (h.id === 'oscredits') { page.current = 1; stack.current.push('credits') }
    else if (h.id === 'eventlog') { page.current = pageCount(events.length); stack.current.push('eventlog') }
    else if (h.id === 'devices' || h.id === 'brain' || h.id === 'programs' || h.id === 'triports') stack.current.push(h.id)
    else if (h.id.startsWith('slot')) { const n = +h.id.slice(4); if (programs[n - 1]) { open.current = n; stack.current.push('program') } }
    else if (h.enabled) log('system', `VEXos: ${h.label} (pantalla pendiente)`)
  }

  // Settings y Confirm. Idioma, tema y radio aún no tienen más opciones: solo avisan.
  const settingsPress = (id: string) => {
    const ss = useSettings.getState()
    if (id === 'language') openToast('More languages will be added later.')
    else if (id === 'theme') openToast('The light theme will be added later.')
    else if (id === 'radio') openToast('Bluetooth and VEXlink support will be added later.')
    else if (id === 'brightness') ss.nextBrightness()
    else if (id === 'rotation') ss.nextRotation()
    else if (id === 'reset') { confirm.current = { kind: 'reset', lines: ['Reset all Robot Brain settings', 'to factory defaults?'] }; stack.current.push('confirm') }
    else if (id === 'delete') { confirm.current = { kind: 'delete', lines: ['Delete all programs from', 'the Robot Brain?'] }; stack.current.push('confirm') }
    else if (id === 'ctrlserial' || id === 'vemuserial') {
      const k = id === 'ctrlserial' ? 'ctrlSerial' : 'vemuSerial'
      ss.toggle(k)
      logEvent('info', `${id === 'ctrlserial' ? 'V5 Controller serial' : 'VEMU serial'} ${useSettings.getState()[k] ? 'enabled' : 'disabled'}`)
    }
    else if (id === 'aboutos' || id === 'aboutproject') { open.current = id === 'aboutos' ? 1 : 2; stack.current.push('about') }
    else if (id === 'cancel') stack.current.pop()
    else if (id === 'ok') {
      if (confirm.current?.kind === 'reset') {
        ss.reset(); useBrain.getState().setTeam(''); useBrain.getState().setRobot('VEX_V5'); useEventLog.setState({ events: [] })
      } else useProgram.setState({ slots: Array.from({ length: SLOTS }, () => null) })
      stack.current.pop()
    }
  }

  const back = () => {
    if (busy()) return
    if (notice.current) closeNotice() // el botón físico cierra primero el aviso
    else if (stack.current.length > 1) stack.current.pop()
  }

  return (
    <section className="pane brain">
      <div className="brain-body">
        <div className="brain-front">
          <canvas ref={canvas} width={W} height={H} className="brain-screen" style={{ filter: `brightness(${st.brightness / 100})`, transform: `${st.rotation & 2 ? 'rotate(180deg) ' : ''}${st.rotation & 1 ? 'scaleX(-1)' : ''}` || undefined }} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
          <button className="brain-back" onClick={back} title="Atrás (botón del Brain)" aria-label="Atrás">
            <img src={backUrl} alt="" draggable={false} />
          </button>
        </div>

        <Ports />
      </div>
    </section>
  )
}
