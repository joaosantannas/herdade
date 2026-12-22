import { useState } from 'react'
import { useDesk } from '../app/media'
import { useStore } from '../app/store'
import { nfcSupported } from '../device/nfc'
import { type GameState, type MortgageChoice, type Offer, activePlayers, nameOf, offerIsEmpty, ownership, ownedBy, promissoriesFor } from '../game/model'
import * as R from '../game/rules'
import { IChevron, IClose, ISwap } from '../ui/icons'
import { Bar, Dot, KeyValue, MoneyInput, TopBar, money, playerColor } from '../ui/kit'
import { CloseDealBox } from './Panel'

function offerItems(s: GameState, o: Offer) {
  const items: { key: string; title: string; sub: string; value: string; color?: string }[] = []
  for (const id of o.deedIds) {
    const d = R.deed(s, id)
    const g = R.group(s, d.groupId)
    items.push({ key: id, title: d.name, sub: (d.kind === 'PROPERTY' ? `Propriedade · grupo ${g.name.toLowerCase()}` : 'Companhia') + (ownership(s, id)?.mortgaged ? ' · hipotecada' : ''), value: money(d.price), color: g.color })
  }
  if (o.habeasCorpus > 0) items.push({ key: 'hc', title: 'Habeas Corpus', sub: o.habeasCorpus > 1 ? `${o.habeasCorpus} cartões` : 'Cartão', value: '' })
  if (o.cash > 0) items.push({ key: 'cash', title: 'Dinheiro', sub: '', value: money(o.cash) })
  return items
}

function OfferList({ s, title, o }: { s: GameState; title: string; o: Offer }) {
  const items = offerItems(s, o)
  return (
    <div style={{ marginTop: 12 }}>
      <div className="overline">{title}</div>
      {items.length === 0 ? <p className="caption" style={{ marginTop: 4 }}>Nada</p> : items.map((it) => (
        <div key={it.key} className="op-line" style={{ cursor: 'default' }}>
          {it.color ? <Bar color={it.color} /> : <span style={{ width: 4 }} />}
          <span style={{ flex: 1, minWidth: 0 }}><span className="body" style={{ display: 'block' }}>{it.title}</span>{it.sub && <span className="caption">{it.sub}</span>}</span>
          <span className="body num">{it.value}</span>
        </div>
      ))}
    </div>
  )
}

