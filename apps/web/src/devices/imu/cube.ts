import { matrix, type Att } from './model.ts'

// Cubo de orientación de la pantalla del Inertial: sus caras se colorean por eje (X rojo, Y verde, Z azul) y se ve desde arriba con
// proyección ortográfica (arriba de la pantalla = adelante). A nivel solo se ve la cara −Z, plana; al inclinar asoman las laterales
// y el giro (heading, con su deriva) la rota. Solo se devuelven las caras visibles, de la más lejana a la más cercana.
export type Face = { label: string; color: string; pts: [number, number][] }
const COLOR = ['#b35a5a', '#80ff80', '#5a5ab3'] // X, Y, Z (medidos en una captura)

export function cubeFaces(att: Att, a: number, cx: number, cy: number): Face[] {
  const R = matrix(att)
  const world = (v: number[]) => R.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2])
  const cam = ([x, y, z]: number[]) => ({ sx: y, sy: -x, toCam: -z }) // NED: x adelante, y derecha, z abajo
  const faces: (Face & { d: number })[] = []
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const n = [0, 0, 0]; n[i] = s
    if (cam(world(n)).toCam <= 1e-6) continue
    const [u, v] = [(i + 1) % 3, (i + 2) % 3]
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const c = [0, 0, 0]; c[i] = s; c[u] = p; c[v] = q; const k = cam(world(c)); return [cx + k.sx * a, cy + k.sy * a] as [number, number] })
    faces.push({ label: (s < 0 ? '-' : '') + 'XYZ'[i], color: COLOR[i], pts, d: cam(world(n)).toCam })
  }
  return faces.sort((p, q) => p.d - q.d)
}
