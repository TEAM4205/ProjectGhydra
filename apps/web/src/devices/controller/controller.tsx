import { controllers } from '../../store/devices.ts'
import type { DeviceDef } from '../registry.ts'
import icon1 from './icon1.png'
import icon2 from './icon2.png'
import { Editor } from './Editor.tsx'

// V5 Controller conectado por cable. Sin pantalla en VEXos (tocar su puerto da un aviso). `partner`: lleva un segundo mando enchufado.
// El Brain solo atiende a los dos primeros mandos; el icono del puerto lleva el número del que le toca (los demás no se reconocen).
export const controller: DeviceDef = {
  type: 'controller', name: 'V5 Controller', icon: icon1, defaults: { partner: false },
  iconFor: (smart, port) => ({ 1: icon1, 2: icon2 })[controllers(smart).slot[port] as 1 | 2] ?? null,
  toast: 'This screen will arrive in a future update due to a lack of reference resources.',
  draw: () => {},
  Editor,
}
