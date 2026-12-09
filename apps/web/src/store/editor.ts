import { create } from 'zustand'
import { under } from './project.ts'

type EditorState = {
  tabs: string[]
  active: string | null
  drafts: Record<string, string> // texto sin guardar por ruta
  reveal: { path: string; line: number; col: number } | null // posición a la que debe ir el editor (Problemas)
  goto: (path: string, line: number, col: number) => void
  open: (path: string) => void
  close: (path: string) => void
  setDraft: (path: string, text: string) => void
  clearDraft: (path: string) => void
  removeUnder: (root: string) => void
  renameUnder: (from: string, to: string) => void
}

const mapPath = (p: string, from: string, to: string) => (under(p, from) ? to + p.slice(from.length) : p)

export const useEditor = create<EditorState>()((set) => ({
  tabs: [],
  active: null,
  drafts: {},
  reveal: null,
  goto: (path, line, col) => set((s) => ({ tabs: s.tabs.includes(path) ? s.tabs : [...s.tabs, path], active: path, reveal: { path, line, col } })),
  open: (path) => set((s) => ({ tabs: s.tabs.includes(path) ? s.tabs : [...s.tabs, path], active: path })),
  close: (path) =>
    set((s) => {
      const tabs = s.tabs.filter((t) => t !== path)
      const { [path]: _, ...drafts } = s.drafts
      return { tabs, drafts, active: s.active === path ? (tabs.at(-1) ?? null) : s.active }
    }),
  setDraft: (path, text) => set((s) => ({ drafts: { ...s.drafts, [path]: text } })),
  clearDraft: (path) =>
    set((s) => {
      const { [path]: _, ...drafts } = s.drafts
      return { drafts }
    }),
  removeUnder: (root) =>
    set((s) => {
      const tabs = s.tabs.filter((t) => !under(t, root))
      const drafts = Object.fromEntries(Object.entries(s.drafts).filter(([p]) => !under(p, root)))
      return { tabs, drafts, active: s.active && tabs.includes(s.active) ? s.active : (tabs.at(-1) ?? null) }
    }),
  renameUnder: (from, to) =>
    set((s) => ({
      tabs: s.tabs.map((t) => mapPath(t, from, to)),
      active: s.active && mapPath(s.active, from, to),
      drafts: Object.fromEntries(Object.entries(s.drafts).map(([p, t]) => [mapPath(p, from, to), t])),
    })),
}))
