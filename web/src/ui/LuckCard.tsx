import { type CardDraw, type GameState, type LuckCard, nameOf } from '../game/model'
import * as R from '../game/rules'
import { money } from './kit'
import { DieFace } from './Dice'

const KIND = { SORTE: 'Sorte', REVES: 'Revés', SORTE_OU_REVES: 'Sorte ou Revés' } as const
const D6 = { kind: 'num', sides: 6 } as const

/** O que a carta fez, em uma linha: valor com sinal, ou a ação. */
export function cardEffect(c: LuckCard, dice?: number[]): { text: string; tone?: 'pos' | 'neg' } {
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
  }
}

/** A carta sorteada, grande, com fio dourado: um momento de cerimônia. */
export function LuckCardView({ s, draw }: { s: GameState; draw: CardDraw }) {
  const c = R.card(s, draw.number)
  if (!c) return null
  const fx = cardEffect(c, draw.dice)
  return (
    <section key={draw.seq} className={'luck-card ' + (c.kind === 'REVES' ? 'reves' : 'sorte')} aria-live="polite" aria-label={`${KIND[c.kind]} número ${c.number}`}>
      <div className="luck-head"><span className="overline">{KIND[c.kind]}</span><span className="caption">nº {c.number}</span></div>
      <p className="luck-text">{c.text}</p>
      {draw.dice && <div className="luck-dice">{draw.dice.map((f, i) => <DieFace key={i} spec={D6} face={String(f)} small />)}</div>}
      <p className={'luck-fx num ' + (fx.tone ?? '')}>{fx.text}</p>
      {draw.reshuffled && <p className="caption">Todas as cartas já tinham saído: o baralho foi embaralhado de novo.</p>}
    </section>
  )
}

/** Faixa para a mesa: quem tirou qual carta nesta vez. */
export function CardStrip({ s }: { s: GameState }) {
  const d = s.lastCard
  if (!s.config.cardDeck || !d || s.phase !== 'PLAYING' || (s.turnPlayerId && d.playerId !== s.turnPlayerId)) return null
  const c = R.card(s, d.number)
  if (!c) return null
  const fx = cardEffect(c, d.dice)
  return (
    <div className="dice-strip luck-strip" aria-live="polite">
      <span className="caption" style={{ color: 'var(--ink)' }}>
        <span className={c.kind === 'REVES' ? 'neg' : 'pos'} style={{ fontWeight: 600 }}>{KIND[c.kind]}</span> · {nameOf(s, d.playerId)} tirou: {c.text} <span className={'num ' + (fx.tone ?? '')} style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{fx.text}</span>
      </span>
    </div>
  )
}

/** Quantas cartas ainda podem sair antes de embaralhar. */
export function deckLeft(s: GameState) {
  const cards = R.board(s).cards
  const d = s.deck ?? { drawn: [], held: [] }
  return { left: cards.filter((c) => !d.drawn.includes(c.number) && !d.held.includes(c.number)).length, total: cards.length }
}
