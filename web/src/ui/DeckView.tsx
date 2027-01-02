// Cartas de patrimônio empilhadas, com cinco modos de ver e troca animada entre eles.
import { type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { store } from '../app/store'

export type DeckMode = 'stack' | 'wallet' | 'fan' | 'scatter' | 'list'
export const DECK_MODES: { id: DeckMode; label: string; icon: ReactNode }[] = [
  { id: 'stack', label: 'Pilha', icon: <svg viewBox="0 0 24 24"><rect x="5" y="9" width="14" height="10" rx="2.5" /><path d="M7 6.5h10M9 4h6" /></svg> },
  { id: 'wallet', label: 'Carteira', icon: <svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="16" rx="2.5" /><path d="M5 9h14M5 13.5h14" /></svg> },
  { id: 'fan', label: 'Leque', icon: <svg viewBox="0 0 24 24"><path d="M7 6h10M8.5 10.5h8M7 15h10M9.5 19.5h6" /></svg> },
  { id: 'scatter', label: 'Espalhadas', icon: <svg viewBox="0 0 24 24"><rect x="4" y="5" width="9" height="6.5" rx="1.8" transform="rotate(-12 8.5 8.2)" /><rect x="11" y="11" width="9" height="6.5" rx="1.8" transform="rotate(10 15.5 14.2)" /><rect x="6" y="14" width="7" height="5" rx="1.5" transform="rotate(-4 9.5 16.5)" /></svg> },
  { id: 'list', label: 'Lista', icon: <svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="7" rx="2.2" /><rect x="5" y="13" width="14" height="7" rx="2.2" /></svg> },
]

const KEY = 'herdade.deck'
export function useDeckMode(): [DeckMode, (m: DeckMode) => void] {
  const [m, setM] = useState<DeckMode>(() => { try { const v = localStorage.getItem(KEY) as DeckMode; return DECK_MODES.some((x) => x.id === v) ? v : 'wallet' } catch { return 'wallet' } })
  return [m, (v) => { setM(v); try { localStorage.setItem(KEY, v) } catch { /* nada */ } }]
}

export function DeckModes({ mode, onChange }: { mode: DeckMode; onChange: (m: DeckMode) => void }) {
  return (
    <div className="deck-modes" role="radiogroup" aria-label="Modo de ver as cartas">
      {DECK_MODES.map((m) => (
        <button key={m.id} role="radio" aria-checked={mode === m.id} aria-label={m.label} title={m.label} className={mode === m.id ? 'on' : ''} onClick={() => onChange(m.id)}>{m.icon}</button>
      ))}
    </div>
  )
}

/** Número pseudoaleatório estável para cada carta (a mesa espalhada não muda a cada visita). */
function seeded(id: string, k: number) {
  let h = 2166136261 ^ k
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 10000) / 10000
}

type Pose = { x: number; y: number; r: number; s: number; z: number; o: number; d: number }

export type DeckItem = { id: string; face: ReactNode; label: string }

