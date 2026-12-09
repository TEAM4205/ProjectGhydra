import type { ComponentType } from 'react'
import { useDevices, type Device } from '../../store/devices.ts'
import { useTriports, type TriportMode } from '../../store/triports.ts'
import type { DeviceData } from '../registry.ts'
import { analogIn } from './analogIn.tsx'
import { analogOut } from './analogOut.tsx'
import { digitalIn } from './digitalIn.tsx'
import { digitalOut } from './digitalOut.tsx'
import { encoder } from './encoder.tsx'
import { gyro } from './gyro.tsx'
import { led } from './led.tsx'
import { adiMotor } from './motor.tsx'
import { potentiometer } from './potentiometer.tsx'
import { ultrasonic } from './ultrasonic.tsx'

// Dispositivo de 3 hilos. No tiene pantalla en el Brain: lo único que VEXos enseña de él es el modo y el valor de su puerto
// en la pantalla Triports, y eso lo decide `triport`. El resto (editor, playground) es solo de VEMU.
export type AdiDef = {
  type: string // identificador estable (se guarda en el navegador)
  name: string
  icon: string // solo para el editor
  ports: 1 | 2 // puertos que ocupa: los de 2 cables van en A, C, E o G y ocupan también el siguiente
  defaults: DeviceData
  triport?: (data: DeviceData) => [TriportMode, number] | null // lo que muestra la pantalla Triports (null: no se toca)
  tick?: (data: DeviceData, dt: number) => DeviceData | null // simulación en el tiempo (cada 50 ms)
  Editor: ComponentType<{ port: number; data: DeviceData; set: (patch: DeviceData) => void }>
}

export const ADI_DEVICES: AdiDef[] = [analogIn, potentiometer, digitalIn, digitalOut, analogOut, adiMotor, encoder, ultrasonic, gyro, led]
export const adiDef = (type: string) => ADI_DEVICES.find((d) => d.type === type)

// Índice del puerto cuyo dispositivo ocupa el puerto `i`: él mismo, o el anterior si `i` es la mitad de un dispositivo de 2 cables; -1 si está libre
export const adiOwner = (adi: (Device | null)[], i: number) =>
  adi[i] ? i : i > 0 && adi[i - 1] && adiDef(adi[i - 1]!.type)?.ports === 2 ? i - 1 : -1
// ¿Cabe un dispositivo de `ports` cables con su primer puerto en `i`?
export const adiFits = (adi: (Device | null)[], i: number, ports: 1 | 2) =>
  adiOwner(adi, i) < 0 && (ports === 1 || (i % 2 === 0 && i < adi.length - 1 && adiOwner(adi, i + 1) < 0))

// La pantalla Triports sigue a los dispositivos: solo se escribe cuando lo que dice el dispositivo cambia, así tocar el puerto
// en el Brain (cambiar su modo) se respeta hasta que el dispositivo vuelva a cambiar.
const sent = new Map<number, string>()
function sync() {
  useDevices.getState().adi.forEach((d, i) => {
    const t = d && adiDef(d.type)?.triport?.(d.data)
    const key = t ? d.type + t : ''
    if (sent.get(i) === key) return
    sent.set(i, key)
    if (t) useTriports.getState().put(i, t[0], t[1])
  })
}
useDevices.subscribe(sync)
sync()
