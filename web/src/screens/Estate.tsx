import { useState } from 'react'
import { useStore } from '../app/store'
import { BANK_ID, type Ownership, nameOf, ownedBy, recoveryTotal } from '../game/model'
import * as R from '../game/rules'
import { IBank, IDoc, ISwap } from '../ui/icons'
import { KeyValue, MoneyInput, Monogram, TopBar, money } from '../ui/kit'
import { Tabs } from './Panel'

/** 10 · Patrimônio */
export function EstateScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const owned = ownedBy(s, app.myId)
  const estate = owned.reduce((a, o) => { const d = R.deed(s, o.deedId); return a + (o.mortgaged ? d.price - R.mortgagePayoff(s, d) : d.price) + R.buildingValue(s, o) }, 0)
  const houses = owned.reduce((a, o) => a + R.housesIn(s, o), 0)
  const hotels = owned.reduce((a, o) => a + R.hotelsIn(s, o), 0)
  const summary = [`${owned.length} ${owned.length === 1 ? 'título' : 'títulos'}`]
  if (houses) summary.push(`${houses} ${houses === 1 ? 'casa' : 'casas'}`)
  if (hotels) summary.push(`${hotels} ${hotels === 1 ? 'hotel' : 'hotéis'}`)
  if (me.habeasCorpus) summary.push(`${me.habeasCorpus} Habeas Corpus`)
  if (me.compraLivre) summary.push(`${me.compraLivre} Compra livre`)

  // Grupos com 2+ títulos aparecem como seção própria; o resto vai em "Outros".
  const byGroup = new Map<string, Ownership[]>()
  for (const o of owned) { const g = R.deed(s, o.deedId).groupId; byGroup.set(g, [...(byGroup.get(g) ?? []), o]) }
  const sections = R.board(s).groups.filter((g) => (byGroup.get(g.id)?.length ?? 0) >= 2 && R.deed(s, byGroup.get(g.id)![0].deedId).kind === 'PROPERTY')
  const others = owned.filter((o) => !sections.some((g) => g.id === R.deed(s, o.deedId).groupId)).sort((a, b) => R.deed(s, a.deedId).position - R.deed(s, b.deedId).position)

  const line = (o: Ownership, showGroup: boolean) => {
    const d = R.deed(s, o.deedId)
    const g = R.group(s, d.groupId)
    const inG = R.deedsInGroup(s, g.id).length
    const mineInG = (byGroup.get(g.id) ?? []).length
    let sub: string
    if (showGroup) sub = d.kind === 'COMPANY' ? `Companhia · dados × ${money(d.diceMultipliers![Math.min(mineInG, d.diceMultipliers!.length) - 1])}` : `${g.name} · ${mineInG} de ${inG}`
    else sub = `${o.level === 0 ? 'Terreno' : d.levels![o.level].name === 'Casa' ? '1 casa' : d.levels![o.level].name} · aluguel ${money(R.rent(s, d.id))}`
    if (o.mortgaged) sub += ' · hipotecada'
    return (
      <div key={o.deedId} className="op-line" style={{ cursor: 'default' }}>
        <span style={{ flex: 1, minWidth: 0 }}><span className="body" style={{ display: 'block' }}>{d.name}</span><span className={'caption' + (o.mortgaged ? ' neg' : '')}>{sub}</span></span>
        <span className="body num">{money(d.price)}</span>
      </div>
    )
  }

  return (
    <div className="screen with-tabs">
      <TopBar title="Patrimônio" back={false} />
      <div className="overline" style={{ marginTop: 24 }}>Imóveis e construções</div>
      <div className="balance-md" style={{ marginTop: 4 }}>{money(estate)}</div>
      <div className="caption">{summary.join(' · ')}</div>
      <div className="hairline-gold" style={{ marginTop: 20 }} />
      {owned.length === 0 && <p className="caption" style={{ marginTop: 20 }}>Você ainda não tem propriedades.</p>}
      {sections.map((g) => {
        const list = byGroup.get(g.id)!.sort((a, b) => R.deed(s, a.deedId).position - R.deed(s, b.deedId).position)
        const total = R.deedsInGroup(s, g.id).length
        const full = R.ownsFullGroup(s, app.myId, g.id)
        return (
          <section key={g.id} style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="dot" style={{ background: g.color }} />
              <span className="overline">{g.name}{full ? '' : ` · ${list.length} de ${total}`}</span>
              {full && <span className="seal" style={{ marginLeft: 'auto' }}>Grupo completo</span>}
            </div>
            {list.map((o) => line(o, false))}
            {full && <button className="link" style={{ marginTop: 10 }} onClick={() => app.go({ name: 'build', deedId: list[0].deedId })}>Construir no grupo {g.name.toLowerCase()} →</button>}
          </section>
        )
      })}
      {others.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div className="overline">Outros</div>
          {others.map((o) => line(o, true))}
        </section>
      )}
      <Tabs current="estate" />
    </div>
  )
}

