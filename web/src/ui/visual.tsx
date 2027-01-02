// Peças do visual novo: avatares, cartões coloridos, teclado com calculadora, deslizar para confirmar e tela verde.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { store, useStore } from '../app/store'
import { BANK_ID, type GameState } from '../game/model'
import { IArrowRight, IBackspace, IBank, ICheck } from './icons'
import { Sheet, money, playerColor } from './kit'

const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** Círculo colorido com a inicial do jogador (ou o ícone do banco). */
export function Avatar({ s, id, size = 2.5, mark }: { s: GameState; id: string | null; size?: number; mark?: string }) {
  const p = s.players.find((x) => x.id === id)
  return (
    <span className={'avatar' + (p ? '' : ' bank')} aria-hidden="true" style={{ width: `${size}rem`, height: `${size}rem`, fontSize: `${size * 0.42}rem`, background: p ? playerColor(p.colorIndex) : undefined }}>
      {p && id !== BANK_ID ? p.name.trim().charAt(0).toUpperCase() : <IBank size={size * 8} />}
      {mark && <i style={{ background: mark }} />}
    </span>
  )
}

/** Saldo grande, com os três últimos algarismos apagados, como os centavos do vídeo. */
export function BigMoney({ v }: { v: number }) {
  const t = money(v)
  const cut = t.lastIndexOf('.')
  return cut < 0 ? <>{t}</> : <>{t.slice(0, cut)}<span className="tail">{t.slice(cut)}</span></>
}

/** Deixa a cor do grupo viva, sem trocar o tom: continua reconhecível no tabuleiro. */
export function vivid(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  if (d < 0.08) return max < 0.5 ? '#3A3D44' : '#D9DBE0'
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  // Verdes puros ficam fluorescentes: escurece e acalma só essa faixa.
  const green = h > 85 && h < 158
  const l = green ? 0.47 : Math.min(0.62, Math.max(0.48, (max + min) / 2)), sat = green ? 0.68 : 0.9
  const a = sat * Math.min(l, 1 - l)
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0') }
  return `#${f(0)}${f(8)}${f(4)}`
}

/** Três cartões em leque da abertura. */
export function CardFan() {
  return (
    <div className="fan" aria-hidden="true">
      {['#1B9EF7', '#1EF0C3', '#FFE01B'].map((c, i) => (
        <div key={c} className={'fan-card f' + i} style={{ background: c }}>
          <span>Herdade</span><span>•••• {['3413', '5123', '7642'][i]}</span><b /><em />
        </div>
      ))}
    </div>
  )
}

/** Conta com + − × ÷, na ordem certa. Uma conta pela metade vale o que já dá para calcular. */
export function calc(expr: string): number {
  const t = expr.replace(/[+−×÷]$/, '').split(/([+−×÷])/)
  const n = [Number(t[0]) || 0]
  const ops: string[] = []
  for (let i = 1; i < t.length; i += 2) {
    const v = Number(t[i + 1]) || 0
    if (t[i] === '×') n[n.length - 1] *= v
    else if (t[i] === '÷') n[n.length - 1] = v ? n[n.length - 1] / v : 0
    else { ops.push(t[i]); n.push(v) }
  }
  const total = ops.reduce((a, o, i) => (o === '+' ? a + n[i + 1] : a - n[i + 1]), n[0])
  return Math.max(0, Math.min(9_999_999_999, Math.round(total)))
}

