import { useEffect, useRef, useState } from 'react'
import { SPOTIFY_CLIENT_ID } from '../config.ts'

const KEY = 'vemu-spotify'
const REDIRECT = location.origin + '/'
const SCOPE = 'user-read-currently-playing user-read-playback-state'

type Tokens = { access: string; refresh: string; exp: number }
type Track = { id: string; name: string; artist: string; album: string; dur: number; img?: string }
type Now = { track: Track; progress: number; playing: boolean; at: number }
type Lyric = { t: number; text: string }

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const loadTokens = (): Tokens | null => JSON.parse(localStorage.getItem(KEY) ?? 'null')

async function tokenRequest(body: Record<string, string>) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: SPOTIFY_CLIENT_ID, ...body }),
  })
  if (!r.ok) throw new Error('token ' + r.status)
  const j = await r.json()
  const t: Tokens = { access: j.access_token, refresh: j.refresh_token ?? loadTokens()?.refresh ?? '', exp: Date.now() + j.expires_in * 1000 - 30000 }
  localStorage.setItem(KEY, JSON.stringify(t))
  return t
}

async function login() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48)).buffer)
  sessionStorage.setItem('vemu-pkce', verifier)
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID, response_type: 'code', redirect_uri: REDIRECT,
    scope: SCOPE, code_challenge_method: 'S256', code_challenge: challenge,
  })
}

async function accessToken(): Promise<string | null> {
  const code = new URLSearchParams(location.search).get('code')
  if (code) {
    history.replaceState(null, '', location.pathname)
    return (await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: sessionStorage.getItem('vemu-pkce') ?? '' })).access
  }
  const t = loadTokens()
  if (!t) return null
  if (Date.now() < t.exp) return t.access
  return (await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh })).access
}

function parseLrc(s: string): Lyric[] {
  return s.split('\n').flatMap((l) => {
    const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(l.trim())
    return m ? [{ t: (+m[1] * 60 + +m[2]) * 1000, text: m[3].trim() }] : []
  })
}

async function fetchLyrics(t: Track): Promise<Lyric[]> {
  const q = new URLSearchParams({ artist_name: t.artist, track_name: t.name, album_name: t.album, duration: String(Math.round(t.dur / 1000)) })
  const r = await fetch('https://lrclib.net/api/get?' + q)
  if (!r.ok) return []
  return parseLrc((await r.json()).syncedLyrics ?? '')
}

const FALLBACK = 'hsl(141 73% 52%)'
const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }

function toHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = Math.round(h * 60 + 360) % 360
  return d < 0.08 ? `hsl(${h} 0% 82%)` : `hsl(${h} 78% 62%)` // portada gris → acento blanco
}

// Color de acento de la portada: media ponderada hacia los píxeles vivos
function accentOf(url: string): Promise<string> {
  return new Promise((res) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onerror = () => res(FALLBACK)
    im.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 24
        const g = c.getContext('2d')!
        g.drawImage(im, 0, 0, 24, 24)
        const d = g.getImageData(0, 0, 24, 24).data
        let r = 0, gr = 0, b = 0, ws = 0
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2])
          const w = ((mx - mn) * mx) ** 2 + 1
          r += d[i] * w; gr += d[i + 1] * w; b += d[i + 2] * w; ws += w
        }
        res(toHsl(r / ws, gr / ws, b / ws))
      } catch { res(FALLBACK) }
    }
    im.src = url
  })
}

