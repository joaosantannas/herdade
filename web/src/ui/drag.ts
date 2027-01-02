// Alça das folhas: arrastar para baixo fecha (ou minimiza) a folha, acompanhando o dedo.
import { type PointerEvent as RPointerEvent, type RefObject } from 'react'

const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }

/** Faz a folha sair pela parte de baixo da tela e depois chama `done`. */
export function slideOut(el: HTMLElement | null, done: () => void, backdrop?: HTMLElement | null) {
  if (!el || reduce()) { done(); return }
  el.style.transition = 'transform .24s cubic-bezier(.4, 0, 1, 1)'
  el.style.transform = 'translateY(105%)'
  if (backdrop) { backdrop.style.transition = 'opacity .24s'; backdrop.style.opacity = '0' }
  let called = false
  const fin = () => { if (!called) { called = true; done() } }
  el.addEventListener('transitionend', fin, { once: true })
  setTimeout(fin, 320)
}

/** Liga os eventos de arrastar numa alça. `target` é a folha que se move junto com o dedo. */
export function dragHandlers(target: RefObject<HTMLElement | null>, onDismiss: () => void, backdrop?: RefObject<HTMLElement | null>, hooks?: { onStart?: () => void; onCancel?: () => void }) {
  let y0 = 0, t0 = 0, dy = 0, last = 0, lastT = 0, id = -1
  const el = () => target.current
  return {
    onPointerDown(e: RPointerEvent) {
      if (e.button !== 0 || !el()) return
      id = e.pointerId; y0 = last = e.clientY; t0 = lastT = performance.now(); dy = 0
      ;(e.currentTarget as HTMLElement).setPointerCapture(id)
      el()!.style.transition = 'none'
      el()!.style.animation = 'none'
      hooks?.onStart?.()
    },
    onPointerMove(e: RPointerEvent) {
      if (e.pointerId !== id || !el()) return
      const raw = e.clientY - y0
      // Para cima resiste (a folha não sobe além do lugar); para baixo acompanha o dedo.
      dy = raw < 0 ? raw / 6 : raw
      el()!.style.transform = `translateY(${dy}px)`
      if (backdrop?.current) backdrop.current.style.opacity = String(Math.max(0.2, 1 - Math.max(0, dy) / 500))
      last = e.clientY; lastT = performance.now()
    },
    onPointerUp(e: RPointerEvent) {
      if (e.pointerId !== id || !el()) return
      id = -1
      const v = (e.clientY - last) / Math.max(1, performance.now() - lastT)
      const fast = (dy / Math.max(1, performance.now() - t0)) > 0.5 || v > 0.6
      if (dy > 110 || (dy > 24 && fast)) { slideOut(el(), onDismiss, backdrop?.current); return }
      el()!.style.transition = 'transform .32s cubic-bezier(.3, 1.4, .5, 1)'
      el()!.style.transform = ''
      if (backdrop?.current) { backdrop.current.style.transition = 'opacity .2s'; backdrop.current.style.opacity = '' }
      hooks?.onCancel?.()
    },
    onPointerCancel(e: RPointerEvent) { this.onPointerUp(e) },
  }
}
