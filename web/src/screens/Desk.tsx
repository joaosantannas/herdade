import type { ReactNode } from 'react'
import { type Screen, useStore } from '../app/store'
import { nameOf } from '../game/model'
import { IBank, IEstate, IGear, IHome, IStatement, ISwap } from '../ui/icons'
import { Chevron, Dot, Monogram, money, playerColor } from '../ui/kit'
import { Incoming } from './Deals'
import { pendingApprovalsFor } from './Panel'

type NavId = 'panel' | 'statement' | 'estate' | 'deals' | 'bank' | 'settings'
const NAV: [NavId, string, (p: { size?: number }) => JSX.Element][] = [
  ['panel', 'Início', IHome], ['statement', 'Extrato', IStatement], ['estate', 'Patrimônio', IEstate],
  ['deals', 'Negócios', ISwap], ['bank', 'Banco', IBank], ['settings', 'Ajustes', IGear],
]
/** A qual item do menu cada tela pertence. */
const SECTION: Partial<Record<Screen['name'], NavId>> = {
  panel: 'panel', charge: 'panel', pay: 'panel', scan: 'panel', receipt: 'panel', recovery: 'panel',
  statement: 'statement', estate: 'estate', build: 'estate', deals: 'deals', newDeal: 'deals',
  bank: 'bank', approvals: 'bank', buyConfirm: 'bank', settings: 'settings', board: 'settings',
}

/** Versão para computador: menu lateral, tela no meio e, em telas largas, Mesa e avisos à direita. */
export function DeskShell({ children, wide }: { children: ReactNode; wide: boolean }) {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const name = app.screen.name
  const current = SECTION[name]
  const aside = wide && name !== 'charge'
  const badge: Partial<Record<NavId, boolean>> = {
    deals: s.proposals.some((p) => (p.status === 'OPEN' && p.toId === app.myId) || (p.status === 'AWAITING_TAP' && p.fromId === app.myId)) || s.promissories.some((p) => p.status === 'PROPOSED' && p.creditorId === app.myId),
    bank: pendingApprovalsFor(s, app.myId).length > 0,
  }
  return (
    <div className={'desk-shell' + (aside ? ' has-aside' : '')}>
      <aside className="desk-side">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Monogram size={40} />
          <span style={{ fontFamily: 'var(--display)', fontSize: 26, color: 'var(--gold)' }}>Herdade</span>
        </div>
        <nav aria-label="Navegação principal" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV.map(([id, label, Icon]) => (
            <button key={id} className={'desk-nav' + (current === id ? ' on' : '')} aria-current={current === id ? 'page' : undefined} onClick={() => app.replace({ name: id })}>
              <Icon size={20} />{label}{badge[id] && <span className="badge-dot" style={{ position: 'static', marginLeft: 'auto' }} />}
            </button>
          ))}
        </nav>
        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <Dot color={playerColor(me.colorIndex)} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="body" style={{ fontWeight: 500 }}>{me.name}</span>
            <span className="caption" style={{ fontSize: 12 }}>{me.isBanker ? 'Banqueiro · ' : ''}mesa {s.tableCode.slice(0, 3)} {s.tableCode.slice(3)}</span>
          </span>
        </div>
      </aside>
      <div className="desk-main">{children}</div>
      {aside && <aside className="desk-right">{name === 'newDeal' ? <DealsAside /> : <TableAside />}</aside>}
    </div>
  )
}

