import { useEffect, useRef, useState } from 'react'
import { useStore } from '../app/store'
import { IGavel } from './icons'

const HOLD_MS = 2500 // segurando: enche devagar
const BACK_MS = 250 // soltou antes do fim: esvazia rápido

/** Ir para a Detenção segurando o botão por 2,5 s; o verde enche da esquerda para a direita e volta rápido se soltar. */
export function JailHold({ nav = false }: { nav?: boolean }) {
  const app = useStore()
  const [p, setP] = useState(0)
  const [hint, setHint] = useState(false)
  const prog = useRef(0)
  const holding = useRef(false)
  const raf = useRef(0)
  const last = useRef(0)
  const pressedAt = useRef(0)

  const tick = (now: number) => {
    const dt = now - last.current; last.current = now
    let v = prog.current + (holding.current ? dt / HOLD_MS : -dt / BACK_MS)
    v = Math.max(0, Math.min(1, v))
    prog.current = v; setP(v)
    if (holding.current && v >= 1) {
      holding.current = false
      try { navigator.vibrate?.(60) } catch { /* nada */ }
      app.dispatch({ t: 'goToJail', reason: 'caiu na casa Vá para a Detenção' })
      prog.current = 0; setP(0); return
    }
    if (holding.current || v > 0) raf.current = requestAnimationFrame(tick)
  }
  const run = () => { cancelAnimationFrame(raf.current); last.current = performance.now(); raf.current = requestAnimationFrame(tick) }
  const begin = () => { setHint(false); holding.current = true; pressedAt.current = performance.now(); run() }
  const end = () => {
    if (!holding.current) return
    holding.current = false
    if (performance.now() - pressedAt.current < 400) setHint(true)
    run()
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), 2500)
    return () => clearTimeout(t)
  }, [hint])

  const label = p > 0 ? (nav ? 'Segure…' : 'Segure para confirmar') : hint ? (nav ? 'Segure por 2,5 s' : 'Segure por 2,5 segundos') : 'Ir para a Detenção'
  const btn = (
    <button
      className={(nav ? 'desk-nav jail jail-hold' : 'btn-jail jail-hold') + (p > 0 ? ' holding' : '')}
      aria-label="Ir para a Detenção. Segure por 2,5 segundos para confirmar"
      onPointerDown={(e) => { if (e.button === 0) begin() }} onPointerUp={end} onPointerLeave={end} onPointerCancel={end}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin() } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') end() }}
      onClick={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="jail-fill" aria-hidden="true" style={{ transform: `scaleX(${p})` }} />
      <span className="jail-label">{nav && <IGavel size={20} />}{label}</span>
    </button>
  )
  return nav ? btn : <div className="jail-row" style={{ padding: '0.75rem 1.5rem 0' }}>{btn}</div>
}
