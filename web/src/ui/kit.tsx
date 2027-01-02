import { createPortal } from 'react-dom'
// Peças comuns das telas, com as medidas do design.
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { store } from '../app/store'
import { type GameState, type Txn, nameOf } from '../game/model'
import { IBack, IChevron } from './icons'
import { Avatar } from './visual'
import { dragHandlers, slideOut } from './drag'

export const PLAYER_COLORS = ['#FFE01B', '#1EF0C3', '#1B9EF7', '#FF7AB6', '#FF8A3D', '#A98BFF']
export const playerColor = (i: number) => PLAYER_COLORS[i % PLAYER_COLORS.length]

const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
/** $ 1.842.000 */
export const money = (v: number) => (v < 0 ? '− ' : '') + '$ ' + fmt.format(Math.abs(v))
export const signed = (v: number) => (v >= 0 ? '+ ' : '− ') + money(Math.abs(v))

export function TopBar({ title, back = true, onBack, right }: { title: string; back?: boolean; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back && (
        <button className="iconbtn" aria-label="Voltar" onClick={onBack ?? (() => store.animatedBack())}>
          <IBack />
        </button>
      )}
      <div className="overline" style={{ flex: '1 0 auto', maxWidth: '100%' }}>{title}</div>
      {right && <div className="topbar-right">{right}</div>}
    </header>
  )
}

export const Monogram = ({ size = 36 }: { size?: number }) => (
  <div className="monogram" style={{ width: size, height: size, fontSize: size * 0.61 }}>H</div>
)

export const Dot = ({ color }: { color: string }) => <span className="dot" style={{ background: color }} />
export const Bar = ({ color, stretch }: { color: string; stretch?: boolean }) => <span className={'bar' + (stretch ? ' stretch' : '')} style={{ background: color }} />

export function Overline({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <div className="overline" style={style}>{children}</div>
}

export function Chevron() {
  return <IChevron size={18} color="var(--ink-muted)" />
}

/** Linha do extrato e das últimas operações. */
export function TxnLine({ s, t, me }: { s: GameState; t: Txn; me: string }) {
  const incoming = t.toId === me
  const other = incoming ? t.fromId : t.toId
  let title = t.description
  let sub = nameOf(s, other)
  if (t.kind === 'RENT') {
    title = incoming ? `Aluguel recebido de ${nameOf(s, other)}` : `Aluguel pago a ${nameOf(s, other)}`
    sub = t.description.includes(' · ') ? t.description.split(' · ').slice(1).join(' · ') : t.description
  }
  if (t.via === 'nfc') sub += ' · aproximação'
  if (t.via === 'qr') sub += ' · QR code'
  return (
    <button className="op-line" onClick={() => store.go({ name: 'receipt', txnId: t.id })}>
      <Avatar s={s} id={other} mark={incoming ? '#1EC24A' : undefined} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="body">{title}</div>
        <div className="caption">{sub}</div>
      </div>
      <span className={'body num ' + (incoming ? 'pos' : 'neg')} style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
        {incoming ? '+ ' : '− '}{money(t.amount)}
      </span>
    </button>
  )
}

export function MoneyInput({ label, value, onChange, autoFocus, selectOnFocus, onEnter }: { label: string; value: number; onChange: (v: number) => void; autoFocus?: boolean; selectOnFocus?: boolean; onEnter?: () => void }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input
        inputMode="numeric" autoFocus={autoFocus} enterKeyHint={onEnter ? 'done' : undefined}
        onKeyDown={onEnter ? (e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); onEnter() } } : undefined}
        value={value ? '$ ' + fmt.format(value) : ''}
        placeholder="$ 0"
        onFocus={selectOnFocus ? (e) => { const el = e.target; setTimeout(() => el.select(), 0) } : undefined}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 10)) || 0)}
      />
    </div>
  )
}

export function TextInput({ label, value, onChange, placeholder, inputMode, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: 'numeric' | 'text'; maxLength?: number }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input value={value} placeholder={placeholder} inputMode={inputMode} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
}

export function KeyValue({ k, v, strong }: { k: string; v: ReactNode; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '0.8125rem' }}>
      <span className="muted">{k}</span>
      <span className="num" style={{ fontWeight: strong ? 600 : 400, textAlign: 'right' }}>{v}</span>
    </div>
  )
}

/** Botão redondo de "Segure para confirmar" (substitui a digital do design, por escolha do usuário). */
export function HoldButton({ onConfirm, label, duration = 1000 }: { onConfirm: () => void; label: string; duration?: number }) {
  const [p, setP] = useState(0)
  const raf = useRef(0)
  const start = useRef(0)
  const done = useRef(false)
  const stop = () => { cancelAnimationFrame(raf.current); if (!done.current) setP(0) }
  const begin = () => {
    done.current = false
    start.current = performance.now()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = (now: number) => {
      const v = Math.min(1, (now - start.current) / duration)
      setP(reduce ? (v >= 1 ? 1 : 0) : v)
      if (v >= 1) { done.current = true; try { navigator.vibrate?.(60) } catch { /* nada */ } onConfirm(); return }
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const c = 2 * Math.PI * 41
  return (
    <button
      className="hold" aria-label={label}
      onPointerDown={begin} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) begin() }}
      onKeyUp={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg className="ring" width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r="41" fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7" />
      </svg>
    </button>
  )
}

export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose); closeRef.current = onClose
  // Fechar por fora (fundo, gesto de voltar, arrastar a alça) desliza a folha para baixo antes de sumir.
  const leave = () => slideOut(sheet.current, () => closeRef.current(), back.current)
  useEffect(() => store.pushBackLayer(leave), [])
  const drag = useMemo(() => dragHandlers(sheet, () => closeRef.current(), back), [])
  // Vai direto para o fim da página, para ficar por cima de tudo (no computador, o menu lateral cria outra camada).
  return createPortal(
    <div className="sheet-backdrop" ref={back} onClick={leave}>
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="grab" aria-hidden="true" {...drag} />
        {children}
      </div>
    </div>,
    document.body,
  )
}
