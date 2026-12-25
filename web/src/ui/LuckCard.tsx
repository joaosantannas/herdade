import type React from 'react'
import { useEffect, useState } from 'react'
import { useStore } from '../app/store'
import { playDice } from '../app/sound'
import { type CardDraw, type GameState, type LuckCard, activePlayers, nameOf } from '../game/model'
import * as R from '../game/rules'
import { money } from './kit'
import { DieFace } from './Dice'

const KIND = { SORTE: 'Sorte', REVES: 'Revés', SORTE_OU_REVES: 'Sorte ou Revés' } as const
const D6 = { kind: 'num', sides: 6 } as const

/** O que a carta fez, em uma linha: valor com sinal, ou a ação. */
export function cardEffect(c: LuckCard, dice?: number[], target?: string): { text: string; tone?: 'pos' | 'neg' } {
  const e = c.effect
  switch (e.t) {
    case 'receive': return { text: '+ ' + money(e.amount), tone: 'pos' }
    case 'pay': return { text: '− ' + money(e.amount), tone: 'neg' }
    case 'receiveFromEach': return { text: '+ ' + money(e.amount) + ' de cada jogador', tone: 'pos' }
    case 'goToStartAndReceive': return { text: 'Vá ao Início · + ' + money(e.amount), tone: 'pos' }
    case 'evenOdd': {
      const even = !!dice && (dice[0] + dice[1]) % 2 === 0
      return dice ? { text: (even ? 'Deu par · + ' : 'Deu ímpar · − ') + money(e.amount), tone: even ? 'pos' : 'neg' } : { text: 'Par recebe, ímpar paga ' + money(e.amount) }
    }
    case 'goToJail': return { text: 'Vá para a Detenção', tone: 'neg' }
    case 'habeasCorpus': return { text: 'Guarde: Habeas Corpus' }
    case 'compraLivre': return { text: 'Guarde: Compra livre' }
    case 'rollAgain': return { text: 'Jogue os dados de novo' }
    case 'payEach': return { text: '− ' + money(e.amount) + ' para cada jogador', tone: 'neg' }
    case 'move': return { text: (e.steps > 0 ? 'Avance ' : 'Volte ') + Math.abs(e.steps) + ' casas no tabuleiro' }
    case 'skipTurn': return { text: 'Fique uma rodada sem jogar', tone: 'neg' }
    case 'chooseReceive': return target ? { text: target + ' paga + ' + money(e.amount), tone: 'pos' } : { text: 'Escolha quem paga ' + money(e.amount) }
    case 'choosePay': return target ? { text: '− ' + money(e.amount) + ' para ' + target, tone: 'neg' } : { text: 'Escolha quem recebe ' + money(e.amount) }
  }
}

/** A carta sorteada, grande, com fio dourado: um momento de cerimônia. */
export function LuckCardView({ s, draw, style }: { s: GameState; draw: CardDraw; style?: React.CSSProperties }) {
  const app = useStore()
  const faces = useRolling(draw)
  const c = R.card(s, draw.number)
  if (!c) return null
  const fx = cardEffect(c, draw.dice, draw.targetId ? nameOf(s, draw.targetId) : undefined)
  const mine = draw.playerId === app.myId
  const isDice = c.effect.t === 'evenOdd'
  const isChoose = c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay'
  const others = activePlayers(s).filter((p) => p.id !== draw.playerId)
  return (
    <section key={draw.seq} style={style} className={'luck-card ' + (c.kind === 'REVES' ? 'reves' : 'sorte')} aria-live="polite" aria-label={`${KIND[c.kind]} número ${c.number}`}>
      <div className="luck-head"><span className="overline">{KIND[c.kind]}</span><span className="caption">nº {c.number}</span></div>
      <p className="luck-text">{c.text}</p>
      {isChoose && draw.pending ? <>
        <p className="caption">{mine ? (c.effect.t === 'chooseReceive' ? 'Escolha quem vai pagar a você:' : 'Escolha quem vai receber de você:') : `Esperando ${nameOf(s, draw.playerId)} escolher um jogador.`}</p>
        {mine && <div className="luck-choose">{others.map((p) => <button key={p.id} className="btn-secondary" onClick={() => app.dispatch({ t: 'chooseCardPlayer', targetId: p.id })}>{p.name}</button>)}</div>}
      </> : isDice && (draw.pending || faces.rolling || draw.dice) && <div className={'luck-dice' + (faces.rolling ? ' rolling' : '')}>{faces.show.map((f, i) => <DieFace key={i} spec={D6} face={String(f)} />)}</div>}
      {isChoose && draw.pending ? null : (isDice && (draw.pending || faces.rolling)) ? <>
        <p className="caption">{faces.rolling ? 'Rolando…' : mine ? 'Jogue os dados: se der par, você recebe; se der ímpar, paga.' : `Esperando ${nameOf(s, draw.playerId)} jogar os dados.`}</p>
        {mine && draw.pending && <button data-sound="off" className="btn-primary" disabled={faces.rolling} onClick={() => { faces.start(); playDice(); app.dispatch({ t: 'rollCardDice' }) }}>Jogar dados da carta</button>}
      </> : <p className={'luck-fx num ' + (fx.tone ?? '')}>{fx.text}</p>}
      {(() => { const st = cardApproval(s, draw); return st && <p className={'caption luck-approval ' + st.toLowerCase()} role="status">{APPROVAL[st]}</p> })()}
      {draw.reshuffled && <p className="caption">Todas as cartas já tinham saído: o baralho foi embaralhado de novo.</p>}
    </section>
  )
}

