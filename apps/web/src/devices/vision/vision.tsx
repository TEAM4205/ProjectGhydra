import type { DeviceData, DeviceDef } from '../registry.ts'
import { frame, rect, text } from '../../brain/gfx.ts'
import icon from './icon.png'
import { Editor } from './Editor.tsx'
import { defaults, detName, filterLabel, nextFilter, shown, sigName, tick, view, type Vis } from './model.ts'

const CYAN = '#43bde0', LABEL = '#f4f4f4'
const OX = 152, OY = 34 // el origen del plano: 1 px del Brain = 1 px de la cámara

function draw(g: CanvasRenderingContext2D, { data, pressed }: { data: DeviceData; pressed?: string }) {
  const d = data as unknown as Vis, list = shown(d)
  rect(g, 0, 91, 119, 1, '#999999'); rect(g, 0, 151, 119, 1, '#999999'); rect(g, 0, 211, 119, 1, '#999999'); rect(g, 119, 32, 1, 240, '#999999')
  text(g, 'Object Color', 4, 46, 13, LABEL); text(g, 'Object ID', 4, 106, 13, '#9a9a9a'); text(g, 'Objects', 4, 166, 13, LABEL)
  text(g, filterLabel(d.filt), 59, 77, 20, CYAN, 'center')
  text(g, list.length ? `ID ${list[0].sig}` : 'ID -', 59, 137, 20, '#fff', 'center')
  text(g, String(list.length), 59, 199, 28, '#fff', 'center')
  text(g, d.disp === 'objects' ? 'Image' : 'Objects', 59, 249, 20, CYAN, 'center')

  if (d.disp === 'image') {
    g.drawImage(view(d).img, OX, 40)
    frame(g, OX - 1, 39, 318, 214, 1, '#666767')
  } else {
    const BOX = { x: OX, y: OY, w: 326, h: 238 }
    g.save(); g.beginPath(); g.rect(BOX.x, BOX.y, BOX.w, BOX.h); g.clip()
    for (let v = 80; v <= 320; v += 80) rect(g, OX + v, OY, 1, 238, '#4a4a4a')
    for (let h = 60; h <= 240; h += 60) rect(g, OX, OY + h, 326, 1, h === 120 ? '#d0d0d0' : '#777777')
    for (const t of list) {
      const x = OX + t.left, y = OY + t.top
      rect(g, x, y, t.width, t.height, '#a3a3ea')
      rect(g, x, y - 10, Math.max(t.width, 62), 10, '#d8d8f6')
      const sg = d.sigs.find((x) => x.id === t.sig)
      text(g, t.type === 'code' || !sg ? detName(t) : sigName(sg), x + 1, y - 2, 9, '#101020')
    }
    g.restore()
    ;[0, 80, 160, 240, 320].forEach((v, i) => text(g, String(v), OX + v, 46, 13, '#ededed', i === 0 ? 'left' : i === 4 ? 'right' : 'center'))
    ;[60, 120, 180, 240].forEach((v) => text(g, String(v), OX - 3, OY + v - 2, 13, '#ededed', 'right'))
  }
  if (pressed) frame(g, 0, pressed === 'color' ? 32 : 212, 119, 59, 3, '#fe0000')
}

// Object Color recorre todos → rojo → verde → azul → amarillo; el botón de abajo alterna Objects / Image
const press = (id: string, data: DeviceData): DeviceData | null => {
  const d = data as unknown as Vis
  return id === 'color' ? { filt: nextFilter(d.filt) } : id === 'mode' ? { disp: d.disp === 'objects' ? 'image' : 'objects' } : null
}
const tiles = [{ id: 'color', x: 0, y: 32, w: 119, h: 59 }, { id: 'mode', x: 0, y: 212, w: 119, h: 59 }]

export const vision: DeviceDef = { type: 'vision', name: 'Vision', icon, defaults, draw, tiles, press, tick: (data) => tick(data), Editor }