export function SpotifyWidget() {
  const [status, setStatus] = useState<'init' | 'out' | 'ok' | 'err'>('init')
  const [detail, setDetail] = useState('')
  const [now, setNow] = useState<Now | null>(null)
  const [lyrics, setLyrics] = useState<Lyric[]>([])
  const [pos, setPos] = useState({ x: 16, y: 56 })
  const [tick, setTick] = useState(0)
  const [audio, setAudio] = useState<'off' | 'on' | 'err'>('off')
  const [accent, setAccent] = useState(FALLBACK)
  const [input, setInput] = useState('')
  const [lrcInput, setLrcInput] = useState('')
  const [showUrl, setShowUrl] = useState(false)
  const manual = useRef(false)
  const pinned = useRef<string | null>(null) // canción cuya letra eligió el usuario a mano
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const analyser = useRef<AnalyserNode | null>(null)
  const accentRef = useRef(FALLBACK)
  const playingRef = useRef(false)
  useEffect(() => { accentRef.current = accent }, [accent])
  useEffect(() => { playingRef.current = !!now?.playing }, [now])

  // Polling de Spotify cada 3 s
  useEffect(() => {
    if (!SPOTIFY_CLIENT_ID) { setStatus('err'); return }
    let alive = true
    let timer = 0
    const poll = async () => {
      if (manual.current) { timer = window.setTimeout(poll, 3000); return }
      try {
        const tok = await accessToken()
        if (!alive) return
        if (!tok) { setStatus('out'); return }
        const r = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: 'Bearer ' + tok } })
        if (r.status === 204) setNow(null)
        else if (!r.ok) { setDetail(r.status + ' ' + (await r.text()).slice(0, 160)); setStatus('err'); if (alive) timer = window.setTimeout(poll, 3000); return }
        else {
          const j = await r.json()
          const i = j.item
          const imgs = i?.album?.images ?? []
          if (i) setNow({
            track: { id: i.id, name: i.name, artist: i.artists.map((a: { name: string }) => a.name).join(', '), album: i.album?.name ?? '', dur: i.duration_ms, img: (imgs[1] ?? imgs[0])?.url },
            progress: j.progress_ms, playing: j.is_playing, at: Date.now(),
          })
        }
        setStatus('ok')
      } catch { setStatus('err') }
      if (alive) timer = window.setTimeout(poll, 3000)
    }
    poll()
    return () => { alive = false; clearTimeout(timer) }
  }, [])

  // Letra al cambiar de canción
  const id = now?.track.id
  useEffect(() => {
    if (id && pinned.current === id) return
    setLyrics([])
    if (now) fetchLyrics(now.track).then(setLyrics).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const img = now?.track.img
  useEffect(() => { if (img) accentOf(img).then(setAccent); else setAccent(FALLBACK) }, [img])

  // Reloj para la línea actual
  useEffect(() => {
    const i = window.setInterval(() => setTick((n) => n + 1), 250)
    return () => clearInterval(i)
  }, [])

  // Espectro radial alrededor del disco: simétrico (graves arriba), picos como puntos; sin audio, una onda que gira
  useEffect(() => {
    const N = 36, lv = new Float32Array(N), pk = new Float32Array(N)
    let buf = new Uint8Array(0), raf = 0
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw)
      const c = canvas.current
      if (!c) return
      const dpr = devicePixelRatio || 1
      const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr)
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
      const a = analyser.current
      if (a) {
        if (buf.length !== a.frequencyBinCount) buf = new Uint8Array(a.frequencyBinCount)
        a.getByteFrequencyData(buf)
      }
      const top = buf.length * 0.7, acc = accentRef.current, live = playingRef.current
      const g = c.getContext('2d')!
      g.clearRect(0, 0, W, H)
      const S = Math.min(W, H), cx = W / 2, cy = H / 2, r0 = S * 0.36, len = S * 0.125
      const lw = (Math.PI * r0 / N) * 0.45
      let bass = 0
      for (let i = 0; i < N; i++) {
        let v: number
        if (a) {
          const lo = Math.floor(2 * (top / 2) ** (i / N)), hi = Math.max(lo + 1, Math.floor(2 * (top / 2) ** ((i + 1) / N)))
          let s = 0
          for (let k = lo; k < hi; k++) s += buf[k]
          v = (s / (hi - lo) / 255) ** 1.35
        } else {
          v = 0.05 + 0.06 * (Math.sin(t * (live ? 0.004 : 0.0012) - i * 0.5) + 1) * (live ? 1.3 : 0.5)
        }
        lv[i] += (v - lv[i]) * (v > lv[i] ? 0.55 : 0.12)
        pk[i] = Math.max(pk[i] - 0.006, lv[i])
        if (i < 4) bass += lv[i] / 4
      }
      const grad = g.createRadialGradient(cx, cy, r0, cx, cy, r0 + len)
      grad.addColorStop(0, acc)
      grad.addColorStop(1, '#fff')
      g.lineCap = 'round'
      g.lineWidth = lw
      g.strokeStyle = grad
      g.shadowBlur = 14 * dpr
      g.shadowColor = acc
      g.beginPath()
      for (let i = 0; i < N; i++) for (const side of [1, -1]) {
        const ang = -Math.PI / 2 + side * ((i + 0.5) / N) * Math.PI, x = Math.cos(ang), y = Math.sin(ang)
        g.moveTo(cx + x * r0, cy + y * r0)
        g.lineTo(cx + x * (r0 + Math.max(0.5, lv[i] * len)), cy + y * (r0 + Math.max(0.5, lv[i] * len)))
      }
      g.stroke()
      g.shadowBlur = 0
      g.globalAlpha = 0.85
      g.fillStyle = '#fff'
      g.beginPath()
      for (let i = 0; i < N; i++) for (const side of [1, -1]) {
        const ang = -Math.PI / 2 + side * ((i + 0.5) / N) * Math.PI, r = r0 + pk[i] * len + lw * 1.3
        g.moveTo(cx + Math.cos(ang) * r + lw * 0.3, cy + Math.sin(ang) * r)
        g.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, lw * 0.3, 0, Math.PI * 2)
      }
      g.fill()
      g.globalAlpha = 1
      root.current?.style.setProperty('--beat', bass.toFixed(3))
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  async function captureAudio() {
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      s.getVideoTracks().forEach((t) => t.stop())
      if (!s.getAudioTracks().length) throw new Error('sin audio')
      const ctx = new AudioContext()
      const a = ctx.createAnalyser()
      a.fftSize = 2048
      a.smoothingTimeConstant = 0.75
      ctx.createMediaStreamSource(s).connect(a)
      analyser.current = a
      setAudio('on')
    } catch { setAudio('err') }
  }

  // Modo manual: canción por URL/ID de Spotify y/o letra por ID de LRCLIB (cualquiera puede ir vacío)
  async function loadManual() {
    setDetail('')
    const sp = /track\/([A-Za-z0-9]+)/.exec(input) ?? /^([A-Za-z0-9]{22})$/.exec(input.trim())
    const lr = /^(\d+)$/.exec(lrcInput.trim()) ?? /lrclib\.net\/\S*?(\d+)\/?$/.exec(lrcInput.trim())
    if (input.trim() && !sp) { setDetail('URL o ID de Spotify no válido'); return }
    if (lrcInput.trim() && !lr) { setDetail('ID de LRCLIB no válido'); return }
    if (!sp && !lr) { setDetail('Pon una URL de Spotify, un ID de LRCLIB o ambos'); return }
    type Rec = { trackName: string; artistName: string; albumName: string; duration: number; syncedLyrics?: string }
    try {
      let rec: Rec | undefined
      if (lr) {
        const r = await fetch('https://lrclib.net/api/get/' + lr[1])
        if (!r.ok) { setDetail('No encontré ese ID en LRCLIB'); return }
        rec = await r.json()
        if (!parseLrc(rec!.syncedLyrics ?? '').length) { setDetail('Ese ID de LRCLIB no tiene letra sincronizada'); return }
      }
      let track: Track
      if (sp) {
        const o = await (await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/track/' + sp[1]))).json()
        let h = rec
        if (!h) {
          const hits: Rec[] = await (await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(o.title))).json()
          h = hits.find((x) => x.syncedLyrics) ?? hits[0]
        }
        track = { id: sp[1], name: o.title, artist: h?.artistName ?? '', album: h?.albumName ?? '', dur: (h?.duration ?? 180) * 1000, img: o.thumbnail_url }
      } else if (now) track = now.track // solo letra: conserva la canción actual
      else track = { id: 'lrclib-' + lr![1], name: rec!.trackName, artist: rec!.artistName, album: rec!.albumName, dur: rec!.duration * 1000 }
      if (rec) { pinned.current = track.id; setLyrics(parseLrc(rec.syncedLyrics!)) }
      if (track !== now?.track) {
        manual.current = true
        setNow({ track, progress: 0, playing: false, at: Date.now() })
        setStatus('ok')
      }
      setShowUrl(false)
    } catch { setDetail('No pude cargar eso') }
  }

  function toggleClock() {
    if (!now) return
    const e = now.progress + (now.playing ? Date.now() - now.at : 0)
    setNow({ ...now, progress: e, playing: !now.playing, at: Date.now() })
  }

  function drag(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('button')) return
    const sx = e.clientX - pos.x, sy = e.clientY - pos.y
    const move = (m: PointerEvent) => setPos({ x: Math.max(0, m.clientX - sx), y: Math.max(0, m.clientY - sy) })
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
  }

  void tick
  const elapsed = now ? Math.min(now.track.dur, now.progress + (now.playing ? Date.now() - now.at : 0)) : 0
  const pct = now ? elapsed / now.track.dur : 0
  const cur = lyrics.findLastIndex((l) => l.t <= elapsed)
  const line = cur >= 0 ? lyrics[cur].text : lyrics[0]?.text ?? ''
  const next = lyrics[cur + 1]?.text ?? ''
  const urlOpen = showUrl || (status !== 'ok' && !now)
  const RING = 86, C = 2 * Math.PI * RING, knob = -Math.PI / 2 + pct * 2 * Math.PI

  return (
    <div ref={root} className={'sw' + (now?.playing ? ' playing' : '')} style={{ left: pos.x, top: pos.y, '--accent': accent } as React.CSSProperties}>
      <div className="sw-bg" style={img ? { backgroundImage: `url(${img})` } : undefined} />
      <div className="sw-head" onPointerDown={drag}>
        <span className="sw-eq"><i /><i /><i /></span>
        <span className="sw-label">{now?.playing ? 'Sonando ahora' : now ? 'En pausa' : 'Spotify'}</span>
        {audio !== 'on' && (
          <button className="sw-icon" onClick={captureAudio} title="Espectro real: elige pantalla completa y marca «compartir audio del sistema»" aria-label="Capturar audio del PC">
            <span className={'codicon codicon-' + (audio === 'err' ? 'mute' : 'unmute')} />
          </button>
        )}
        {manual.current && now && (
          <button className="sw-icon" onClick={() => setNow({ ...now, progress: 0, at: Date.now() })} title="Reiniciar" aria-label="Reiniciar">
            <span className="codicon codicon-debug-restart" />
          </button>
        )}
        <button className={'sw-icon' + (urlOpen ? ' on' : '')} onClick={() => setShowUrl(!urlOpen)} title={urlOpen ? 'Ocultar URL' : 'Cargar por URL'} aria-label={urlOpen ? 'Ocultar URL' : 'Cargar por URL'} aria-pressed={urlOpen}>
          <span className="codicon codicon-link" />
        </button>
      </div>

      <div className={'sw-drawer' + (urlOpen ? ' open' : '')}>
        <div>
          {status === 'out' && <button className="sw-cta" onClick={login}><span className="codicon codicon-plug" /> Conectar con Spotify</button>}
          {status === 'err' && <div className="sw-msg">{SPOTIFY_CLIENT_ID ? 'Spotify: ' + (detail || 'sin conexión') : 'Falta SPOTIFY_CLIENT_ID en src/config.ts'}</div>}
          {detail && status !== 'err' && <div className="sw-msg">{detail}</div>}
          <div className="sw-search">
            <span className="codicon codicon-music" />
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadManual()} placeholder="URL o ID de Spotify" aria-label="URL o ID de Spotify" tabIndex={urlOpen ? 0 : -1} />
          </div>
          <div className="sw-search">
            <span className="codicon codicon-quote" />
            <input value={lrcInput} onChange={(e) => setLrcInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadManual()} placeholder="ID de LRCLIB (opcional)" aria-label="ID de LRCLIB" tabIndex={urlOpen ? 0 : -1} />
            <button className="sw-icon" onClick={loadManual} title="Cargar" aria-label="Cargar" tabIndex={urlOpen ? 0 : -1}><span className="codicon codicon-arrow-right" /></button>
          </div>
        </div>
      </div>

      <div className="sw-stage">
        <canvas ref={canvas} />
        <svg viewBox="0 0 268 268" aria-hidden="true">
          <circle className="sw-ring-track" cx="134" cy="134" r={RING} />
          <circle className="sw-ring" cx="134" cy="134" r={RING} strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 134 134)" />
          {now && <circle className="sw-knob" cx={134 + RING * Math.cos(knob)} cy={134 + RING * Math.sin(knob)} r="4" />}
        </svg>
        <div className="sw-disc">
          {img ? <img src={img} alt="" /> : <div className="sw-disc-empty"><span className="codicon codicon-music" /></div>}
          {manual.current && now && (
            <button className={'sw-disc-btn' + (now.playing ? '' : ' show')} onClick={toggleClock} title={now.playing ? 'Pausa' : 'Reproducir'} aria-label={now.playing ? 'Pausa' : 'Reproducir'}>
              <span className={'codicon codicon-' + (now.playing ? 'debug-pause' : 'play')} />
            </button>
          )}
        </div>
      </div>

      <div className="sw-info">
        <div className="sw-title" title={now?.track.name}>{now?.track.name ?? (status === 'ok' ? 'Nada sonando' : 'Sin canción')}</div>
        <div className="sw-artist">{now?.track.artist}</div>
        {now && <div className="sw-time">{fmt(elapsed)} <span>/</span> {fmt(now.track.dur)}</div>}
      </div>

      {now && (
        <div className="sw-lyric">
          {lyrics.length ? (
            <>
              <div key={cur} className="sw-cur">{line || '♪'}</div>
              <div key={'n' + cur} className="sw-nxt">{next}</div>
            </>
          ) : <div className="sw-cur sw-dim">Sin letra sincronizada</div>}
        </div>
      )}
    </div>
  )
}
