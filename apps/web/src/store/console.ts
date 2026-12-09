import { create } from 'zustand'

export type LineType = 'stdout' | 'stderr' | 'system'
export type Line = { type: LineType; text: string }

export const useConsole = create<{ lines: Line[] }>()(() => ({ lines: [] }))

export const log = (type: LineType, text: string) =>
  useConsole.setState((s) => ({ lines: [...s.lines, { type, text }] }))

export const clearConsole = () => useConsole.setState({ lines: [] })
