// Tema claro ou escuro: segue o aparelho ("Automático") ou a escolha feita no Herdade.
import { useSyncExternalStore } from 'react'

export type ThemePref = 'auto' | 'light' | 'dark'
export const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
]
const KEY = 'herdade.theme'
const listeners = new Set<() => void>()
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null
let pref: ThemePref = (() => {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto' } catch { return 'auto' }
})()

export function applyTheme() {
  const light = pref === 'light' || (pref === 'auto' && !!media?.matches)
  document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#F6F2E9' : '#000000')
}
export function setTheme(v: ThemePref) {
  pref = v
  try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v) } catch { /* nada */ }
  applyTheme()
  listeners.forEach((l) => l())
}
export function useTheme() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => pref)
}
// Quando o aparelho troca de modo (por exemplo, à noite), o Automático acompanha.
media?.addEventListener?.('change', () => { if (pref === 'auto') applyTheme() })