export function Deck({ items, mode, open, onOpen, detail }: { items: DeckItem[]; mode: DeckMode; open: string | null; onOpen: (id: string | null) => void; detail: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(340)
  const [front, setFront] = useState(0)
  const n = items.length
  const H = Math.round(w / 1.586)
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 340)); ro.observe(el); setW(el.clientWidth || 340)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { if (front >= n) setFront(0) }, [n])

  // Carta aberta: o gesto de voltar do celular fecha a carta antes de sair da aba.
  useEffect(() => { if (!open) return; return store.pushBackLayer(() => onOpen(null)) }, [open])

  const openIdx = open ? items.findIndex((x) => x.id === open) : -1
  const { poses, height } = useMemo(() => layout(items, mode, w, H, front, openIdx), [items, mode, w, H, front, openIdx])

  // Leque: as cartas inclinam em 3D conforme passam pelo meio da tela ao rolar.
  useEffect(() => {
    if (mode !== 'fan' || openIdx >= 0) { box.current?.querySelectorAll<HTMLElement>('.deck-face').forEach((f) => { f.style.transform = '' }); return }
    let raf = 0
    const tick = () => {
      raf = 0
      const vh = innerHeight
      box.current?.querySelectorAll<HTMLElement>('.deck-card').forEach((c) => {
        const r = c.getBoundingClientRect()
        const d = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh * 0.45) / (vh * 0.55)))
        const f = c.firstElementChild as HTMLElement
        f.style.transform = `rotateX(${(-d * 38).toFixed(1)}deg) rotateZ(${(d * 4).toFixed(1)}deg) scale(${(1 - Math.abs(d) * 0.06).toFixed(3)})`
      })
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on)
    const t = setTimeout(tick, 650)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); clearTimeout(t) }
  }, [mode, openIdx, n, w])

  // Pilha: arrastar a carta da frente para o lado manda ela para o fundo.
  const drag = useRef<{ x: number; id: number; moved: boolean } | null>(null)
  const [dx, setDx] = useState(0)
  const down = (e: RPointerEvent) => { if (mode !== 'stack' || openIdx >= 0) return; drag.current = { x: e.clientX, id: e.pointerId, moved: false } }
  const move = (e: RPointerEvent) => { const g = drag.current; if (!g || g.id !== e.pointerId) return; const v = e.clientX - g.x; if (Math.abs(v) > 6) { g.moved = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) } setDx(v) }
  const up = () => { const g = drag.current; drag.current = null; if (!g) return; if (Math.abs(dx) > 70 && n > 1) setFront((f) => (f + (dx < 0 ? 1 : n - 1)) % n); setDx(0) }
  const click = (id: string, i: number) => {
    if (drag.current?.moved || Math.abs(dx) > 6) return
    if (openIdx >= 0) { if (i === openIdx) onOpen(null); return }
    onOpen(id)
    const top = (box.current?.getBoundingClientRect().top ?? 0) + scrollY - 96
    if (scrollY > top) scrollTo({ top, behavior: 'smooth' })
  }

  return (
    <div className={`deck mode-${mode}${openIdx >= 0 ? ' is-open' : ''}`}>
      <div className="deck-box" ref={box} style={{ height }}>
        {items.map((it, i) => {
          const p = poses[i]
          const front0 = mode === 'stack' && openIdx < 0 && p.z === n
          const st: CSSProperties = {
            height: H, zIndex: p.z, opacity: p.o,
            transform: `translate3d(${p.x + (front0 ? dx : 0)}px, ${p.y}px, 0) rotate(${p.r + (front0 ? dx / 14 : 0)}deg) scale(${p.s})`,
            transitionDelay: `${p.d}ms`,
            transition: front0 && dx ? 'none' : undefined,
            pointerEvents: p.o === 0 ? 'none' : undefined,
          }
          return (
            <button key={it.id} className="deck-card" style={st} aria-label={it.label} aria-expanded={i === openIdx}
              onPointerDown={front0 ? down : undefined} onPointerMove={front0 ? move : undefined} onPointerUp={front0 ? up : undefined} onPointerCancel={front0 ? up : undefined}
              onClick={() => click(it.id, i)}>
              <div className="deck-face">{it.face}</div>
            </button>
          )
        })}
      </div>
      {mode === 'stack' && openIdx < 0 && n > 1 && <div className="deck-dots" aria-hidden="true">{items.map((it, i) => <i key={it.id} className={i === front ? 'on' : ''} />)}</div>}
      {mode === 'stack' && openIdx < 0 && n > 1 && <p className="caption center" style={{ marginTop: '0.5rem' }}>Arraste para o lado para ver a próxima carta</p>}
      {openIdx >= 0 && <div className="deck-detail" key={open}>{detail}</div>}
    </div>
  )
}

function layout(items: DeckItem[], mode: DeckMode, w: number, H: number, front: number, openIdx: number): { poses: Pose[]; height: number } {
  const n = items.length
  if (openIdx >= 0) {
    // Carta aberta sobe para o topo; as outras descem e somem.
    return { height: H + 8, poses: items.map((_, i) => i === openIdx ? { x: 0, y: 0, r: 0, s: 1, z: n + 1, o: 1, d: 0 } : { x: 0, y: H + 120 + i * 14, r: 0, s: 0.92, z: i, o: 0, d: Math.abs(i - openIdx) * 18 }) }
  }
  switch (mode) {
    case 'list': {
      const g = 12
      return { height: n * (H + g) - g, poses: items.map((_, i) => ({ x: 0, y: i * (H + g), r: 0, s: 1, z: i + 1, o: 1, d: i * 22 })) }
    }
    case 'wallet': {
      const peek = Math.min(66, Math.max(50, H * 0.3))
      return { height: (n - 1) * peek + H, poses: items.map((_, i) => ({ x: 0, y: i * peek, r: 0, s: 1, z: i + 1, o: 1, d: i * 22 })) }
    }
    case 'stack': {
      return {
        height: H + 36,
        poses: items.map((_, i) => {
          const k = (i - front + n) % n
          const v = Math.min(k, 3)
          return { x: 0, y: 30 - v * 11, r: 0, s: 1 - v * 0.05, z: n - k, o: k > 3 ? 0 : 1, d: 0 }
        }),
      }
    }
    case 'fan': {
      const step = H * 0.52
      return { height: (n - 1) * step + H + 24, poses: items.map((_, i) => ({ x: (i % 2 ? 1 : -1) * w * 0.035, y: i * step + 12, r: i % 2 ? 3.5 : -4.5, s: 0.96, z: i + 1, o: 1, d: i * 26 })) }
    }
    case 'scatter': {
      const spread = Math.max(H * 0.7, Math.min(n, 9) * H * 0.3)
      return {
        height: spread + H + 30,
        poses: items.map((it, i) => ({
          x: (seeded(it.id, 1) - 0.5) * w * 0.16,
          y: 18 + (n === 1 ? spread / 2 : (i / (n - 1)) * spread * 0.8 + seeded(it.id, 2) * spread * 0.2),
          r: (seeded(it.id, 3) - 0.5) * 30, s: 0.84, z: i + 1, o: 1, d: i * 20,
        })),
      }
    }
  }
}
