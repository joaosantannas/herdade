import { useState } from 'react'
import { useStore } from '../app/store'
import { type BankOp, type Deed, type GameState, type Ownership, activePlayers, nameOf, ownership, ownedBy } from '../game/model'
import * as R from '../game/rules'
import { ICheck, IChevron, IClose, IDoc, IDown, IGavel, IStatement, ISwap, IUp, IBank } from '../ui/icons'
import { Bar, Dot, HoldButton, KeyValue, MoneyInput, TextInput, TopBar, money, signed } from '../ui/kit'
import { pendingApprovalsFor } from './Panel'
import { LuckCardView, deckLeft } from '../ui/LuckCard'

const kindName = { SORTE: 'Sorte', REVES: 'Revés', SORTE_OU_REVES: 'Sorte ou Revés' } as const

/** Texto do pedido + valor que ele move para o jogador (+ recebe, − paga). */
export function describe(s: GameState, op: BankOp): { title: string; detail?: string; value: number | null } {
  const c = s.config
  switch (op.t) {
    case 'salary': return { title: 'Pró-labore', detail: 'Passou pela casa Início', value: c.salary }
    case 'card': {
      const card = R.card(s, op.number)!
      const e = card.effect
      const v = e.t === 'receive' || e.t === 'goToStartAndReceive' ? e.amount : e.t === 'pay' ? -e.amount
        : e.t === 'receiveFromEach' ? e.amount * (activePlayers(s).length - 1) : e.t === 'payEach' ? -e.amount * (activePlayers(s).length - 1)
        : e.t === 'chooseReceive' ? e.amount : e.t === 'choosePay' ? -e.amount : e.t === 'evenOdd' ? (op.evenDice ? e.amount : -e.amount) : null
      const who = op.targetId ? ' · ' + (e.t === 'chooseReceive' ? 'paga: ' : 'recebe: ') + nameOf(s, op.targetId) : ''
      return { title: `${kindName[card.kind]} nº ${card.number}`, detail: card.text + (e.t === 'evenOdd' ? (op.evenDice ? ' · deu par' : ' · deu ímpar') : '') + who, value: v }
    }
    case 'buy': { const d = R.deed(s, op.deedId); return { title: `Comprar ${d.name}`, detail: op.viaFreeBuySpace ? 'Casa Compra livre' : R.group(s, d.groupId).name, value: -d.price } }
    case 'build': {
      const d = R.deed(s, op.deedId); const o = ownership(s, d.id); const next = d.levels?.[(o?.level ?? 0) + 1]
      return { title: `${next ? R.workName(next.name) : 'Obra'} em ${d.name}`, detail: op.viaBuilderSpace ? 'Casa Construtora' : undefined, value: -(next?.buildCost ?? 0) }
    }
    case 'sellBuilding': {
      const d = R.deed(s, op.deedId); const o = ownership(s, d.id); const lvl = o ? d.levels![o.level] : null
      return { title: `Vender ${lvl ? R.workName(lvl.name).toLowerCase() : 'construção'} de ${d.name}`, detail: `${c.buildingBuybackPct}% do custo da obra`, value: Math.floor(((lvl?.buildCost ?? 0) * c.buildingBuybackPct) / 100) }
    }
    case 'mortgage': { const d = R.deed(s, op.deedId); return { title: `Hipoteca da ${d.name}`, detail: `${c.mortgageReceivePct}% de ${money(d.price)} · para quitar: ${money(R.mortgagePayoff(s, d))}`, value: R.mortgageReceive(s, d) } }
    case 'unmortgage': { const d = R.deed(s, op.deedId); return { title: `Quitar hipoteca da ${d.name}`, detail: `${c.mortgagePayoffPct}% de ${money(d.price)}`, value: -R.mortgagePayoff(s, d) } }
    case 'bail': return { title: 'Fiança da Detenção', value: -c.bail }
    case 'mortgageValue': return { title: `Hipoteca de ${op.label.trim() || 'propriedade'}`, detail: `${c.mortgageReceivePct}% de ${money(op.value)} · para quitar: ${money(R.freeMortgagePayoff(s, op.value))}`, value: R.freeMortgageReceive(s, op.value) }
    case 'unmortgageValue': { const m = (s.freeMortgages ?? []).find((x) => x.id === op.mortgageId); return { title: `Quitar hipoteca de ${m?.label ?? 'propriedade'}`, detail: m ? `${c.mortgagePayoffPct}% de ${money(m.value)}` : undefined, value: -(m?.payoff ?? 0) } }
    case 'payBank': return { title: op.reason, detail: 'Pagamento ao banco', value: -op.amount }
    case 'receiveFromBank': return { title: op.reason, detail: 'Recebimento do banco', value: op.amount }
  }
}

function ago(at: number) {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000))
  return s < 60 ? `há ${s} s` : `há ${Math.round(s / 60)} min`
}