/** 12 · Plano de recuperação judicial */
export function RecoveryScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const [promFor, setPromFor] = useState<string | null>(null)
  const r = me.recovery
  if (!r) return (
    <div className="screen"><TopBar title="Plano de recuperação judicial" />
      <p className="lead" style={{ marginTop: 24 }}>{me.bankrupt ? 'Sua falência foi decretada. Você ainda acompanha a mesa.' : 'Você não tem dívidas em aberto.'}</p>
    </div>
  )
  const total = recoveryTotal(r)
  const missing = Math.max(0, total - me.balance)
  const mortgageable = s.config.mortgageEnabled ? ownedBy(s, app.myId).filter((o) => !o.mortgaged && o.level === 0) : []
  const best = [...mortgageable].sort((a, b) => R.deed(s, b.deedId).price - R.deed(s, a.deedId).price)[0]
  const creditors = [...new Set(r.debts.map((d) => d.creditorId))]
  return (
    <div className="screen">
      <TopBar title="Plano de recuperação judicial" />
      <div style={{ marginTop: 20 }}><span className="seal danger">Em recuperação judicial</span></div>
      <h1 className="h1" style={{ marginTop: 12 }}>Plano de recuperação</h1>
      <p className="lead">Prazo: até o fim da sua {r.turnEndsLeft > 1 ? 'próxima vez' : 'vez atual'}. Sem acordo e sem bens, a falência é decretada.</p>

      <div className="panel" style={{ marginTop: 20, padding: 16, borderColor: 'var(--negative)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="overline">Falta cobrir</span><span className="caption">de {money(total)}</span>
        </div>
        <div className="balance-md neg" style={{ marginTop: 4 }}>{money(missing)}</div>
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {r.debts.map((d, i) => <KeyValue key={i} k="Credor" v={`${nameOf(s, d.creditorId)} · ${d.reason}`} />)}
          <KeyValue k="Seu saldo" v={money(me.balance)} />
        </div>
      </div>

      {missing === 0 && <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => app.dispatch({ t: 'payDebts' })}>Pagar dívidas · {money(total)}</button>}

      <div className="overline" style={{ marginTop: 28 }}>Como levantar o dinheiro</div>
      <div className="panel" style={{ marginTop: 8 }}>
        {s.config.mortgageEnabled && (
          <button className="row" onClick={() => app.go({ name: 'bank' })}>
            <IBank color="#CDAE68" />
            <span className="fill"><span className="body" style={{ display: 'block', fontWeight: 500 }}>Hipotecar</span>
              <span className="caption">{best ? `${R.deed(s, best.deedId).name} rende ${money(R.mortgageReceive(s, R.deed(s, best.deedId)))}` : 'Nenhum imóvel livre para hipotecar'}</span></span>
          </button>
        )}
        <button className="row" onClick={() => app.go({ name: 'deals' })}>
          <ISwap color="#CDAE68" />
          <span className="fill"><span className="body" style={{ display: 'block', fontWeight: 500 }}>Negociar com a mesa</span><span className="caption">Venda propriedades ou cartões</span></span>
        </button>
        {creditors.map((c) => (
          <button key={c} className="row" onClick={() => setPromFor(promFor === c ? null : c)}>
            <IDoc color="#CDAE68" />
            <span className="fill"><span className="body" style={{ display: 'block', fontWeight: 500 }}>Emitir promissória{creditors.length > 1 ? (c === BANK_ID ? ' ao banco' : ` a ${nameOf(s, c)}`) : ''}</span><span className="caption">{c === BANK_ID ? (s.config.sandbox ? 'Na mesa de teste, você mesmo aceita' : me.isBanker ? 'Outro jogador aceita pelo banco' : 'O banqueiro precisa aceitar') : `${nameOf(s, c)} precisa aceitar`} valor e prazo</span></span>
          </button>
        ))}
      </div>
      {promFor && <PromissoryForm creditorId={promFor} owed={r.debts.filter((d) => d.creditorId === promFor).reduce((a, d) => a + d.amount, 0)} onDone={() => setPromFor(null)} />}
    </div>
  )
}