/** Faces sorteadas só para a animação; o resultado vem do banqueiro. */
function useRolling(draw: CardDraw) {
  const [until, setUntil] = useState(0)
  const [tick, setTick] = useState(0)
  const rolling = until > 0 && (tick * 70 < 840 || !draw.dice)
  useEffect(() => {
    if (!until) return
    const id = setInterval(() => setTick((k) => k + 1), 70)
    return () => clearInterval(id)
  }, [until])
  useEffect(() => { if (until && !rolling) setUntil(0) }, [rolling, until])
  const rnd = () => 1 + Math.floor(Math.random() * 6)
  const show = rolling ? [rnd(), rnd()] : draw.dice ?? [1, 1]
  return { rolling, show, start: () => { setTick(0); setUntil(1) } }
}

/** Faixa para a mesa: quem tirou qual carta nesta vez. */
export function CardStrip({ s }: { s: GameState }) {
  const app = useStore()
  const d = s.lastCard
  if (!s.config.cardDeck || !d || s.phase !== 'PLAYING' || (s.turnPlayerId && d.playerId !== s.turnPlayerId)) return null
  const c = R.card(s, d.number)
  if (!c) return null
  if (d.playerId === app.myId && (c.effect.t === 'evenOdd' || c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay')) return <LuckCardView s={s} draw={d} style={{ margin: '0 0 1rem' }} />
  const fx = d.pending ? { text: c.effect.t === 'evenOdd' ? 'jogando os dados…' : 'escolhendo um jogador…', tone: undefined } : cardEffect(c, d.dice, d.targetId ? nameOf(s, d.targetId) : undefined)
  return (
    <div className="dice-strip luck-strip" aria-live="polite">
      <span className="caption" style={{ color: 'var(--ink)' }}>
        <span className={c.kind === 'REVES' ? 'neg' : 'pos'} style={{ fontWeight: 600 }}>{KIND[c.kind]}</span> · {nameOf(s, d.playerId)} tirou: {c.text} <span className={'num ' + (fx.tone ?? '')} style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{fx.text}</span>{(() => { const st = cardApproval(s, d); return st && st !== 'APPROVED' ? <span className="caption"> · {APPROVAL[st].toLowerCase()}</span> : null })()}
      </span>
    </div>
  )
}

/** Situação do pedido que a carta gerou: o efeito só vale depois de aprovado. */
export function cardApproval(s: GameState, d: CardDraw): 'PENDING' | 'APPROVED' | 'REJECTED' | null {
  if (d.pending) return null
  const r = [...s.requests].reverse().find((x) => x.playerId === d.playerId && x.op.t === 'card' && x.op.number === d.number && x.createdAt >= d.at)
  return r ? (r.status as 'PENDING' | 'APPROVED' | 'REJECTED') : null
}
const APPROVAL = { PENDING: 'Aguardando aprovação', APPROVED: 'Aprovada', REJECTED: 'Recusada' } as const

/** Quantas cartas ainda podem sair antes de embaralhar. */
export function deckLeft(s: GameState) {
  const cards = R.board(s).cards
  const d = s.deck ?? { drawn: [], held: [] }
  return { left: cards.filter((c) => !d.drawn.includes(c.number) && !d.held.includes(c.number)).length, total: cards.length }
}
