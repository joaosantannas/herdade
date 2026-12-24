import { Fragment, type ReactNode, useEffect, useState } from 'react'
import { type Screen, useStore } from '../app/store'
import { nameOf } from '../game/model'
import * as R from '../game/rules'
import { IBank, IBuild, IClose, IEstate, IGavel, IGear, IHome, IRealty, IStatement, ISwap } from '../ui/icons'
import { Chevron, Dot, money, playerColor, signed } from '../ui/kit'
import { TableMenuLogo } from '../ui/TableMenu'
import { describe } from './Bank'
import { Incoming } from './Deals'
import { PanelScreen, pendingApprovalsFor } from './Panel'
import { useSplit } from '../app/media'

type NavId = 'panel' | 'statement' | 'estate' | 'deals' | 'bank' | 'realty' | 'build' | 'settings'
const NAV: [NavId, string, (p: { size?: number }) => JSX.Element][] = [
  ['panel', 'Início', IHome], ['statement', 'Extrato', IStatement], ['estate', 'Patrimônio', IEstate],
  ['deals', 'Negócios', ISwap], ['bank', 'Banco', IBank], ['realty', 'Imobiliária', IRealty], ['build', 'Construtora', IBuild], ['settings', 'Ajustes', IGear],
]
/** A qual item do menu cada tela pertence. */
const SECTION: Partial<Record<Screen['name'], NavId>> = {
  panel: 'panel', charge: 'panel', pay: 'panel', scan: 'panel', receipt: 'panel',
  statement: 'statement', estate: 'estate', build: 'build', realty: 'realty', deals: 'deals', newDeal: 'deals',
  bank: 'bank', approvals: 'bank', buyConfirm: 'realty', settings: 'settings', board: 'settings', bankruptcy: undefined,
}

/** Versão para computador: menu lateral, tela no meio e, em telas largas, Mesa e avisos à direita. */
export function DeskShell({ children, wide }: { children: ReactNode; wide: boolean }) {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const name = app.screen.name
  const current = SECTION[name]
  const aside = wide && name !== 'charge'
  // Telas bem largas: qualquer aba do menu (menos o Início) abre à esquerda, com o painel inicial à direita.
  const split = useSplit() && wide && !!current && current !== 'panel'
  const badge: Partial<Record<NavId, boolean>> = {
    deals: s.proposals.some((p) => (p.status === 'OPEN' && p.toId === app.myId) || (p.status === 'AWAITING_TAP' && p.fromId === app.myId)),
    bank: pendingApprovalsFor(s, app.myId).length > 0,
  }
  return (
    <div className={'desk-shell' + (aside ? ' has-aside' : '')}>
      <aside className="desk-side">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <TableMenuLogo size={40} />
          <span style={{ fontFamily: 'var(--display)', fontSize: '1.625rem', color: 'var(--gold)' }}>Herdade</span>
        </div>
        <nav aria-label="Navegação principal" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {NAV.filter(([id]) => !(s.config.moneyOnly && (id === 'estate' || id === 'deals' || id === 'realty' || id === 'build')))
            .filter(([id]) => !me.bankrupt || (id !== 'deals' && id !== 'realty' && id !== 'build' && (id !== 'bank' || me.isBanker))).map(([id, label, Icon]) => (
            <Fragment key={id}>
              {id === 'settings' && !me.bankrupt && !me.jail && !s.config.moneyOnly && s.phase === 'PLAYING' && <JailNav />}
              {id === 'settings' && !me.bankrupt && !s.config.sandbox && !s.config.moneyOnly && s.phase === 'PLAYING' && (
                <button className={'desk-nav danger' + (name === 'bankruptcy' ? ' on' : '')} onClick={() => app.replace({ name: 'bankruptcy' })}>
                  <IClose size={20} />Declarar falência
                </button>
              )}
              <button className={'desk-nav' + (current === id ? ' on' : '')} aria-current={current === id ? 'page' : undefined} onClick={() => app.replace({ name: id })}>
                <Icon size={20} />{label}{badge[id] && <span className="badge-dot" style={{ position: 'static', marginLeft: 'auto' }} />}
              </button>
            </Fragment>
          ))}
        </nav>
        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Dot color={playerColor(me.colorIndex)} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="body" style={{ fontWeight: 500 }}>{me.name}</span>
            <span className="caption" style={{ fontSize: '0.8125rem' }}>{me.isBanker ? 'Banqueiro · ' : ''}mesa {s.tableCode.slice(0, 3)} {s.tableCode.slice(3)}</span>
          </span>
        </div>
      </aside>
      {split ? (
        <div className="desk-main desk-split">
          <div className="split-main">{children}</div>
          <section className="split-panel" aria-label="Painel inicial"><PanelScreen /></section>
        </div>
      ) : <div className="desk-main">{children}</div>}
      {aside && <aside className="desk-right">{name === 'newDeal' ? <DealsAside /> : <TableAside />}</aside>}
    </div>
  )
}