/** Operações com o banco (tela que abre pelo botão Banco do painel). */
export function BankScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const [open, setOpen] = useState<string | null>(null)
  /** A carta só aparece aqui se foi tirada depois de abrir a aba. */
  const [seenSeq] = useState(() => s.lastCard?.seq ?? 0)
  const toggle = (id: string) => setOpen(open === id ? null : id)
  const request = (op: BankOp) => { app.dispatch({ t: 'requestBank', op }); setOpen(null); app.say(sentMsg(s, me.isBanker)) }
  const pendingForMe = pendingApprovalsFor(s, app.myId)
  const mine = s.requests.filter((r) => r.playerId === app.myId && r.status === 'PENDING')
  const owned = ownedBy(s, app.myId)
  const cards = R.board(s).cards
  const myMortgages = (s.freeMortgages ?? []).filter((m) => m.playerId === app.myId && m.open)
  /** Hipotecas que já têm pedido de quitação esperando. */
  const busy = new Set(mine.flatMap((r) => (r.op.t === 'unmortgageValue' ? [r.op.mortgageId] : [])))

  return (
    <div className="screen">
      <TopBar title="Banco" right={me.isBanker ? <span className="seal">Você é o banqueiro</span> : undefined} />
      <h1 className="heading" style={{ marginTop: '1.25rem' }}>Operações com o banco</h1>
      <p className="caption">{s.config.sandbox ? 'Mesa de teste: você mesmo aprova seus pedidos.' : me.isBanker ? 'Seus pedidos são aprovados por outro jogador.' : 'Cada pedido vai para o banqueiro aprovar.'}</p>

      {pendingForMe.length > 0 && (
        <button className="alert" style={{ marginTop: '1rem' }} onClick={() => app.go({ name: 'approvals' })}>
          <ICheck color="var(--gold)" />
          <span className="fill" style={{ flex: 1, textAlign: 'left' }}><span className="body" style={{ display: 'block', fontWeight: 500 }}>{pendingForMe.length === 1 ? '1 pedido aguardando sua aprovação' : `${pendingForMe.length} pedidos aguardando sua aprovação`}</span>
            <span className="caption">Toque para conferir</span></span>
          <IChevron />
        </button>
      )}

      {s.auction && <AuctionBox />}

      {me.bankrupt ? <p className="caption" style={{ marginTop: '1rem' }}>Depois da falência você não faz mais operações próprias, só cuida dos pedidos e leilões da mesa.</p> : <>
      <div className="panel" style={{ marginTop: '1rem' }}>
        <OpRow icon={<IDown color="var(--gold)" />} title="Receber pró-labore" sub={`Passou pela casa Início · ${money(s.config.salary)}`} onClick={() => request({ t: 'salary' })} />
        {cards.length > 0 && !s.config.moneyOnly && s.config.cardDeck && (() => { const { left, total } = deckLeft(s); const myTurn = !s.turnPlayerId || s.turnPlayerId === app.myId
          return <OpRow icon={<IDoc color="var(--gold)" />} title="Tirar carta de Sorte ou Revés" sub={myTurn ? (left === 0 ? `Todas as ${total} cartas já saíram: embaralha de novo` : `${left} de ${total} cartas no baralho`) : 'Só na sua vez'} onClick={() => myTurn ? app.dispatch({ t: 'drawCard' }) : app.say('Só dá para tirar carta na sua vez')} /> })()}
        {s.config.cardDeck && s.lastCard && s.lastCard.playerId === app.myId && (s.lastCard.seq > seenSeq || s.lastCard.pending) && <LuckCardView s={s} draw={s.lastCard} />}
        {cards.length > 0 && !s.config.moneyOnly && !s.config.cardDeck && <OpRow icon={<IDoc color="var(--gold)" />} title="Carta de Sorte ou Revés" sub="Escolha a carta que você tirou" expanded={open === 'card'} onClick={() => toggle('card')} />}
        {open === 'card' && <CardPicker onPick={request} />}
        {s.config.moneyOnly && s.config.mortgageEnabled && <OpRow icon={<IBank color="var(--gold)" />} title="Hipotecar" sub={`Recebe ${s.config.mortgageReceivePct}% do valor da propriedade`} expanded={open === 'mvalue'} onClick={() => toggle('mvalue')} />}
        {open === 'mvalue' && <MortgageByValue onSend={(value, label) => request({ t: 'mortgageValue', value, label })} />}
        {s.config.moneyOnly && myMortgages.length > 0 && <OpRow icon={<ICheck color="var(--gold)" />} title="Quitar hipoteca" sub={`Paga ${s.config.mortgagePayoffPct}% do valor`} expanded={open === 'uvalue'} onClick={() => toggle('uvalue')} />}
        {open === 'uvalue' && (
          <div style={pickerStyle}>
            {myMortgages.map((m) => (
              <button key={m.id} style={pickRow} disabled={busy.has(m.id)} onClick={() => request({ t: 'unmortgageValue', mortgageId: m.id })}>
                <span style={{ flex: 1 }}>{m.label} · valor {money(m.value)}{busy.has(m.id) ? ' · pedido enviado' : ''}</span>
                <span className="num neg" style={{ fontWeight: 600 }}>{signed(-m.payoff)}</span>
              </button>
            ))}
          </div>
        )}
        {!s.config.moneyOnly && s.config.mortgageEnabled && <OpRow icon={<IBank color="var(--gold)" />} title="Hipotecar" sub={`Recebe ${s.config.mortgageReceivePct}% do preço`} expanded={open === 'mortgage'} onClick={() => toggle('mortgage')} />}
        {open === 'mortgage' && <DeedPicker options={owned.filter((o) => !o.mortgaged && o.level === 0)} onPick={(id) => request({ t: 'mortgage', deedId: id })} />}
        {!s.config.moneyOnly && s.config.mortgageEnabled && owned.some((o) => o.mortgaged) && <OpRow icon={<ICheck color="var(--gold)" />} title="Quitar hipoteca" sub={`Paga ${s.config.mortgagePayoffPct}% do preço`} expanded={open === 'unmortgage'} onClick={() => toggle('unmortgage')} />}
        {open === 'unmortgage' && <DeedPicker options={owned.filter((o) => o.mortgaged)} onPick={(id) => request({ t: 'unmortgage', deedId: id })} />}
        <OpRow icon={<IStatement color="var(--gold)" />} title="Pagar ou receber outro valor" sub="Impostos, taxas e cartas sem cadastro" expanded={open === 'other'} onClick={() => toggle('other')} />
        {open === 'other' && <OtherValue onSend={(pay, amount, reason) => request(pay ? { t: 'payBank', amount, reason } : { t: 'receiveFromBank', amount, reason })} />}
        {me.isBanker && s.config.auctionEnabled && !s.auction && <OpRow icon={<IGavel color="var(--gold)" />} title={s.config.moneyOnly ? 'Abrir leilão' : 'Leiloar propriedade'} sub={s.config.moneyOnly ? 'Diga o que vai a leilão e o lance mínimo' : 'Para propriedade recusada na compra'} expanded={open === 'auction'} onClick={() => toggle('auction')} />}
        {open === 'auction' && s.config.moneyOnly && <FreeAuction onStart={(label, minBid) => { app.dispatch({ t: 'startAuction', label, minBid }); setOpen(null) }} />}
        {open === 'auction' && !s.config.moneyOnly && <BuyPicker auction onPick={(id) => { app.dispatch({ t: 'startAuction', deedId: id }); setOpen(null) }} />}
      </div>
      </>}

      {mine.length > 0 && (
        <section style={{ marginTop: '1.5rem' }}>
          <div className="overline" style={{ marginBottom: '0.5rem' }}>Seus pedidos aguardando</div>
          <div className="panel">
            {mine.map((r) => { const d = describe(s, r.op); return (
              <div key={r.id} className="row">
                <span className="fill"><span className="body" style={{ display: 'block' }}>{d.title}</span><span className="caption">Aguardando aprovação</span></span>
                {d.value != null && <span className={'body num ' + (d.value >= 0 ? 'pos' : 'neg')} style={{ fontWeight: 500 }}>{signed(d.value)}</span>}
              </div>) })}
          </div>
        </section>
      )}
    </div>
  )
}

