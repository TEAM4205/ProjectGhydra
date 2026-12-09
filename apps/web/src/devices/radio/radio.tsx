import type { DeviceDef } from '../registry.ts'
import iconUrl from './icon.png'
import { Editor } from './Editor.tsx'

// V5 Robot Radio. No tiene menú en VEXos (tocar su puerto da un aviso), no tiene datos editables y su estado lo pone el sistema.
// Habilita la radio VEXnet: sin una radio conectada a algún puerto no hay enlace; con varias solo vale la primera.
export const radio: DeviceDef = {
  type: 'radio', name: 'V5 Radio', icon: iconUrl, defaults: {},
  toast: 'This screen will arrive in a future update due to a lack of reference resources',
  draw: () => {},
  Editor,
}
