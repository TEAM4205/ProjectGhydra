// Pantalla OS Credits de VEMUos, dibujada solo con primitivas del Brain (rectángulos, líneas, círculos, texto y bitmaps).
// Los logotipos de texto (Instagram, GitHub, React, </>, vEx, corazón, mascota) están dibujados a mano en pocos píxeles.
import { disc, FONT, ring, rrect, rect, sprite, text, thick } from './gfx.ts'

export const CREDITS_PAGES = 3
const CONTENT_CX = 214 // centro del área útil (a la derecha quedan las flechas de página)
const GREEN = '#22c55e'
const DIM = '#8a8a8a'
const LINE = '#262626'

function width(g: CanvasRenderingContext2D, s: string, size: number, bold = false) {
  g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`
  return g.measureText(s).width
}

// ── Isotipo de VEMUos: pantalla del Brain con una V; el punto verde es un toque sobre la pantalla ──
function isotipo(g: CanvasRenderingContext2D, x: number, y: number) {
  rrect(g, x, y, 72, 72, 16, '#e8e8e8')
  rrect(g, x + 3, y + 3, 66, 66, 13, '#1b1b1b')
  thick(g, x + 20, y + 18, x + 36, y + 52, 8, '#ffffff')
  thick(g, x + 52, y + 18, x + 36, y + 52, 8, '#ffffff')
  disc(g, x + 53, y + 17, 7, GREEN)
}

// ── Logotipos en texto (16 px de alto) ──
function instagram(g: CanvasRenderingContext2D, x: number, y: number) {
  rrect(g, x, y, 16, 16, 5, '#e8e8e8')
  rrect(g, x + 2, y + 2, 12, 12, 3, '#000')
  ring(g, x + 8, y + 8, 4, 2, '#e8e8e8')
  rect(g, x + 11, y + 3, 2, 2, '#e8e8e8')
}
function github(g: CanvasRenderingContext2D, x: number, y: number) {
  disc(g, x + 8, y + 9, 7, '#e8e8e8')
  rect(g, x + 1, y, 3, 4, '#e8e8e8') // orejas
  rect(g, x + 12, y, 3, 4, '#e8e8e8')
  rect(g, x + 2, y + 1, 2, 4, '#e8e8e8')
  rect(g, x + 12, y + 1, 2, 4, '#e8e8e8')
  rect(g, x + 6, y + 12, 4, 4, '#000') // hueco entre las patas
  rect(g, x + 4, y + 13, 2, 3, '#000')
}
function react(g: CanvasRenderingContext2D, x: number, y: number) {
  const cx = x + 9, cy = y + 8
  g.fillStyle = '#61dafb'
  for (const rot of [0, Math.PI / 3, (2 * Math.PI) / 3])
    for (let t = 0; t < 6.283; t += 0.06) {
      const ex = 8.5 * Math.cos(t), ey = 3.2 * Math.sin(t)
      g.fillRect(Math.round(cx + ex * Math.cos(rot) - ey * Math.sin(rot)), Math.round(cy + ex * Math.sin(rot) + ey * Math.cos(rot)), 1, 1)
    }
  disc(g, cx, cy, 2, '#61dafb')
}
function tsx(g: CanvasRenderingContext2D, x: number, y: number) { // </>
  thick(g, x + 7, y + 2, x + 2, y + 8, 2, '#e8e8e8')
  thick(g, x + 2, y + 8, x + 7, y + 14, 2, '#e8e8e8')
  thick(g, x + 15, y + 15, x + 19, y + 1, 2, '#e8e8e8')
  thick(g, x + 22, y + 2, x + 27, y + 8, 2, '#e8e8e8')
  thick(g, x + 27, y + 8, x + 22, y + 14, 2, '#e8e8e8')
}
function vex(g: CanvasRenderingContext2D, x: number, y: number) { // vEx con la E roja
  let cx = x
  for (const [ch, col] of [['v', '#cfcfcf'], ['E', '#e03a3e'], ['x', '#cfcfcf']] as const) {
    text(g, ch, cx, y + 14, 17, col, 'left', true)
    cx += Math.round(width(g, ch, 17, true)) - 1
  }
}
function heart(g: CanvasRenderingContext2D, x: number, y: number) {
  sprite(g, x, y, ['.XXX.XXX.', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'], { X: '#ff3b5c' }, 2)
}
// Mascota de Claude Code, escondida en la última página
function mascot(g: CanvasRenderingContext2D, x: number, y: number) {
  sprite(g, x, y, [
    '..ooooooooo..', '..ookoookoo..', '..ookoookoo..', 'ooooooooooooo', 'ooooooooooooo',
    '..ooooooooo..', '..ooooooooo..', '..o.o...o.o..', '..o.o...o.o..',
  ], { o: '#d97757', k: '#000' })
}

function dots(g: CanvasRenderingContext2D, page: number) {
  for (let i = 0; i < CREDITS_PAGES; i++) disc(g, CONTENT_CX + (i - 1) * 14, 262, 2, i === page - 1 ? '#fff' : '#444')
}

export type CreditsAssets = { team: HTMLImageElement; version: string }

// Zona útil: x 0..428 e y 32..272 (la barra de estado la dibuja VEMUos aparte)
export function drawCredits(g: CanvasRenderingContext2D, page: number, a: CreditsAssets) {
  if (page === 1) {
    isotipo(g, 44, 104)
    text(g, 'VEMU', 150, 154, 44, '#fff', 'left', true)
    text(g, 'os', 150 + Math.round(width(g, 'VEMU', 44, true)), 154, 44, GREEN)
    text(g, 'by', 150, 188, 13, DIM)
    g.drawImage(a.team, 170, 173)
    text(g, 'Polirobots DevTeam', 222, 188, 16, '#d8d8d8')
    text(g, 'Version ' + a.version, 150, 212, 12, '#6a6a6a')
  } else if (page === 2) {
    rect(g, 222, 54, 1, 182, LINE)
    rect(g, 22, 105, 384, 1, LINE)
    rect(g, 22, 165, 384, 1, LINE)
    const cell = (cx: number, top: number, label: string) => text(g, label, cx, top + 12, 11, DIM)
    const [c1, c2, r1, r2, r3] = [22, 240, 52, 112, 172]
    cell(c1, r1, 'Developed by'); instagram(g, c1, r1 + 27); text(g, 'devmaxd_', c1 + 26, r1 + 40, 17, '#fff')
    heart(g, c1 + 26 + Math.round(width(g, 'devmaxd_', 17)) + 6, r1 + 28)
    cell(c2, r1, 'Based on'); vex(g, c2, r1 + 26); text(g, 'VEXos 1.1.5', c2 + 32, r1 + 40, 17, '#fff')
    cell(c1, r2, 'Built on'); react(g, c1, r2 + 27); text(g, 'React', c1 + 26, r2 + 40, 17, '#fff')
    cell(c2, r2, 'Built for'); tsx(g, c2, r2 + 27); text(g, 'Nitrogen', c2 + 36, r2 + 40, 17, '#fff')
    cell(c1, r3, 'GUI rendered using'); text(g, 'Molotov', c1, r3 + 40, 17, '#fff')
    cell(c2, r3, 'Team'); g.drawImage(a.team, c2, r3 + 24); text(g, 'Polirobots DevTeam', c2 + 52, r3 + 40, 13, '#d8d8d8')
    text(g, 'All external projects belong to their respective creators.', CONTENT_CX, 248, 10, '#6a6a6a', 'center')
  } else {
    text(g, 'LEGAL', 22, 58, 11, DIM)
    rect(g, 22, 64, 24, 2, GREEN)
    ;['Nothing was hacked. VEMUos is a non-profit, academic imitation', 'of VEXos made by reverse engineering, and it runs exclusively',
      'under emulation. VEX and VEXos belong to their respective', 'owners.'].forEach((l, i) => text(g, l, 22, 88 + i * 18, 13, '#cfcfcf'))
    text(g, 'LINKS', 22, 176, 11, DIM)
    rect(g, 22, 182, 24, 2, GREEN)
    github(g, 22, 194); text(g, 'TEAM4205/ProjectGhydra', 50, 208, 16, '#fff')
    instagram(g, 22, 220); text(g, 'vex_politecnico', 50, 234, 16, '#fff')
    mascot(g, 404, 246)
  }
  dots(g, page)
}


