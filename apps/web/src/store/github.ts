import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Cuenta vinculada: el token (PAT del usuario) solo se guarda en este navegador y solo se envía a api.github.com
type S = { token: string; login: string; link: (token: string, login: string) => void; unlink: () => void }
export const useGithub = create<S>()(persist((set) => ({ token: '', login: '', link: (token, login) => set({ token, login }), unlink: () => set({ token: '', login: '' }) }), { name: 'vemu-github' }))