function MortgageChoiceRow({ s, deedId, choice, dealCash, onChange }: { s: GameState; deedId: string; choice: MortgageChoice; dealCash: number; onChange: (c: MortgageChoice) => void }) {
  const d = R.deed(s, deedId)
  const fee = Math.floor(((dealCash > 0 ? dealCash : d.price) * s.config.keepMortgageFeePermille) / 1000)
  return (
    <div style={{ marginTop: 12 }}>
      <div className="caption" style={{ color: 'var(--ink)' }}>{d.name} está hipotecada</div>
      <div style={{ marginTop: 6, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className={'choice' + (choice === 'KEEP' ? ' sel' : '')} style={{ padding: 10 }} onClick={() => onChange('KEEP')}>Manter dívida<small>taxa {money(fee)}</small></button>
        <button className={'choice' + (choice === 'PAY_OFF' ? ' sel' : '')} style={{ padding: 10 }} onClick={() => onChange('PAY_OFF')}>Quitar agora<small>{money(R.mortgagePayoff(s, d))}</small></button>
      </div>
    </div>
  )
}

/** Lista de negócios (propostas recebidas, enviadas e promissórias). */
export function DealsScreen() {
  const app = useStore()
  const s = app.state!
  const incoming = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId)
  const outgoing = s.proposals.filter((p) => p.status === 'OPEN' && p.fromId === app.myId)
  const toClose = s.proposals.filter((p) => p.status === 'AWAITING_TAP' && p.fromId === app.myId)
  const toTap = s.proposals.filter((p) => p.status === 'AWAITING_TAP' && p.toId === app.myId)
  const proms = promissoriesFor(s, app.myId)
  const empty = !incoming.length && !outgoing.length && !toClose.length && !toTap.length && !proms.length
  return (
    <div className="screen">
      <TopBar title="Mesa de negociação" />
      <h1 className="heading" style={{ marginTop: 24 }}>Negócios</h1>
      <p className="caption">Propriedades, dinheiro e cartões de Habeas Corpus, a qualquer momento da partida.</p>
      <button className="btn-primary" style={{ marginTop: 20 }} onClick={() => app.go({ name: 'newDeal' })}>Nova proposta</button>

      {toClose.map((p) => <div key={p.id} style={{ marginTop: 16 }}><CloseDealBox s={s} p={p} /></div>)}
      {toTap.map((p) => (
        <div key={p.id} className="alert" style={{ marginTop: 16, cursor: 'default' }}>
          <span style={{ flex: 1 }}><span className="body" style={{ display: 'block', fontWeight: 500 }}>Você aceitou a proposta de {nameOf(s, p.fromId)}</span>
            <span className="caption">{nfcSupported() || Object.values(s.cards).includes(app.myId) ? `Encoste o seu cartão no celular de ${nameOf(s, p.fromId)} para fechar.` : `${nameOf(s, p.fromId)} fecha o negócio no celular dele.`}</span></span>
        </div>
      ))}

      {incoming.length > 0 && <section style={{ marginTop: 24 }}><div className="overline">Para você</div>{incoming.map((p) => <Incoming key={p.id} id={p.id} />)}</section>}

      {proms.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div className="overline">Promissórias propostas a você</div>
          {proms.map((p) => (
            <div key={p.id} className="panel" style={{ marginTop: 8, padding: 16 }}>
              <div className="body" style={{ fontWeight: 500 }}>{nameOf(s, p.debtorId)} promete pagar {money(p.amount)}{p.creditorId === 'bank' ? ' ao banco' : ''}</div>
              <div className="caption">Até a rodada {p.dueRound}, sem juros. Substitui a dívida com {p.creditorId === 'bank' ? 'o banco' : 'você'}.</div>
              <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="btn-secondary" style={{ height: 44 }} onClick={() => app.dispatch({ t: 'respondPromissory', promissoryId: p.id, accept: false })}>Recusar</button>
                <button className="btn-gold" onClick={() => app.dispatch({ t: 'respondPromissory', promissoryId: p.id, accept: true })}>Aceitar</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {outgoing.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div className="overline">Suas propostas</div>
          {outgoing.map((p) => (
            <div key={p.id} className="panel" style={{ marginTop: 8, padding: 16 }}>
              <div className="caption">Para {nameOf(s, p.toId)} · aguardando resposta</div>
              <OfferList s={s} title="Você oferece" o={p.give} />
              <OfferList s={s} title="Você recebe" o={p.take} />
              <button className="link" style={{ marginTop: 12 }} onClick={() => app.dispatch({ t: 'cancelProposal', proposalId: p.id })}>Cancelar proposta</button>
            </div>
          ))}
        </section>
      )}
      {empty && <p className="caption" style={{ marginTop: 20 }}>Nenhuma proposta em aberto.</p>}
    </div>
  )
}

export function Incoming({ id }: { id: string }) {
  const app = useStore()
  const s = app.state!
  const p = s.proposals.find((x) => x.id === id)!
  const [choices, setChoices] = useState<Record<string, MortgageChoice>>({})
  const mortgaged = p.give.deedIds.filter((d) => ownership(s, d)?.mortgaged)
  return (
    <div className="panel gold" style={{ marginTop: 8, padding: 16, color: 'var(--ink)' }}>
      <div className="caption">De {nameOf(s, p.fromId)}{p.counterOf ? ' · contraproposta' : ''}</div>
      <OfferList s={s} title="Você recebe" o={p.give} />
      <OfferList s={s} title="Você entrega" o={p.take} />
      {mortgaged.map((d) => <MortgageChoiceRow key={d} s={s} deedId={d} choice={choices[d] ?? 'KEEP'} dealCash={p.give.cash + p.take.cash} onChange={(c) => setChoices({ ...choices, [d]: c })} />)}
      <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className="btn-secondary" style={{ height: 44 }} onClick={() => app.dispatch({ t: 'respondProposal', proposalId: p.id, accept: false })}>Recusar</button>
        <button className="btn-secondary" style={{ height: 44 }} onClick={() => app.go({ name: 'newDeal', toId: p.fromId, counterOf: p.id })}>Contrapropor</button>
      </div>
      <button className="btn-primary" style={{ marginTop: 8 }} onClick={() => app.dispatch({ t: 'respondProposal', proposalId: p.id, accept: true, mortgageChoices: choices })}>Aceitar negócio</button>
    </div>
  )
}

/** 7 · Mesa de negociação (nova proposta / contraproposta) */
export function NewDealScreen({ toId: initialTo, counterOf }: { toId?: string; counterOf?: string }) {
  const app = useStore()
  const desk = useDesk()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const original = counterOf ? s.proposals.find((p) => p.id === counterOf) : undefined
  const [toId, setToId] = useState<string | undefined>(initialTo ?? original?.fromId)
  // Na contraproposta os lados se invertem: o que me ofereceram vira o que eu peço.
  const [give, setGive] = useState<Offer>(original ? { ...original.take } : { cash: 0, deedIds: [], habeasCorpus: 0 })
  const [take, setTake] = useState<Offer>(original ? { ...original.give } : { cash: 0, deedIds: [], habeasCorpus: 0 })
  const [adding, setAdding] = useState<null | 'give' | 'take'>(null)
  const [choices, setChoices] = useState<Record<string, MortgageChoice>>({})

  if (!toId) {
    const others = activePlayers(s).filter((p) => p.id !== app.myId)
    return (
      <div className="screen">
        <TopBar title="Mesa de negociação" />
        <h1 className="heading" style={{ marginTop: 24 }}>Negociar com quem?</h1>
        <div className="panel" style={{ marginTop: 16 }}>
          {others.map((p) => (
            <button key={p.id} className="row" onClick={() => setToId(p.id)}><Dot color={playerColor(p.colorIndex)} /><span className="fill body">{p.name}</span><IChevron /></button>
          ))}
        </div>
      </div>
    )
  }
  const other = s.players.find((p) => p.id === toId)!
  const side = (which: 'give' | 'take') => {
    const o = which === 'give' ? give : take
    const set = which === 'give' ? setGive : setTake
    const owner = which === 'give' ? me : other
    const items = offerItems(s, o)
    return (
      <div className="panel" style={{ marginTop: 8, padding: '4px 16px' }}>
        {items.map((it) => (
          <div key={it.key} className="op-line" style={{ cursor: 'default' }}>
            {it.color ? <Bar color={it.color} /> : <span style={{ width: 4 }} />}
            <span style={{ flex: 1, minWidth: 0 }}><span className="body" style={{ display: 'block' }}>{it.title}</span>{it.sub && <span className="caption">{it.sub}</span>}</span>
            <span className="body num">{it.value}</span>
            <button className="iconbtn" style={{ width: 32, height: 32 }} aria-label={`Tirar ${it.title}`}
              onClick={() => set(it.key === 'cash' ? { ...o, cash: 0 } : it.key === 'hc' ? { ...o, habeasCorpus: 0 } : { ...o, deedIds: o.deedIds.filter((x) => x !== it.key) })}><IClose size={14} /></button>
          </div>
        ))}
        {adding === which ? (
          <AddItem s={s} ownerId={owner.id} offer={o} who={which === 'give' ? 'Seu saldo' : `Saldo de ${owner.name}`} onChange={set} onDone={() => setAdding(null)} />
        ) : (
          <button className="link" style={{ padding: '12px 0', display: 'block' }} onClick={() => setAdding(which)}>+ Adicionar item</button>
        )}
      </div>
    )
  }
  const after = me.balance - give.cash + take.cash
  const mortgagedIn = take.deedIds.filter((d) => ownership(s, d)?.mortgaged)
  const canSend = !(offerIsEmpty(give) && offerIsEmpty(take))
  const send = () => {
    app.dispatch({ t: 'propose', toId: other.id, give, take, counterOf, mortgageChoices: choices })
    app.back(); app.say(`Proposta enviada a ${other.name}`)
  }
  return (
    <div className={"screen" + (desk ? " wide" : "")}>
      <TopBar title="Mesa de negociação" />
      <div className="overline" style={{ marginTop: 24 }}>Mesa de negociação</div>
      <h1 className="h1" style={{ marginTop: 4 }}>{original ? 'Contraproposta' : 'Proposta'} para {other.name}</h1>

      <div className={desk ? 'deal-sides' : 'contents'}>
        <div>
          <div className="overline" style={{ marginTop: 24 }}>Você oferece</div>
          {side('give')}
          {desk && <div className="caption" style={{ marginTop: 8 }}>Seu saldo {money(me.balance)}</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '12px 0', alignSelf: desk ? 'center' : undefined }}><ISwap color="#CDAE68" /></div>
        <div>
          <div className={'overline'} style={desk ? { marginTop: 24 } : undefined}>Você recebe</div>
          {side('take')}
          {desk && <div className="caption" style={{ marginTop: 8 }}>Saldo de {other.name} {money(other.balance)}</div>}
        </div>
      </div>
      {mortgagedIn.map((d) => <MortgageChoiceRow key={d} s={s} deedId={d} choice={choices[d] ?? 'KEEP'} dealCash={give.cash + take.cash} onChange={(c) => setChoices({ ...choices, [d]: c })} />)}

      {desk ? (
        <div className="deal-foot">
          <div>
            <div className="body muted">Seu saldo após o negócio <span className="num" style={{ color: 'var(--ink)', fontWeight: 600 }}>{money(after)}</span></div>
            <div className="caption" style={{ marginTop: 4 }}>Se {other.name} aceitar, {nfcSupported() ? `vocês fecham o negócio encostando o cartão de ${other.name} no seu celular.` : 'a resposta chega aqui e você fecha o negócio nesta tela.'}</div>
          </div>
          <button className="btn-primary" style={{ width: 'auto', padding: '0 32px', whiteSpace: 'nowrap' }} disabled={!canSend} onClick={send}>Enviar proposta a {other.name}</button>
        </div>
      ) : (
        <>
      <div style={{ marginTop: 20 }}><KeyValue k="Seu saldo após o negócio" v={money(after)} strong /></div>
      <div className="grow" style={{ minHeight: 24 }} />
      <button className="btn-primary" disabled={!canSend} onClick={send}>Enviar proposta a {other.name}</button>
      <p className="caption center" style={{ marginTop: 10 }}>Se {other.name} aceitar, vocês fecham o negócio<br />encostando o cartão de {other.name} no seu celular.</p>
        </>
      )}
    </div>
  )
}

function AddItem({ s, ownerId, offer, who, onChange, onDone }: { s: GameState; ownerId: string; offer: Offer; who: string; onChange: (o: Offer) => void; onDone: () => void }) {
  const owner = s.players.find((p) => p.id === ownerId)!
  const deeds = ownedBy(s, ownerId).filter((o) => !offer.deedIds.includes(o.deedId)).sort((a, b) => R.deed(s, a.deedId).position - R.deed(s, b.deedId).position)
  const [cash, setCash] = useState(offer.cash)
  return (
    <div style={{ padding: '8px 0 12px', borderTop: '1px solid var(--line)' }}>
      {deeds.map((o) => {
        const d = R.deed(s, o.deedId)
        const can = o.level === 0
        return (
          <button key={o.deedId} className="op-line" disabled={!can} onClick={() => { onChange({ ...offer, deedIds: [...offer.deedIds, d.id] }); onDone() }}>
            <Bar color={R.group(s, d.groupId).color} />
            <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}><span className="body" style={{ display: 'block', color: can ? undefined : 'var(--ink-muted)' }}>{d.name}</span>
              <span className="caption">{!can ? 'Tem construções: venda antes de negociar' : o.mortgaged ? `Hipotecada · ${money(d.price)}` : money(d.price)}</span></span>
          </button>
        )
      })}
      {owner.habeasCorpus > offer.habeasCorpus && (
        <button className="op-line" onClick={() => { onChange({ ...offer, habeasCorpus: offer.habeasCorpus + 1 }); onDone() }}>
          <span style={{ width: 4 }} /><span style={{ flex: 1, textAlign: 'left' }}><span className="body" style={{ display: 'block' }}>Habeas Corpus</span><span className="caption">{owner.habeasCorpus - offer.habeasCorpus} disponível</span></span>
        </button>
      )}
      <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}><MoneyInput label={`Dinheiro · ${who} ${money(owner.balance)}`} value={cash} onChange={(v) => setCash(Math.min(v, owner.balance))} /></div>
        <button className="btn-gold sm" style={{ height: 48 }} onClick={() => { onChange({ ...offer, cash }); onDone() }}>OK</button>
      </div>
      <button className="link" style={{ marginTop: 8 }} onClick={onDone}>Fechar</button>
    </div>
  )
}