/** Teclado grande com calculadora. */
export function MoneyPad({ value, onChange, label, available }: { value: number; onChange: (v: number) => void; label: string; available?: number }) {
  const [expr, setExpr] = useState(value ? String(value) : '')
  /** O valor sugerido é trocado inteiro no primeiro toque num número. */
  const fresh = useRef(value > 0)
  const set = (e: string) => { fresh.current = false; setExpr(e); onChange(calc(e)) }
  const press = (k: string) => {
    if (k === 'del') return set(expr.slice(0, -1))
    if ('+−×÷'.includes(k)) return expr && set(expr.replace(/[+−×÷]$/, '') + k)
    const base = fresh.current ? '' : expr
    const last = base.split(/[+−×÷]/).pop()!
    if ((last + k).length > 10 || (k === '000' && !Number(last))) return
    set((last === '0' ? base.slice(0, -1) : base) + k)
  }
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return
      const k = ({ '*': '×', '/': '÷', '-': '−', '+': '+', Backspace: 'del' } as Record<string, string>)[e.key] ?? (/^\d$/.test(e.key) ? e.key : null)
      if (k) { e.preventDefault(); pressRef.current(k) }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [])
  const hasOp = /[+−×÷]/.test(expr)
  const parts = expr.split(/([+−×÷])/).filter(Boolean)
  const long = expr.length > 12 ? ' xs' : expr.length > 8 ? ' sm' : ''
  return (
    <div className="pad" role="group" aria-label={label}>
      <div className="pad-label">{label}</div>
      <div className={'pad-value' + long + (expr ? '' : ' empty')} aria-live="polite">
        $ {expr ? parts.map((p, i) => (/\d/.test(p) ? <span key={i}>{nf.format(Number(p))}</span> : <i key={i}>{p}</i>)) : '0'}
      </div>
      <div className="pad-sub">
        {hasOp ? <button className="pad-eq" onClick={() => { const v = calc(expr); set(v ? String(v) : ''); fresh.current = true }}>= {nf.format(calc(expr))}</button>
          : available != null ? <>Disponível <b>{money(available)}</b></> : null}
      </div>
      <div className="pad-ops">{['+', '−', '×', '÷'].map((k, i) => <button key={k} aria-label={['Mais', 'Menos', 'Vezes', 'Dividido por'][i]} onClick={() => press(k)}>{k}</button>)}</div>
      <div className="pad-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
        <button aria-label="Apagar" onClick={() => press('del')}><IBackspace size={24} /></button>
      </div>
    </div>
  )
}

/** Deslize para a direita para confirmar. Pelo teclado ou leitor de tela, Enter confirma. */
export function SwipeConfirm({ label, text = 'Deslize para confirmar', end, onConfirm, disabled }: { label: string; text?: string; end?: ReactNode; onConfirm: () => void; disabled?: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(0)
  const [drag, setDrag] = useState(false)
  const [done, setDone] = useState(false)
  const x0 = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])
  const finish = () => {
    if (done || disabled) return
    setDone(true); setDrag(false); setX(1)
    try { navigator.vibrate?.(60) } catch { /* nada */ }
    onConfirm()
    // Se a mesa não responder, dá para tentar de novo.
    timer.current = setTimeout(() => { setDone(false); setX(0) }, 2500)
  }
  const at = (cx: number) => { const t = track.current!; const room = t.clientWidth - t.clientHeight; return Math.max(0, Math.min(1, (cx - x0.current) / room)) }
  return (
    <div ref={track} className={'swipe' + (drag ? ' drag' : '') + (done ? ' done' : '') + (disabled ? ' off' : '')} style={{ ['--x' as string]: x }}
      role="button" tabIndex={disabled ? -1 : 0} aria-label={label} aria-disabled={disabled}
      onPointerDown={(e) => { if (done || disabled) return; x0.current = e.clientX; setDrag(true); e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => { if (drag) setX(at(e.clientX)) }}
      onPointerUp={(e) => { if (!drag) return; if (at(e.clientX) > 0.8) finish(); else { setDrag(false); setX(0) } }}
      onPointerCancel={() => { setDrag(false); setX(0) }}
      onClick={(e) => { if (e.detail === 0) finish() }}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); finish() } }}
    >
      <span className="swipe-fill" /><span className="swipe-text">{done ? 'Enviando…' : text}</span>
      {end && <span className="swipe-end">{end}</span>}
      <span className="swipe-knob">{done ? <ICheck size={24} /> : <IArrowRight size={24} />}</span>
    </div>
  )
}

/** Tela verde que se abre quando o pagamento termina. */
export function GreenDone({ amount, sub, onClose, onDetails }: { amount: string; sub: string; onClose: () => void; onDetails: () => void }) {
  return (
    <div className="green" role="status">
      <button className="green-main" autoFocus onClick={onClose}>
        <ICheck size={72} strokeWidth={2} />
        <span className="green-amount">{amount}</span>
        <span className="green-sub">{sub}</span>
        <span className="green-tip">Toque para fechar</span>
      </button>
      <button className="green-more" onClick={onDetails}>Ver recibo</button>
    </div>
  )
}

/** Pergunta de confirmação na própria tela, no lugar da caixa do navegador. */
export function AskSheet() {
  const app = useStore()
  const a = app.question
  if (!a) return null
  const answer = (v: boolean) => store.answer(v)
  return (
    <Sheet onClose={() => answer(false)}>
      <p className="title" style={{ margin: '0.5rem 0 1.5rem' }}>{a.text}</p>
      <button className="btn-primary" onClick={() => answer(true)}>Confirmar</button>
      <button className="btn-secondary" style={{ marginTop: '0.625rem' }} onClick={() => answer(false)}>Cancelar</button>
    </Sheet>
  )
}
