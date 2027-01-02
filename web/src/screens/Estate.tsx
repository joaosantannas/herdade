import { useState } from 'react'
import { useStore } from '../app/store'
import { type Ownership, ownedBy } from '../game/model'
import * as R from '../game/rules'
import { IBuild, IDoc, IDown } from '../ui/icons'
import { BigMoney, vivid } from '../ui/visual'
import { inkOn } from './Bank'
import { HoldButton, KeyValue, Monogram, TopBar, money } from '../ui/kit'
import { DeedCard } from './DeedCard'
import { Deck, type DeckItem, DeckModes, useDeckMode } from '../ui/DeckView'
import { Tabs } from './Panel'

/** 10 · Patrimônio */
export function EstateScreen() {
  const app = useStore()
  const [card, setCard] = useState<string | null>(null)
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

  const [mode, setMode] = useDeckMode()
  const [open, setOpen] = useState<string | null>(null)
  const sorted = [...owned].sort((a, b) => R.deed(s, a.deedId).position - R.deed(s, b.deedId).position)
  const level = (o: Ownership) => { const d = R.deed(s, o.deedId); return d.kind !== 'PROPERTY' ? 'Companhia' : o.level === 0 ? 'Terreno' : d.levels![o.level].name === 'Casa' ? '1 casa' : d.levels![o.level].name }
  const inGroup = (o: Ownership) => { const g = R.deed(s, o.deedId).groupId; return [owned.filter((x) => R.deed(s, x.deedId).groupId === g).length, R.deedsInGroup(s, g).length] }

  const items: DeckItem[] = sorted.map((o) => {
    const d = R.deed(s, o.deedId)
    const g = R.group(s, d.groupId)
    const tone = vivid(g.color)
    const [mine, total] = inGroup(o)
    return {
      id: o.deedId,
      label: `${d.name}, ${money(d.price)}${o.mortgaged ? ', hipotecada' : ''}: abrir`,
      face: (
        <div className={'pcard' + (o.mortgaged ? ' mort' : '')} style={{ ['--tone' as string]: tone, color: inkOn(tone) }}>
          <span className="pcard-top"><b>{d.name}</b><span className="num">{money(d.price)}</span></span>
          <span className="pcard-sub">{d.kind === 'COMPANY' ? 'Companhia' : g.name} · {mine} de {total}</span>
          <span className="pcard-bottom">
            <span>{level(o)}{d.kind === 'PROPERTY' ? ` · aluguel ${money(R.rent(s, d.id))}` : ''}</span>
            {o.mortgaged ? <span className="pcard-tag">Hipotecada</span> : <span className="pcard-pos num">nº {String(d.position).padStart(2, '0')}</span>}
          </span>
        </div>
      ),
    }
  })

  const detail = (() => {
    const o = owned.find((x) => x.deedId === open)
    if (!o) return null
    const d = R.deed(s, o.deedId)
    const g = R.group(s, d.groupId)
    const [mine, total] = inGroup(o)
    const full = R.ownsFullGroup(s, app.myId, g.id)
    const canBuild = d.kind === 'PROPERTY' && !me.bankrupt
    return (
      <>
        <div className="deck-acts">
          <button onClick={() => setCard(o.deedId)}><span><IDoc size={20} /></span>Ver título</button>
          {canBuild && <button onClick={() => app.go({ name: 'build', deedId: o.deedId })}><span><IBuild size={20} /></span>Construir</button>}
          {!o.mortgaged && !me.bankrupt && <button onClick={() => app.go({ name: 'charge', deedId: o.deedId })}><span><IDown size={20} /></span>Cobrar aluguel</button>}
        </div>
        <div className="deck-info">
          <KeyValue k="Grupo" v={d.kind === 'COMPANY' ? `Companhias · ${mine} de ${total}` : `${g.name} · ${full ? 'grupo completo' : `${mine} de ${total}`}`} />
          <KeyValue k="Situação" v={level(o)} />
          {d.kind === 'PROPERTY' ? <KeyValue k="Aluguel agora" v={money(R.rent(s, d.id))} /> : <KeyValue k="Aluguel" v={`dados × ${money(d.diceMultipliers![Math.min(mine, d.diceMultipliers!.length) - 1])}`} />}
          <KeyValue k="Valor de tabela" v={money(d.price)} />
          {R.buildingValue(s, o) > 0 && <KeyValue k="Construções" v={money(R.buildingValue(s, o))} />}
          {s.config.mortgageEnabled && <KeyValue k="Hipoteca" v={o.mortgaged ? `Hipotecada · quitar por ${money(R.mortgagePayoff(s, d))}` : `Recebe ${money(R.mortgageReceive(s, d))}`} />}
        </div>
        {full && canBuild && <button className="link" style={{ marginTop: '0.75rem' }} onClick={() => app.go({ name: 'build', deedId: o.deedId })}>Construir no grupo {g.name.toLowerCase()} →</button>}
        <button className="btn-secondary" style={{ marginTop: '1.25rem' }} onClick={() => setOpen(null)}>Voltar às cartas</button>
      </>
    )
  })()

  return (
    <div className="screen with-tabs">
      <div className="tab-head"><h1 className="h1 tab-title">Patrimônio</h1>{!me.bankrupt && <button className="pill" onClick={() => app.go({ name: 'realty' })}>Comprar imóvel</button>}</div>
      <div className="overline" style={{ marginTop: '1.25rem' }}>Imóveis e construções</div>
      <div className="balance-md"><BigMoney v={estate} /></div>
      <div className="caption">{summary.join(' · ')}</div>
      {owned.length === 0 && <p className="caption" style={{ marginTop: '1.25rem' }}>Você ainda não tem propriedades.</p>}
      {owned.length > 0 && (
        <>
          <div className="deck-head" style={{ visibility: open ? 'hidden' : undefined }}>
            <span className="overline">{owned.length} {owned.length === 1 ? 'carta' : 'cartas'}</span>
            <DeckModes mode={mode} onChange={setMode} />
          </div>
          <Deck items={items} mode={mode} open={open} onOpen={setOpen} detail={detail} />
        </>
      )}
      {card && <DeedCard deedId={card} onClose={() => setCard(null)} />}
      <Tabs current="estate" />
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
    <div className="home-hero side-hero">
    <div className="screen home-panel config-panel">
      <div className="overline center" style={{ marginTop: '2rem' }}>{s.endedByBanker ? 'Encerrada pelo banqueiro' : 'Último jogador de pé'} · {s.round} {s.round === 1 ? 'rodada' : 'rodadas'}</div>
      <div style={{ marginTop: '1.75rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <Monogram size={64} />
        <div className="overline" style={{ marginTop: '1.125rem', color: 'var(--gold)' }}>Maior fortuna da mesa</div>
        <div className="display-xl" style={{ marginTop: '0.375rem' }}>{winner.player.name}</div>
        <div className="caption" style={{ marginTop: '0.375rem' }}>Patrimônio de</div>
        <div className="balance-md">{money(winner.value)}</div>
      </div>
      <div className="hairline-gold" style={{ marginTop: '1.75rem' }} />
      <div className="overline" style={{ marginTop: '1.25rem' }}>Classificação final</div>
      <div style={{ marginTop: '0.5rem' }}>
        {rank.map((r, i) => (
          <div key={r.player.id} className="op-line" style={{ cursor: 'default' }}>
            <span className="num" style={{ width: '1.25rem', fontFamily: 'var(--display)', fontSize: '1.25rem', color: i === 0 ? 'var(--gold)' : 'var(--ink-muted)' }}>{i + 1}</span>
            <span style={{ flex: 1 }}><span className="body" style={{ display: 'block' }}>{r.player.name}{r.player.id === app.myId ? ' (você)' : ''}</span>
              {r.player.bankrupt && <span className="seal-text-danger">Falência decretada{r.player.bankruptRound ? ` · rodada ${r.player.bankruptRound}` : ''}</span>}</span>
            <span className="body num">{r.player.bankrupt ? '—' : money(r.value)}</span>
          </div>
        ))}
      </div>
      <p className="caption" style={{ marginTop: '0.75rem' }}>Patrimônio = dinheiro + imóveis + construções − hipotecas em aberto</p>
      {summary && (
        <div className="panel" style={{ marginTop: '1rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <KeyValue k="Operações registradas" v={String(s.txns.length)} />
          <KeyValue k="Dinheiro movimentado" v={money(s.txns.reduce((a, t) => a + t.amount, 0))} />
          <KeyValue k="Negócios fechados" v={String(s.proposals.filter((p) => p.status === 'ACCEPTED').length)} />
          <KeyValue k="Imóveis com dono" v={`${s.ownerships.length} de ${R.board(s).deeds.length}`} />
        </div>
      )}
      <div className="grow" style={{ minHeight: '1.5rem' }} />
      <button className="btn-primary" onClick={() => { app.leave(); app.replace({ name: 'home' }) }}>Nova partida</button>
      <button style={{ marginTop: '0.625rem', height: '3rem', border: 'none', background: 'none', color: 'var(--gold)', fontSize: '0.9375rem', fontWeight: 500 }} onClick={() => setSummary(!summary)}>{summary ? 'Ocultar resumo' : 'Ver resumo da partida'}</button>
    </div>
    </div>
  )
}

/** Declarar falência (aba Ajustes). */
export function BankruptcyScreen() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const debts = s.charges.filter((c) => c.status === 'OPEN' && c.payerId === app.myId)
  const owed = debts.reduce((a, c) => a + c.amount, 0)
  const owned = ownedBy(s, app.myId)
  const others = s.players.filter((p) => p.id !== app.myId && !p.bankrupt)
  const buildings = owned.reduce((a, o) => a + Math.floor((R.buildingValue(s, o) * s.config.buildingBuybackPct) / 100), 0)
  const cash = me.balance + buildings
  const leftCash = Math.max(0, cash - owed)
  const share = others.length ? Math.floor(leftCash / others.length) : 0
  const confirm = () => { app.dispatch({ t: 'declareBankruptcy' }); app.replace({ name: 'panel' }) }
  return (
    <div className="screen">
      <TopBar title="Declarar falência" />
      <h1 className="h1" style={{ marginTop: '1.5rem' }}>Declarar falência</h1>
      <p className="lead">Você sai da disputa e continua acompanhando a mesa. Não dá para desfazer.</p>

      <div className="panel" style={{ marginTop: '1.25rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <KeyValue k="Seu saldo" v={money(me.balance)} />
        {buildings > 0 && <KeyValue k="Construções vendidas ao banco" v={money(buildings)} />}
        <KeyValue k="Imóveis" v={`${owned.length}`} />
        {owed > 0 && <KeyValue k="Dívidas em aberto" v={money(owed)} strong />}
      </div>

      <div className="overline" style={{ marginTop: '1.5rem' }}>O que acontece</div>
      <div className="panel" style={{ marginTop: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
        {owed > 0 && <p className="body" style={{ margin: 0 }}>Suas dívidas com {[...new Set(debts.map((c) => c.receiverId))].map((id) => s.players.find((p) => p.id === id)?.name ?? 'o banco').join(', ')} são pagas primeiro com o seu dinheiro{cash < owed ? ' e, como ele não basta, com os seus imóveis' : ''}.</p>}
        {leftCash > 0 && others.length > 0 && <p className="body" style={{ margin: 0 }}>{owed > 0 ? 'O dinheiro que sobrar' : 'Seu saldo'} {others.length === 1 ? `vai para ${others[0].name}: ${money(share)}.` : `é dividido igualmente entre os ${others.length} jogadores: cerca de ${money(share)} para cada um.`}</p>}
        {owned.length > 0 && <p className="body" style={{ margin: 0 }}>{owed > 0 ? 'Os imóveis que sobrarem vão' : 'Seus imóveis vão'} a leilão, um de cada vez, sem construções.</p>}
        {others.length <= 1 && <p className="body" style={{ margin: 0 }}>Como só resta {others[0]?.name ?? 'um jogador'}, a partida termina.</p>}
      </div>

      <div className="grow" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', minHeight: '10.625rem' }}>
        <HoldButton label="Segure para declarar falência" onConfirm={confirm} />
        <div className="body" style={{ fontWeight: 500 }}>Segure para declarar falência</div>
      </div>
      <button className="btn-secondary" onClick={() => app.back()}>Cancelar</button>
    </div>
  )
}
