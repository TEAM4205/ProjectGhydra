import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { getUser } from '../lib/github.ts'

// Cuenta vinculada: el token (PAT del usuario) solo se guarda en este navegador y solo se envía a api.github.com
type S = { token: string; login: string; link: (token: string, login: string) => void; unlink: () => void }
export const useGithub = create<S>()(persist((set) => ({ token: '', login: '', link: (token, login) => set({ token, login }), unlink: () => set({ token: '', login: '' }) }), { name: 'vemu-github' }))

// Vuelta del login (worker/index.ts): el token llega en el fragmento de la URL; se guarda y se borra de la barra
const hash = new URLSearchParams(location.hash.slice(1)), fresh = hash.get('gh_token')
if (fresh) {
  history.replaceState(null, '', location.pathname + location.search)
  useGithub.getState().link(fresh, '')
  void getUser(fresh).then((u) => useGithub.getState().link(fresh, u.login)).catch(() => useGithub.getState().unlink())
}
