import { useSyncExternalStore } from 'react'

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => matchMedia(query).matches,
  )
}
/** Tela de computador: menu lateral. */
export const useDesk = () => useMedia('(min-width: 1024px)')
/** Tela larga: também a coluna da direita (Mesa e avisos). */
export const useWide = () => useMedia('(min-width: 1280px)')
