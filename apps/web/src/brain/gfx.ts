// Primitivas de dibujo del Brain (vexDisplay*): rectángulos, líneas, círculos, texto y bitmaps en coordenadas
// enteras, con colores sólidos de 16 bits y sin antialiasing en las formas. Todo lo que dibuja VEMUos pasa por aquí.
export const W = 480
export const H = 272
export const MONO = '"DejaVu Sans Mono", Consolas, "Courier New", monospace'
export const FONT = '"Noto Sans", "Segoe UI", Arial, sans-serif'

export const c565 = (hex: string) => {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex // #fff → #ffffff
  const n = parseInt(h.slice(1), 16)
  const q = (v: number, bits: number) => { const m = v >> (8 - bits); return (m << (8 - bits)) | (m >> (2 * bits - 8)) }
  return `rgb(${q((n >> 16) & 255, 5)},${q((n >> 8) & 255, 6)},${q(n & 255, 5)})`
}
export const rect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  g.fillStyle = c565(color)
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
// Marco de grosor t hacia dentro (vexDisplayRectDraw con relleno de borde)
export const frame = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, color: string) => {
  rect(g, x, y, w, t, color)
  rect(g, x, y + h - t, w, t, color)
  rect(g, x, y, t, h, color)
  rect(g, x + w - t, y, t, h, color)
}
// Línea de Bresenham de 1 px (vexDisplayLineDraw): sin antialiasing
export function line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string) {
  g.fillStyle = c565(color)
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    g.fillRect(x0, y0, 1, 1)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 >= dy) { err += dy; x0 += sx }
    if (e2 <= dx) { err += dx; y0 += sy }
  }
}
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false) {
  g.font = `${bold ? 'bold ' : ''}${Math.round(size)}px ${FONT}`
  g.fillStyle = c565(color)
  g.textAlign = align
  g.textBaseline = 'alphabetic'
  g.fillText(s, Math.round(x), Math.round(y))
}
// Texto monoespaciado con paso fijo de 12,04 px por carácter (DejaVu Sans Mono 20 px, medido en las capturas): cada letra
// se coloca en su celda, así la maquetación no depende de la fuente monoespaciada que haya en el sistema.
export function mono(g: CanvasRenderingContext2D, s: string, x: number, y: number, color: string) {
  g.font = `20px ${MONO}`
  g.fillStyle = c565(color)
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  ;[...s].forEach((ch, i) => g.fillText(ch, Math.round(x + i * 12.04), y))
}
// Reduce la fuente (en pasos de 1 px) hasta que el texto quepa en `max` px
export function fit(g: CanvasRenderingContext2D, s: string, size: number, max: number) {
  for (; size > 10; size--) {
    g.font = `${size}px ${FONT}`
    if (g.measureText(s).width <= max) break
  }
  return size
}


// Círculo relleno (vexDisplayCircleFill): una fila de píxeles por línea
export function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  for (let y = -r; y <= r; y++) {
    const dx = Math.floor(Math.sqrt(r * r - y * y) + 0.5)
    rect(g, cx - dx, cy + y, 2 * dx + 1, 1, color)
  }
}
// Anillo de grosor t (vexDisplayCircleDraw engrosado)
export function ring(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, color: string) {
  const f = (rr: number, y: number) => Math.floor(Math.sqrt(rr * rr - y * y) + 0.5)
  for (let y = -r; y <= r; y++) {
    const o = f(r, y)
    if (Math.abs(y) > r - t) rect(g, cx - o, cy + y, 2 * o + 1, 1, color)
    else {
      const i = f(r - t, y)
      rect(g, cx - o, cy + y, o - i, 1, color)
      rect(g, cx + i + 1, cy + y, o - i, 1, color)
    }
  }
}
// Línea gruesa: w líneas de Bresenham desplazadas en horizontal (para trazos más bien verticales)
export function thick(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string) {
  for (let k = 0; k < w; k++) line(g, x0 + k - (w >> 1), y0, x1 + k - (w >> 1), y1, color)
}
// Rectángulo redondeado relleno, con las esquinas escalonadas como las dibujaría el Brain
export function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  for (let yy = 0; yy < h; yy++) {
    const d = yy < r ? r - yy - 0.5 : yy >= h - r ? yy - (h - r) + 0.5 : 0
    const inset = d ? Math.round(r - Math.sqrt(r * r - d * d)) : 0
    rect(g, x + inset, y + yy, w - 2 * inset, 1, color)
  }
}
// Bitmap de pocos píxeles: cada carácter de `rows` es un color de `pal` ('.' = transparente)
export function sprite(g: CanvasRenderingContext2D, x: number, y: number, rows: string[], pal: Record<string, string>, k = 1) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) rect(g, x + i * k, y + j * k, k, k, pal[ch]) }))
}

type Box = { x0: number; y0: number; x1: number; y1: number } // límites inclusivos
// Polígono relleno por filas (como lo rellenaría el Brain: sin antialiasing), recortado a `clip`
export function poly(g: CanvasRenderingContext2D, pts: [number, number][], color: string, clip: Box) {
  const ys = pts.map((p) => p[1])
  for (let y = Math.max(clip.y0, Math.ceil(Math.min(...ys))); y <= Math.min(clip.y1, Math.floor(Math.max(...ys))); y++) {
    const xs: number[] = []
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length]
      if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax))
    })
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(clip.x0, Math.round(xs[k])), b = Math.min(clip.x1 + 1, Math.round(xs[k + 1]))
      if (b > a) rect(g, a, y, b - a, 1, color)
    }
  }
}
// Recorta el segmento a la caja (Liang–Barsky); null si queda fuera
export function clipLine(x0: number, y0: number, x1: number, y1: number, b: Box): [number, number, number, number] | null {
  let t0 = 0, t1 = 1
  const dx = x1 - x0, dy = y1 - y0
  for (const [p, q] of [[-dx, x0 - b.x0], [dx, b.x1 - x0], [-dy, y0 - b.y0], [dy, b.y1 - y0]]) {
    if (p === 0) { if (q < 0) return null } else {
      const r = q / p
      if (p < 0) { if (r > t1) return null; t0 = Math.max(t0, r) } else { if (r < t0) return null; t1 = Math.min(t1, r) }
    }
  }
  return [Math.round(x0 + t0 * dx), Math.round(y0 + t0 * dy), Math.round(x0 + t1 * dx), Math.round(y0 + t1 * dy)]
}
