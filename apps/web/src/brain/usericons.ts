// Iconos de programas de usuario (USERxxxx.bmp) tal como los dibuja VEXos. Son bitmaps en dos atlas: el tamaño de la
// lista de programas (usericons.png, 512x498) y el de Home (usericons-home.png, 512x323, ~80 %). Píxeles enteros, colores de
// 16 bits (RGB565) y transparencia de 1 bit, recortados de capturas reales del Brain. Clave = los 3 dígitos del nombre
// (USER915x.bmp -> '915').
import homeUrl from './assets/usericons-home.png'
import listUrl from './assets/usericons.png'

export type UserIcon = { x: number; y: number; w: number; h: number }
export const USER_ICONS: Record<string, UserIcon> = {
  '000': { x: 408, y: 114, w: 96, h: 96 },
  '001': { x: 168, y: 315, w: 81, h: 92 },
  '002': { x: 0, y: 315, w: 59, h: 94 },
  '003': { x: 130, y: 0, w: 83, h: 108 },
  '010': { x: 344, y: 410, w: 130, h: 73 },
  '011': { x: 0, y: 0, w: 129, h: 113 },
  '012': { x: 319, y: 0, w: 94, h: 103 },
  '013': { x: 99, y: 410, w: 118, h: 86 },
  '027': { x: 414, y: 0, w: 73, h: 103 },
  '029': { x: 218, y: 410, w: 125, h: 80 },
  '900': { x: 0, y: 315, w: 59, h: 94 },
  '901': { x: 60, y: 315, w: 107, h: 94 },
  '902': { x: 0, y: 218, w: 96, h: 96 },
  '903': { x: 0, y: 114, w: 104, h: 103 },
  '910': { x: 214, y: 0, w: 104, h: 104 },
  '911': { x: 207, y: 114, w: 98, h: 101 },
  '912': { x: 0, y: 410, w: 98, h: 88 },
  '913': { x: 306, y: 114, w: 101, h: 100 },
  '914': { x: 105, y: 114, w: 101, h: 103 },
  '915': { x: 330, y: 315, w: 93, h: 89 },
  '920': { x: 250, y: 315, w: 79, h: 92 },
  '921': { x: 97, y: 218, w: 96, h: 96 },
  '922': { x: 194, y: 218, w: 96, h: 96 },
  '923': { x: 250, y: 315, w: 79, h: 92 },
  '924': { x: 250, y: 315, w: 79, h: 92 },
  '925': { x: 291, y: 218, w: 96, h: 96 },
  '926': { x: 388, y: 218, w: 96, h: 96 },
  '999': { x: 250, y: 315, w: 79, h: 92 },
}
export const USER_ICONS_HOME: Record<string, UserIcon> = {
  '000': { x: 243, y: 91, w: 77, h: 77 },
  '001': { x: 434, y: 174, w: 64, h: 73 },
  '002': { x: 234, y: 174, w: 47, h: 75 },
  '003': { x: 104, y: 0, w: 66, h: 86 },
  '010': { x: 350, y: 252, w: 104, h: 58 },
  '011': { x: 0, y: 0, w: 103, h: 90 },
  '012': { x: 255, y: 0, w: 75, h: 82 },
  '013': { x: 154, y: 252, w: 94, h: 69 },
  '027': { x: 331, y: 0, w: 58, h: 82 },
  '029': { x: 249, y: 252, w: 100, h: 64 },
  '900': { x: 234, y: 174, w: 47, h: 75 },
  '901': { x: 282, y: 174, w: 86, h: 75 },
  '902': { x: 321, y: 91, w: 77, h: 77 },
  '903': { x: 390, y: 0, w: 83, h: 82 },
  '910': { x: 171, y: 0, w: 83, h: 83 },
  '911': { x: 82, y: 91, w: 78, h: 81 },
  '912': { x: 75, y: 252, w: 78, h: 70 },
  '913': { x: 161, y: 91, w: 81, h: 80 },
  '914': { x: 0, y: 91, w: 81, h: 82 },
  '915': { x: 0, y: 252, w: 74, h: 71 },
  '920': { x: 369, y: 174, w: 64, h: 75 },
  '921': { x: 399, y: 91, w: 77, h: 77 },
  '922': { x: 0, y: 174, w: 77, h: 77 },
  '923': { x: 369, y: 174, w: 64, h: 75 },
  '924': { x: 369, y: 174, w: 64, h: 75 },
  '925': { x: 78, y: 174, w: 77, h: 77 },
  '926': { x: 156, y: 174, w: 77, h: 77 },
  '999': { x: 369, y: 174, w: 64, h: 75 },
}
export const USER_ICON_URL = listUrl
// Un id por imagen distinta (con los nombres que la comparten), para el selector del panel
export const USER_ICON_CHOICES: [id: string, names: string][] = [['000', '000'], ['001', '001'], ['002', '002/900'], ['003', '003'], ['010', '010'], ['011', '011'], ['012', '012'], ['013', '013'], ['027', '027'], ['029', '029'], ['901', '901'], ['902', '902'], ['903', '903'], ['910', '910'], ['911', '911'], ['912', '912'], ['913', '913'], ['914', '914'], ['915', '915'], ['920', '920/923/924/999'], ['921', '921'], ['922', '922'], ['925', '925'], ['926', '926']]

const img = (url: string) => { const i = new Image(); i.src = url; return i }
const LIST = img(listUrl), HOME = img(homeUrl)
export const userIconsReady = Promise.all([LIST.decode(), HOME.decode()])

// vexDisplayCopyRect: copia el icono sin escalar, centrado en (cx, cy). Devuelve false si el programa no tiene icono.
export function drawUserIcon(g: CanvasRenderingContext2D, id: string, cx: number, cy: number, home = false) {
  const i = (home ? USER_ICONS_HOME : USER_ICONS)[id]
  if (!i) return false
  g.drawImage(home ? HOME : LIST, i.x, i.y, i.w, i.h, Math.round(cx - i.w / 2), Math.round(cy - i.h / 2), i.w, i.h)
  return true
}