function PromissoryForm({ creditorId, owed, onDone }: { creditorId: string; owed: number; onDone: () => void }) {
  const app = useStore()
  const s = app.state!
  const [amount, setAmount] = useState(owed)
  const [due, setDue] = useState(s.round + 2)
  return (
    <div className="panel" style={{ marginTop: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <MoneyInput label={`Valor (até ${money(owed)})`} value={amount} onChange={(v) => setAmount(Math.min(v, owed))} />
      <div className="field"><label>Pagar até a rodada</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {[1, 2, 3, 4].map((n) => <button key={n} className={'chip' + (due === s.round + n ? ' sel' : '')} onClick={() => setDue(s.round + n)}>{s.round + n}</button>)}
        </div>
      </div>
      <p className="caption">Sem juros. Se {creditorId === BANK_ID ? 'o banco' : nameOf(s, creditorId)} aceitar, a promissória substitui essa parte da dívida.</p>
      <button className="btn-gold" disabled={amount <= 0} onClick={() => { app.dispatch({ t: 'proposePromissory', creditorId, amount, dueRound: due }); app.say(creditorId === BANK_ID ? 'Promissória enviada ao banco' : `Promissória enviada a ${nameOf(s, creditorId)}`); onDone() }}>Enviar promissória</button>
    </div>
  )
}

/** 14 · Fim de partida */
export function EndScreen() {
  const app = useStore()
  const s = app.state!
  const rank = R.ranking(s)
  const winner = rank[0]
  const [summary, setSummary] = useState(false)
  return (
    <div className="screen">
      <div className="overline center" style={{ marginTop: 32 }}>{s.endedByBanker ? 'Encerrada pelo banqueiro' : 'Último jogador de pé'} · {s.round} {s.round === 1 ? 'rodada' : 'rodadas'}</div>
      <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <Monogram size={64} />
        <div className="overline" style={{ marginTop: 18, color: 'var(--gold)' }}>Maior fortuna da mesa</div>
        <div className="display-xl" style={{ marginTop: 6 }}>{winner.player.name}</div>
        <div className="caption" style={{ marginTop: 6 }}>Patrimônio de</div>
        <div className="balance-md">{money(winner.value)}</div>
      </div>
      <div className="hairline-gold" style={{ marginTop: 28 }} />
      <div className="overline" style={{ marginTop: 20 }}>Classificação final</div>
      <div style={{ marginTop: 8 }}>
        {rank.map((r, i) => (
          <div key={r.player.id} className="op-line" style={{ cursor: 'default' }}>
            <span className="num" style={{ width: 20, fontFamily: 'var(--display)', fontSize: 20, color: i === 0 ? 'var(--gold)' : 'var(--ink-muted)' }}>{i + 1}</span>
            <span style={{ flex: 1 }}><span className="body" style={{ display: 'block' }}>{r.player.name}{r.player.id === app.myId ? ' (você)' : ''}</span>
              {r.player.bankrupt && <span className="seal-text-danger">Falência decretada{r.player.bankruptRound ? ` · rodada ${r.player.bankruptRound}` : ''}</span>}</span>
            <span className="body num">{r.player.bankrupt ? '—' : money(r.value)}</span>
          </div>
        ))}
      </div>
      <p className="caption" style={{ marginTop: 12 }}>Patrimônio = dinheiro + imóveis + construções − hipotecas em aberto</p>
      {summary && (
        <div className="panel" style={{ marginTop: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <KeyValue k="Operações registradas" v={String(s.txns.length)} />
          <KeyValue k="Dinheiro movimentado" v={money(s.txns.reduce((a, t) => a + t.amount, 0))} />
          <KeyValue k="Negócios fechados" v={String(s.proposals.filter((p) => p.status === 'ACCEPTED').length)} />
          <KeyValue k="Imóveis com dono" v={`${s.ownerships.length} de ${R.board(s).deeds.length}`} />
        </div>
      )}
      <div className="grow" style={{ minHeight: 24 }} />
      <button className="btn-primary" onClick={() => { app.leave(); app.replace({ name: 'home' }) }}>Nova partida</button>
      <button style={{ marginTop: 10, height: 48, border: 'none', background: 'none', color: 'var(--gold)', fontSize: 15, fontWeight: 500 }} onClick={() => setSummary(!summary)}>{summary ? 'Ocultar resumo' : 'Ver resumo da partida'}</button>
    </div>
  )
}
