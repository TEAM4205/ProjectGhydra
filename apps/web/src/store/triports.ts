import { create } from 'zustand'

// Puertos de 3 hilos del Brain (A..H): cada uno funciona en uno de 6 modos, en este orden al tocarlo en el menú.
export const TRIPORT_COUNT = 8
export const TRIPORT_MODES = ['analogIn', 'digitalIn', 'pwm', 'analogOut', 'digitalHigh', 'digitalLow'] as const
export type TriportMode = (typeof TRIPORT_MODES)[number]
export type Triport = { mode: TriportMode; value: number }

// Rango del valor de cada modo (las salidas digitales no lo usan: el modo ya dice High/Low).
// shortcut: PWM -127..127 y salida analógica 0..4095 son los rangos de la API de PROS; confirmar con el SDK al hacer los dispositivos.
const RANGE: Record<TriportMode, [number, number]> = { analogIn: [0, 4095], digitalIn: [0, 1], pwm: [-127, 127], analogOut: [0, 4095], digitalHigh: [1, 1], digitalLow: [0, 0] }
const clamp = (m: TriportMode, v: number) => Math.min(RANGE[m][1], Math.max(RANGE[m][0], Math.round(v)))

type S = {
  ports: Triport[]
  setMode: (i: number, m: TriportMode) => void // el valor se reinicia (las salidas digitales toman 0/1)
  cycle: (i: number) => void // siguiente modo de la lista; tras Digital Output (LOW) vuelve a Analog Input
  put: (i: number, m: TriportMode, v: number) => void // modo y valor a la vez (los dispositivos ADI)
  setValue: (i: number, v: number) => void // lectura del sensor (entradas) o valor escrito por el programa (PWM/analógica)
}

const patch = (ports: Triport[], i: number, p: Triport) => (i in ports ? ports.map((q, k) => (k === i ? p : q)) : ports)

export const useTriports = create<S>()((set, get) => ({
  // Por defecto todos en Digital Output (LOW)
  ports: Array.from({ length: TRIPORT_COUNT }, () => ({ mode: 'digitalLow', value: 0 })),
  setMode: (i, m) => set({ ports: patch(get().ports, i, { mode: m, value: RANGE[m][0] }) }),
  cycle: (i) => { const p = get().ports[i]; if (p) get().setMode(i, TRIPORT_MODES[(TRIPORT_MODES.indexOf(p.mode) + 1) % TRIPORT_MODES.length]) },
  put: (i, m, v) => set({ ports: patch(get().ports, i, { mode: m, value: clamp(m, v) }) }),
  setValue: (i, v) => { const p = get().ports[i]; if (p) set({ ports: patch(get().ports, i, { ...p, value: clamp(p.mode, v) }) }) },
}))

// Texto que VEXos muestra por puerto: modo y valor ("28 (0%)", "High (1)", "Low (0)").
// shortcut: los formatos de PWM y salida analógica no tienen captura; se muestran como la entrada analógica (valor y porcentaje).
export function triportText(p: Triport): [mode: string, value: string] {
  switch (p.mode) {
    case 'analogIn': return ['Analog Input', `${p.value} (${Math.floor((p.value * 100) / 4095)}%)`]
    case 'analogOut': return ['Analog Output', `${p.value} (${Math.floor((p.value * 100) / 4095)}%)`]
    case 'pwm': return ['PWM', `${p.value} (${Math.round((p.value * 100) / 127)}%)`]
    // "Low" va rellenado a 4 letras como "High" (en la captura sale "Low  (0)" con dos espacios)
    case 'digitalIn': return ['Digital Input', p.value ? 'High (1)' : 'Low  (0)']
    default: return ['Digital Out', p.mode === 'digitalHigh' ? 'High (1)' : 'Low  (0)']
  }
}