function TableAside() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const others = s.players.filter((p) => p.id !== app.myId)
  const pending = pendingApprovalsFor(s, app.myId)
  const incoming = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId)
  const charges = s.charges.filter((c) => c.status === 'OPEN' && c.payerId === app.myId)
  const card = (key: string, title: string, sub: string, cta: string, go: () => void, gold = false) => (
    <button key={key} onClick={go} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'var(--surface-raised)', border: `1px solid ${gold ? 'var(--hairline-gold)' : 'var(--line)'}`, borderRadius: 6, padding: '1rem', color: 'var(--ink)' }}>
      <div className="body" style={{ fontWeight: 500 }}>{title}</div>
      <div className="caption" style={{ marginTop: 2 }}>{sub}</div>
      <div style={{ marginTop: '0.625rem', fontSize: '0.8125rem', color: 'var(--gold)' }}>{cta} →</div>
    </button>
  )
  const forMe = [
    ...(s.auction && !me.bankrupt ? [card('auction', `Leilão aberto · ${R.auctionName(s, s.auction)}`, s.auction.highestBidderId ? `Lance atual ${money(s.auction.highestBid)} de ${nameOf(s, s.auction.highestBidderId)}` : 'Ainda sem lances', 'Dar lance', () => app.go({ name: 'bank' }), true)] : []),
    ...charges.map((c) => card(c.id, `Cobrança de ${nameOf(s, c.receiverId)}`, `${money(c.amount)} · ${c.reason}`, 'Pagar', () => app.go({ name: 'pay', chargeId: c.id }), true)),
    ...incoming.map((p) => card(p.id, `Proposta de ${nameOf(s, p.fromId)}`, p.counterOf ? 'Contraproposta' : 'Toque para ver o que ele oferece', 'Ver proposta', () => app.go({ name: 'deals' }))),
  ]
  return (
    <>
      {others.length > 0 && <section>
        <div className="overline" style={{ marginBottom: '0.5rem' }}>Mesa</div>
        <div className="panel">
          {others.map((p) => (
            <button key={p.id} className="row" disabled={p.bankrupt || me.bankrupt || !!s.config.moneyOnly} onClick={() => app.go({ name: 'newDeal', toId: p.id })} aria-label={`${p.name}, ${money(p.balance)}${s.config.moneyOnly ? '' : '. Propor negócio'}`}>
              <Dot color={playerColor(p.colorIndex)} />
              <span className="fill" style={{ display: 'flex', flexDirection: p.bankrupt ? 'column' : 'row', gap: p.bankrupt ? 2 : 6, alignItems: p.bankrupt ? 'flex-start' : 'center', flexWrap: 'wrap' }}>
                <span className="body" style={{ color: p.bankrupt ? 'var(--ink-muted)' : undefined }}>
                  {p.name}
                  {p.jail && <span className="seal outline" style={{ marginLeft: '0.375rem' }}>Detido</span>}
                  {!p.connected && <span className="caption" style={{ marginLeft: '0.375rem' }}>offline</span>}
                </span>
                {p.bankrupt ? <span className="seal-text-danger">Falência decretada</span> : null}
              </span>
              <span className="body num" style={{ fontWeight: 500 }}>{p.bankrupt ? '—' : money(p.balance)}</span>
            </button>
          ))}
        </div>
      </section>}
      {pending.length > 0 && (
        <section>
          <div className="overline" style={{ marginBottom: '0.5rem' }}>Aprovação do banqueiro · {pending.length}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {pending.map((r) => {
              const d = describe(s, r.op)
              return (
                <div key={r.id} className="panel gold" style={{ padding: '0.875rem', color: 'var(--ink)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'baseline' }}>
                    <span className="caption">{nameOf(s, r.playerId)}</span>
                    {d.value != null && <span className={'num ' + (d.value >= 0 ? 'pos' : 'neg')} style={{ fontSize: '0.9375rem', fontWeight: 600 }}>{signed(d.value)}</span>}
                  </div>
                  <div className="body" style={{ marginTop: '0.25rem', fontWeight: 500 }}>{d.title}</div>
                  {d.detail && <div className="caption" style={{ marginTop: 2 }}>{d.detail}</div>}
                  <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <button className="btn-secondary" style={{ height: '2.5rem' }} onClick={() => app.dispatch({ t: 'decideRequest', requestId: r.id, approve: false })}>Recusar</button>
                    <button className="btn-gold soft" style={{ height: '2.5rem' }} onClick={() => app.dispatch({ t: 'decideRequest', requestId: r.id, approve: true })}>Aprovar</button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}
      <section>
        <div className="overline" style={{ marginBottom: '0.5rem' }}>Para você</div>
        {forMe.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>{forMe}</div> : <p className="caption">Nada pendente.</p>}
      </section>
    </>
  )
}

function DealsAside() {
  const app = useStore()
  const s = app.state!
  const incoming = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId)
  const outgoing = s.proposals.filter((p) => p.status === 'OPEN' && p.fromId === app.myId)
  return (
    <>
      <section>
        <div className="overline">Para você</div>
        {incoming.length ? incoming.map((p) => <Incoming key={p.id} id={p.id} />) : <p className="caption" style={{ marginTop: '0.5rem' }}>Nenhuma proposta recebida.</p>}
      </section>
      <section>
        <div className="overline">Suas propostas</div>
        {outgoing.length === 0 && <p className="caption" style={{ marginTop: '0.5rem' }}>Nenhuma proposta enviada.</p>}
        {outgoing.map((p) => (
          <div key={p.id} className="panel" style={{ marginTop: '0.5rem', padding: '1rem' }}>
            <div className="caption">Para {nameOf(s, p.toId)} · aguardando resposta</div>
            <button className="link" style={{ marginTop: '0.625rem' }} onClick={() => app.dispatch({ t: 'cancelProposal', proposalId: p.id })}>Cancelar proposta</button>
          </div>
        ))}
        <button className="link" style={{ marginTop: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }} onClick={() => app.replace({ name: 'deals' })}>Ver todos os negócios <Chevron /></button>
      </section>
    </>
  )
}

/** Ir para a Detenção pelo menu lateral (pede um segundo clique). */
function JailNav() {
  const app = useStore()
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button className={'desk-nav jail' + (armed ? ' armed' : '')} onClick={() => {
      if (!armed) { setArmed(true); return }
      app.dispatch({ t: 'goToJail', reason: 'caiu na casa Vá para a Detenção' })
      setArmed(false)
    }}>
      <IGavel size={20} />{armed ? 'Confirmar Detenção' : 'Ir para a Detenção'}
    </button>
  )
}