function TableAside() {
  const app = useStore()
  const s = app.state!
  const others = s.players.filter((p) => p.id !== app.myId)
  const pending = pendingApprovalsFor(s, app.myId)
  const incoming = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId)
  const charges = s.charges.filter((c) => c.status === 'OPEN' && c.payerId === app.myId)
  const card = (key: string, title: string, sub: string, cta: string, go: () => void, gold = false) => (
    <button key={key} onClick={go} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'var(--surface-raised)', border: `1px solid ${gold ? 'var(--hairline-gold)' : 'var(--line)'}`, borderRadius: 6, padding: 16, color: 'var(--ink)' }}>
      <div className="body" style={{ fontWeight: 500 }}>{title}</div>
      <div className="caption" style={{ marginTop: 2 }}>{sub}</div>
      <div style={{ marginTop: 10, fontSize: 13, color: 'var(--gold)' }}>{cta} →</div>
    </button>
  )
  const forMe = [
    ...charges.map((c) => card(c.id, `Cobrança de ${nameOf(s, c.receiverId)}`, `${money(c.amount)} · ${c.reason}`, 'Pagar', () => app.go({ name: 'pay', chargeId: c.id }), true)),
    ...(pending.length ? [card('pend', pending.length === 1 ? '1 pedido aguardando aprovação' : `${pending.length} pedidos aguardando aprovação`, [...new Set(pending.map((r) => nameOf(s, r.playerId)))].join(', '), 'Conferir pedidos', () => app.go({ name: 'approvals' }), true)] : []),
    ...s.promissories.filter((p) => p.status === 'PROPOSED' && p.creditorId === app.myId).map((p) => card(p.id, `Promissória de ${nameOf(s, p.debtorId)}`, `${money(p.amount)} até a rodada ${p.dueRound}`, 'Aceitar ou recusar', () => app.go({ name: 'deals' }), true)),
    ...incoming.map((p) => card(p.id, `Proposta de ${nameOf(s, p.fromId)}`, p.counterOf ? 'Contraproposta' : 'Toque para ver o que ele oferece', 'Ver proposta', () => app.go({ name: 'deals' }))),
  ]
  return (
    <>
      {others.length > 0 && <section>
        <div className="overline" style={{ marginBottom: 8 }}>Mesa</div>
        <div className="panel">
          {others.map((p) => (
            <button key={p.id} className="row" disabled={p.bankrupt} onClick={() => app.go({ name: 'newDeal', toId: p.id })} aria-label={`${p.name}, ${money(p.balance)}. Propor negócio`}>
              <Dot color={playerColor(p.colorIndex)} />
              <span className="fill" style={{ display: 'flex', flexDirection: p.recovery || p.bankrupt ? 'column' : 'row', gap: p.recovery || p.bankrupt ? 2 : 6, alignItems: p.recovery || p.bankrupt ? 'flex-start' : 'center', flexWrap: 'wrap' }}>
                <span className="body" style={{ color: p.bankrupt ? 'var(--ink-muted)' : undefined }}>
                  {p.name}
                  {p.jail && <span className="seal outline" style={{ marginLeft: 6 }}>Detido</span>}
                  {!p.connected && <span className="caption" style={{ marginLeft: 6 }}>offline</span>}
                </span>
                {p.bankrupt ? <span className="seal-text-danger">Falência decretada</span> : p.recovery ? <span className="seal-text-danger">Em recuperação judicial</span> : null}
              </span>
              <span className="body num" style={{ fontWeight: 500 }}>{p.bankrupt ? '—' : money(p.balance)}</span>
            </button>
          ))}
        </div>
      </section>}
      <section>
        <div className="overline" style={{ marginBottom: 8 }}>Para você</div>
        {forMe.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{forMe}</div> : <p className="caption">Nada pendente.</p>}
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
        {incoming.length ? incoming.map((p) => <Incoming key={p.id} id={p.id} />) : <p className="caption" style={{ marginTop: 8 }}>Nenhuma proposta recebida.</p>}
      </section>
      <section>
        <div className="overline">Suas propostas</div>
        {outgoing.length === 0 && <p className="caption" style={{ marginTop: 8 }}>Nenhuma proposta enviada.</p>}
        {outgoing.map((p) => (
          <div key={p.id} className="panel" style={{ marginTop: 8, padding: 16 }}>
            <div className="caption">Para {nameOf(s, p.toId)} · aguardando resposta</div>
            <button className="link" style={{ marginTop: 10 }} onClick={() => app.dispatch({ t: 'cancelProposal', proposalId: p.id })}>Cancelar proposta</button>
          </div>
        ))}
        <button className="link" style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => app.replace({ name: 'deals' })}>Ver todos os negócios <Chevron /></button>
      </section>
    </>
  )
}