function OpRow({ icon, title, sub, expanded, onClick }: { icon: React.ReactNode; title: string; sub: string; expanded?: boolean; onClick: () => void }) {
  return (
    <button className="row" onClick={onClick} aria-expanded={expanded}>
      {icon}
      <span className="fill"><span className="body" style={{ display: 'block', fontWeight: 500 }}>{title}</span><span className="caption">{sub}</span></span>
      {expanded ? <IDown size={18} color="#8E978F" /> : <IChevron />}
    </button>
  )
}

const pickerStyle: React.CSSProperties = { background: 'var(--surface-sunken)', borderBottom: '1px solid var(--line)', padding: '0.25rem 0' }
const pickRow: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '0.75rem', width: '100%', padding: '0.625rem 1rem', background: 'none', border: 0, color: 'var(--ink)', textAlign: 'left', fontSize: '0.8125rem' }

function CardPicker({ onPick }: { onPick: (op: BankOp) => void }) {
  const app = useStore()
  const s = app.state!
  const [evenOdd, setEvenOdd] = useState<number | null>(null)
  return (
    <div style={pickerStyle}>
      {R.board(s).cards.map((c) => {
        const d = describe(s, { t: 'card', number: c.number, evenDice: true })
        return (
          <div key={c.number}>
            <button style={pickRow} onClick={() => (c.effect.t === 'evenOdd' || c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay' ? setEvenOdd(c.number) : onPick({ t: 'card', number: c.number }))}>
              <span style={{ flex: 1 }}>{kindName[c.kind]} nº {c.number} · {c.text}</span>
              {c.effect.t !== 'evenOdd' && d.value != null && <span className={'num ' + (d.value >= 0 ? 'pos' : 'neg')} style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{signed(d.value)}</span>}
            </button>
            {evenOdd === c.number && (c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay') && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', padding: '0.375rem 1rem' }}>
                <span className="caption" style={{ width: '100%' }}>{c.effect.t === 'chooseReceive' ? 'Quem paga a você?' : 'Quem recebe de você?'}</span>
                {activePlayers(s).filter((p) => p.id !== app.myId).map((p) => <button key={p.id} className="btn-secondary" style={{ height: '2.75rem', width: 'auto', padding: '0 1rem' }} onClick={() => onPick({ t: 'card', number: c.number, targetId: p.id })}>{p.name}</button>)}
              </div>
            )}
            {evenOdd === c.number && c.effect.t === 'evenOdd' && (
              <div style={{ display: 'flex', gap: '0.5rem', padding: '0.375rem 1rem' }}>
                <button className="btn-gold" onClick={() => onPick({ t: 'card', number: c.number, evenDice: true })}>Deu par</button>
                <button className="btn-secondary" style={{ height: '2.75rem' }} onClick={() => onPick({ t: 'card', number: c.number, evenDice: false })}>Deu ímpar</button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function BuyPicker({ onPick, auction }: { onPick: (deedId: string, viaFreeBuy: boolean) => void; auction?: boolean }) {
  const app = useStore()
  const s = app.state!
  const [free, setFree] = useState(false)
  const list = R.board(s).deeds.filter((d) => !ownership(s, d.id)).sort((a, b) => a.position - b.position)
  const props = list.filter((d) => d.kind !== 'COMPANY')
  const companies = list.filter((d) => d.kind === 'COMPANY')
  return (
    <div style={pickerStyle}>
      {!auction && (
        <label style={{ ...pickRow, cursor: 'pointer' }}>
          <span style={{ flex: 1 }}>Caí na casa Compra livre</span>
          <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} style={{ accentColor: 'var(--gold)', width: '1.125rem', height: '1.125rem' }} />
        </label>
      )}
      {list.length === 0 && <p className="caption" style={{ padding: '0.5rem 1rem' }}>Não há propriedades livres.</p>}
      {[['Propriedades', props], ['Companhias', companies]].map(([title, items]) => (items as typeof list).length > 0 && (
        <div key={title as string}>
          <div className="overline" style={{ padding: '0.75rem 1rem 0.25rem' }}>{title as string}</div>
          {(items as typeof list).map((d) => (
            <button key={d.id} style={pickRow} onClick={() => onPick(d.id, free)}>
              <Dot color={R.group(s, d.groupId).color} /><span style={{ flex: 1 }}>{d.name}</span><span className="num" style={{ fontWeight: 600 }}>{money(d.price)}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

function DeedPicker({ options, onPick }: { options: Ownership[]; onPick: (deedId: string) => void }) {
  const app = useStore()
  const s = app.state!
  return (
    <div style={pickerStyle}>
      {options.length === 0 && <p className="caption" style={{ padding: '0.5rem 1rem' }}>Nenhuma propriedade disponível para isso.</p>}
      {[...options].sort((a, b) => R.deed(s, a.deedId).position - R.deed(s, b.deedId).position).map((o) => {
        const d = R.deed(s, o.deedId)
        return (
          <button key={o.deedId} style={pickRow} onClick={() => onPick(d.id)}>
            <Dot color={R.group(s, d.groupId).color} />
            <span style={{ flex: 1 }}>{d.name}{o.ownerId !== app.myId ? ` · ${nameOf(s, o.ownerId)}` : ''}{o.level > 0 ? ` · ${d.levels![o.level].name}` : ''}</span>
            <span className="caption num">{money(d.price)}</span>
          </button>
        )
      })}
    </div>
  )
}

function OtherValue({ onSend }: { onSend: (pay: boolean, amount: number, reason: string) => void }) {
  const [pay, setPay] = useState(true)
  const [amount, setAmount] = useState(0)
  const [reason, setReason] = useState('')
  return (
    <div style={{ ...pickerStyle, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button className={'chip' + (pay ? ' sel' : '')} onClick={() => setPay(true)}>Pagar ao banco</button>
        <button className={'chip' + (!pay ? ' sel' : '')} onClick={() => setPay(false)}>Receber do banco</button>
      </div>
      <MoneyInput label="Valor" value={amount} onChange={setAmount} />
      <TextInput label="Motivo" value={reason} onChange={(v) => setReason(v.slice(0, 60))} />
      <button className="btn-gold" disabled={amount <= 0} onClick={() => onSend(pay, amount, reason.trim() || (pay ? 'Pagamento ao banco' : 'Recebimento do banco'))}>Enviar pedido</button>
    </div>
  )
}

function MortgageByValue({ onSend }: { onSend: (value: number, label: string) => void }) {
  const app = useStore()
  const c = app.state!.config
  const [value, setValue] = useState(0)
  const [label, setLabel] = useState('')
  return (
    <div style={{ ...pickerStyle, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
      <TextInput label="Qual propriedade" value={label} onChange={(v) => setLabel(v.slice(0, 40))} />
      <MoneyInput label="Valor da propriedade (escritura)" value={value} onChange={setValue} />
      {value > 0 && <div className="caption">Você recebe {money(R.freeMortgageReceive(app.state!, value))} ({c.mortgageReceivePct}%). Para quitar: {money(R.freeMortgagePayoff(app.state!, value))} ({c.mortgagePayoffPct}%).</div>}
      <button className="btn-gold" disabled={value <= 0} onClick={() => onSend(value, label)}>Enviar pedido</button>
    </div>
  )
}

function FreeAuction({ onStart }: { onStart: (label: string, minBid: number) => void }) {
  const [label, setLabel] = useState('')
  const [minBid, setMinBid] = useState(0)
  return (
    <div style={{ ...pickerStyle, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
      <TextInput label="O que vai a leilão" value={label} onChange={(v) => setLabel(v.slice(0, 40))} />
      <MoneyInput label="Lance mínimo (opcional)" value={minBid} onChange={setMinBid} />
      <button className="btn-gold" disabled={!label.trim()} onClick={() => onStart(label.trim(), minBid)}>Abrir leilão</button>
    </div>
  )
}

function AuctionBox() {
  const app = useStore()
  const s = app.state!
  const a = s.auction!
  const me = s.players.find((p) => p.id === app.myId)!
  const d = a.deedId ? R.deed(s, a.deedId) : null
  const [bid, setBid] = useState(Math.max(a.highestBid + 10_000, a.minBid ?? 0))
  return (
    <div className="panel gold" style={{ marginTop: '1rem', padding: '1rem' }}>
      <div className="overline" style={{ color: 'var(--gold)' }}>Leilão aberto</div>
      <div className="title" style={{ marginTop: '0.25rem' }}>{R.auctionName(s, a)}</div>
      <div className="caption">{d ? `Preço de tabela ${money(d.price)}` : a.minBid ? `Lance mínimo ${money(a.minBid)}` : 'Sem lance mínimo'} · lance atual {money(a.highestBid)}{a.highestBidderId ? ` de ${nameOf(s, a.highestBidderId)}` : ''}</div>
      <div style={{ marginTop: '0.625rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}><MoneyInput label="Seu lance" value={bid} onChange={setBid} /></div>
        <button className="btn-gold sm" style={{ height: '3rem' }} onClick={() => app.dispatch({ t: 'bid', amount: bid })}>Dar lance</button>
      </div>
      {me.isBanker && <button className="link" style={{ marginTop: '0.625rem' }} onClick={() => app.dispatch({ t: 'closeAuction' })}>Encerrar leilão</button>}
    </div>
  )
}

/** 6 · Aprovação do banqueiro */
export function ApprovalsScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const pending = pendingApprovalsFor(s, app.myId)
  return (
    <div className="screen">
      <TopBar title="Aprovação do banqueiro" right={<span className="seal">Banco</span>} />
      <div className="overline" style={{ marginTop: '1.5rem' }}>{me.isBanker ? 'Você é o banqueiro' : 'Pedidos do banqueiro'}</div>
      <h1 className="h1" style={{ marginTop: '0.25rem' }}>Pedidos aguardando</h1>
      <p className="lead">Confira na mesa antes de aprovar. Cada pedido aprovado aparece no feed de todos.</p>
      {pending.length === 0 && <p className="caption" style={{ marginTop: '1.5rem' }}>Nenhum pedido agora.</p>}
      <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {pending.map((r) => {
          const d = describe(s, r.op)
          return (
            <div key={r.id} className="panel" style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="caption">{nameOf(s, r.playerId)} · {ago(r.createdAt)}</span>
                {d.value != null && <span className={'num ' + (d.value >= 0 ? 'pos' : 'neg')} style={{ fontSize: '1.0625rem', fontWeight: 600 }}>{signed(d.value)}</span>}
              </div>
              <div className="title" style={{ marginTop: '0.375rem' }}>{d.title}</div>
              {d.detail && <div className="caption" style={{ marginTop: 2 }}>{d.detail}</div>}
              <div style={{ marginTop: '0.875rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <button className="btn-secondary" style={{ height: '2.75rem' }} onClick={() => app.dispatch({ t: 'decideRequest', requestId: r.id, approve: false })}>Recusar</button>
                <button className="btn-gold soft" style={{ height: '2.75rem' }} onClick={() => app.dispatch({ t: 'decideRequest', requestId: r.id, approve: true })}>Aprovar</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** 11 · Construir */
export function BuildScreen({ deedId }: { deedId?: string }) {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const props = ownedBy(s, app.myId).map((o) => R.deed(s, o.deedId)).filter((d) => d.kind === 'PROPERTY').sort((a, b) => a.position - b.position)
  const firstBuildable = props.find((d) => !R.whyCannotBuild(s, app.myId, d.id)) ?? props[0]
  const [sel, setSel] = useState<string | undefined>(deedId ?? firstBuildable?.id)
  const [builder, setBuilder] = useState(false)
  const d = props.find((x) => x.id === sel)
  const hl = R.housesLeft(s), htl = R.hotelsLeft(s)
  const stock = hl == null && htl == null ? 'Estoque do banco: sem limite' : `Estoque do banco: ${hl} casas · ${htl} hotéis`
  if (!d) return (
    <div className="screen">
      <TopBar title="Construtora" />
      <h1 className="heading" style={{ marginTop: '1.25rem' }}>Construtora</h1>
      <p className="caption">{R.board(s).deeds.some((x) => x.levels?.some((l) => l.kind === 'SHOPPING')) ? 'Casas, hotéis e shoppings nas suas propriedades.' : 'Casas e hotéis nas suas propriedades.'}</p>
      <div className="overline" style={{ marginTop: '1.5rem' }}>{stock}</div>
      <p className="body" style={{ marginTop: '0.75rem' }}>Você ainda não tem propriedades para construir.</p>
      <button className="btn-secondary" style={{ marginTop: '1rem' }} onClick={() => app.replace({ name: 'realty' })}>Ir para a Imobiliária</button>
    </div>
  )
  const g = R.group(s, d.groupId)
  const inGroup = R.deedsInGroup(s, g.id)
  const o = ownership(s, d.id)!
  const full = R.ownsFullGroup(s, app.myId, g.id)
  const next = d.levels![o.level + 1]
  const why = R.whyCannotBuild(s, app.myId, d.id)
  const blocked = why
  return (
    <div className="screen">
      <TopBar title="Construtora" />
      <div className="overline" style={{ marginTop: '1.5rem' }}>{stock}</div>

      <div className="panel" style={{ marginTop: '0.75rem', padding: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <Bar color={g.color} />
          <span className="title">Grupo {g.name.toLowerCase()}</span>
        </div>
        <p className="caption" style={{ marginTop: '0.25rem' }}>{full ? 'Você tem o grupo completo e pode construir.' : s.config.requireFullGroupToBuild ? 'Complete o grupo para construir.' : 'Nesta partida não é preciso ter o grupo completo.'}</p>
        <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: `repeat(${inGroup.length}, minmax(0, 1fr))`, gap: '0.5rem' }}>
          {inGroup.map((x) => {
            const ox = ownership(s, x.id)
            const mineX = ox?.ownerId === app.myId
            return (
              <button key={x.id} className={'choice' + (x.id === d.id ? ' sel' : '')} disabled={!mineX} onClick={() => setSel(x.id)} style={{ padding: '0.625rem 0.5rem', opacity: mineX ? 1 : 0.5 }}>
                {x.name}<small>{mineX ? x.levels![ox!.level].name : ox ? nameOf(s, ox.ownerId) : 'Livre'}</small>
              </button>
            )
          })}
        </div>
      </div>
      {props.length > inGroup.filter((x) => ownership(s, x.id)?.ownerId === app.myId).length && (
        <div style={{ marginTop: '0.625rem', display: 'flex', gap: '0.5rem', overflowX: 'auto' }}>
          {props.filter((x) => x.groupId !== g.id).map((x) => <button key={x.id} className="chip" onClick={() => setSel(x.id)}><Dot color={R.group(s, x.groupId).color} /> {x.name}</button>)}
        </div>
      )}

      <div className="overline" style={{ marginTop: '1.5rem' }}>Níveis da {d.name}</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        {d.levels!.map((l, i) => (
          <div key={l.name} className={'row' + (i === o.level + 1 ? ' selected' : '')}>
            <span className="monogram" style={{ width: '1.625rem', height: '1.625rem', fontSize: '0.8125rem', fontFamily: 'var(--sans)', borderColor: i <= o.level ? 'var(--gold)' : 'var(--line)', color: i <= o.level ? 'var(--gold)' : 'var(--ink-muted)' }}>{i <= o.level ? '✓' : i}</span>
            <span className="fill body">{l.name} {i === o.level && <span className="caption">· atual</span>}{i === o.level + 1 && <span className="caption" style={{ color: 'var(--gold)' }}>· próxima</span>}</span>
            <span className="body num">{money(l.rent)}</span>
          </div>
        ))}
      </div>
      <p className="caption" style={{ marginTop: '0.375rem' }}>Valores de aluguel em cada nível</p>

      {next ? (
        <>
          <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <KeyValue k="Custo da obra" v={money(next.buildCost)} />
            <KeyValue k="Seu saldo depois" v={money(me.balance - next.buildCost)} strong />
          </div>
          <label style={{ marginTop: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.8125rem' }}>
            <input type="checkbox" checked={builder} onChange={(e) => setBuilder(e.target.checked)} style={{ accentColor: 'var(--gold)', width: '1.125rem', height: '1.125rem' }} />
            Caí na casa Construtora
          </label>
          {next.kind === 'HOTEL' && d.levels![o.level].kind === 'HOUSE' && R.housesIn(s, o) > 1 && <p className="caption" style={{ marginTop: '0.625rem' }}>O hotel entra no lugar das {R.housesIn(s, o)} casas, que voltam ao estoque do banco.</p>}
          {blocked && <p className="caption neg" style={{ marginTop: '0.625rem' }}>{why}</p>}
          <div className="grow" style={{ minHeight: '1.25rem' }} />
          <button className="btn-primary" disabled={!!blocked} onClick={() => { app.dispatch({ t: 'requestBank', op: { t: 'build', deedId: d.id, viaBuilderSpace: builder } }); app.say(sentMsg(s, me.isBanker)) }}>
            Construir {R.workName(next.name).toLowerCase()} · {money(next.buildCost)}
          </button>
          <p className="caption center" style={{ marginTop: '0.5rem' }}>O banqueiro aprova antes de a obra valer.</p>
        </>
      ) : <p className="caption" style={{ marginTop: '1.25rem' }}>Nível máximo.</p>}
      <SellBuildings />
    </div>
  )
}

/** Confirmação de compra (no molde da tela 4 · Pagar). */
/** Aluguéis e custos impressos no título, dentro da área colorida da tela de compra. */
function DeedFacts({ s, d, ink }: { s: GameState; d: Deed; ink: string }) {
  const rows: [string, string][] = []
  if (d.levels) {
    d.levels.forEach((l, i) => rows.push([i === 0 ? 'Aluguel do terreno' : `Com ${l.name === 'Casa' ? '1 casa' : l.name.toLowerCase()}`, money(l.rent)]))
    if (d.levels[1]) rows.push(['Custo de cada obra', money(d.levels[1].buildCost)])
  }
  if (d.diceMultipliers) d.diceMultipliers.forEach((m, i) => rows.push([d.diceMultipliers!.length > 1 ? `Com ${i + 1} ${i === 0 ? 'companhia' : 'companhias'}` : 'Aluguel', `dados × ${money(m)}`]))
  if (d.railroadRents) d.railroadRents.forEach((m, i) => rows.push([`Com ${i + 1} ${i === 0 ? 'ferrovia' : 'ferrovias'}`, money(m)]))
  if (s.config.mortgageEnabled) rows.push([`Hipoteca (recebe ${s.config.mortgageReceivePct}%)`, money(R.mortgageReceive(s, d))])
  if (!rows.length) return null
  return (
    <dl className="deed-facts" style={{ color: ink, borderColor: ink }}>
      {rows.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>
      ))}
    </dl>
  )
}

export function BuyConfirmScreen({ deedId, free }: { deedId: string; free: boolean }) {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const d = R.deed(s, deedId)
  const g = R.group(s, d.groupId)
  const inGroup = R.deedsInGroup(s, g.id)
  const mineInGroup = inGroup.filter((x) => ownership(s, x.id)?.ownerId === app.myId).length
  const taken = ownership(s, deedId)
  const after = me.balance - d.price
  const ink = inkOn(g.color)
  const completes = d.kind === 'PROPERTY' && mineInGroup + 1 === inGroup.length
  const confirm = () => {
    app.dispatch({ t: 'requestBank', op: { t: 'buy', deedId, viaFreeBuySpace: free } })
    app.back()
    app.say(sentMsg(s, me.isBanker))
  }
  return (
    <div className="screen">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="overline">Compra de propriedade</div>
        <button className="iconbtn" aria-label="Fechar" onClick={() => app.back()}><IClose size={18} /></button>
      </header>

      <div style={{ marginTop: '1.5rem', minHeight: '13.25rem', background: g.color, color: ink, borderRadius: 14, border: '1px solid var(--hairline-gold)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ height: '0.5rem', background: 'var(--gold)' }} />
        <div style={{ flex: 1, padding: '1rem 1.375rem 1.375rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="overline" style={{ color: ink }}>Título de propriedade</span>
            <div className="monogram" style={{ width: '1.875rem', height: '1.875rem', fontSize: '1.0625rem', borderColor: ink, color: ink }}>H</div>
          </div>
          <DeedFacts s={s} d={d} ink={ink} />
          <div>
            <div style={{ fontFamily: 'var(--display)', fontSize: '2.125rem', lineHeight: '38px' }}>{d.name}</div>
            <div style={{ marginTop: '0.25rem', fontSize: '0.8125rem', fontWeight: 500 }}>{d.kind === 'COMPANY' ? 'Companhia' : `Grupo ${g.name.toLowerCase()} · ${inGroup.length} propriedades`}</div>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: '1.75rem', padding: '1.125rem 1rem' }}>
        <div className="caption">Pagamento ao <span style={{ color: 'var(--ink)', fontWeight: 600 }}>Banco</span></div>
        <div className="balance-md" style={{ marginTop: '0.25rem' }}>{money(d.price)}</div>
        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {free && <KeyValue k="Motivo" v="Casa Compra livre" />}
          <KeyValue k="Saldo atual" v={money(me.balance)} />
          <KeyValue k="Saldo após comprar" v={after >= 0 ? money(after) : 'insuficiente'} strong />
        </div>
      </div>
      {completes && <p className="caption" style={{ marginTop: '0.75rem', color: 'var(--gold)' }}>Com esta compra você completa o grupo {g.name.toLowerCase()} e pode construir.</p>}
      {after < 0 && <p className="caption neg" style={{ marginTop: '0.75rem' }}>Seu saldo não cobre o preço. Hipoteque ou negocie antes de comprar.</p>}
      {taken && <p className="caption neg" style={{ marginTop: '0.75rem' }}>Esta propriedade já tem dono: {nameOf(s, taken.ownerId)}.</p>}

      <div className="grow" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', minHeight: '10rem', paddingTop: '2rem' }}>
        {after >= 0 && !taken ? (
          <>
            <HoldButton label={`Segure para confirmar a compra de ${d.name} por ${money(d.price)}`} onConfirm={confirm} />
            <div className="body" style={{ fontWeight: 500 }}>Segure para confirmar</div>
            <div className="caption">{s.config.sandbox ? 'Na mesa de teste, você mesmo aprova' : me.isBanker ? 'Outro jogador aprova' : 'O banqueiro aprova'} antes de a compra valer.</div>
          </>
        ) : null}
      </div>
      <button className="btn-secondary" onClick={() => app.back()}>Cancelar</button>
    </div>
  )
}

/** Texto claro ou escuro, o que tiver mais contraste com a cor do grupo. */
export function inkOn(hex: string) {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const L = lum(hex)
  const dark = (L + 0.05) / (lum('#0E1512') + 0.05)
  const light = (lum('#F2EDE3') + 0.05) / (L + 0.05)
  return dark >= light ? '#0E1512' : '#F2EDE3'
}

function sentMsg(s: GameState, isBanker: boolean) {
  if (s.config.sandbox) return 'Pedido enviado. Aprove em “pedidos aguardando sua aprovação”'
  return isBanker ? 'Pedido enviado para outro jogador aprovar' : 'Pedido enviado ao banqueiro'
}

/** Imobiliária: compra de imóveis. */
export function RealtyScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const [cl, setCl] = useState(false)
  return (
    <div className="screen">
      <TopBar title="Imobiliária" />
      <h1 className="heading" style={{ marginTop: '1.25rem' }}>Imobiliária</h1>
      <p className="caption">Escolha o imóvel que você vai comprar. {me.isBanker ? (s.config.sandbox ? 'Na mesa de teste, você mesmo aprova.' : 'Outro jogador aprova a compra.') : 'O banqueiro aprova a compra.'}</p>
      {me.compraLivre > 0 && (
        <div className="panel gold" style={{ marginTop: '1rem', color: 'var(--ink)' }}>
          <OpRow icon={<ISwap color="var(--gold)" />} title={`Usar cartão Compra livre${me.compraLivre > 1 ? ` · ${me.compraLivre}` : ''}`} sub="Compre uma propriedade sem construções de outro jogador" expanded={cl} onClick={() => setCl(!cl)} />
          {cl && <DeedPicker options={s.ownerships.filter((o) => o.ownerId !== app.myId && o.level === 0)} onPick={(id) => { app.dispatch({ t: 'useCompraLivre', deedId: id }); setCl(false) }} />}
        </div>
      )}
      <div className="panel" style={{ marginTop: '1rem', overflow: 'hidden' }}>
        <BuyPicker onPick={(id, free) => app.go({ name: 'buyConfirm', deedId: id, free })} />
      </div>
    </div>
  )
}

/** Construtora: venda de construções (a obra nova fica na tela Construir, acima). */
function SellBuildings() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const built = ownedBy(s, app.myId).filter((o) => o.level > 0)
  const [open, setOpen] = useState(false)
  if (!built.length) return null
  return (
    <div className="panel" style={{ marginTop: '1.5rem' }}>
      <OpRow icon={<IUp color="var(--gold)" />} title="Vender construção" sub={`O banco paga ${s.config.buildingBuybackPct}% do custo`} expanded={open} onClick={() => setOpen(!open)} />
      {open && <DeedPicker options={built} onPick={(id) => { const why = R.whyCannotSell(s, app.myId, id); if (why) { app.say(why); return } app.dispatch({ t: 'requestBank', op: { t: 'sellBuilding', deedId: id } }); setOpen(false); app.say(sentMsg(s, me.isBanker)) }} />}
    </div>
  )
}
