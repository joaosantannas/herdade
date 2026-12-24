// Telão: tela para TV ou monitor grande que só assiste a partida.
import { useEffect, useState } from 'react'
import { useStore } from '../app/store'
import { BANK_ID, type GameState, nameOf, ownership } from '../game/model'
import * as R from '../game/rules'
import { TextInput, money, playerColor } from '../ui/kit'

/** Navegadores de smart TV se identificam por estas marcas. */
export const isTv = () => /SmartTV|SMART-TV|Tizen|Web0S|webOS|Android TV|GoogleTV|AFT[A-Z]|HbbTV|BRAVIA|NetCast|VIDAA|Roku|CrKey/i.test(navigator.userAgent)

/** Valor curto para o eixo do gráfico: 2,5 mi · 800 mil. */
const short = (v: number) => (Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `${Math.round(v / 1000)} mil`)

export function TvJoinScreen() {
  const app = useStore()
  const [code, setCode] = useState('')
  const digits = code.replace(/\D/g, '').slice(0, 6)
  const back = () => { try { sessionStorage.setItem('herdade.tvSkip', '1') } catch { /* nada */ } app.replace({ name: 'home' }) }
  return (
    <div className="home-hero side-hero">
      <div className="screen home-panel config-panel">
        <button className="link" style={{ alignSelf: 'flex-start' }} onClick={back}>← Voltar para o início</button>
        <div className="overline" style={{ marginTop: 28 }}>Modo telão</div>
        <h1 className="h1" style={{ marginTop: 8 }}>Qual mesa vamos assistir?</h1>
        <p className="lead">O telão mostra placar, gráfico, imóveis e operações da partida em tela grande. Ele não joga e não aparece na lista de jogadores.</p>
        <div style={{ marginTop: 24 }}>
          <TextInput label="Número da mesa" inputMode="numeric" value={digits.length > 3 ? digits.slice(0, 3) + ' ' + digits.slice(3) : digits} onChange={setCode} placeholder="000 000" maxLength={7} />
        </div>
        <div className="grow" />
        <button className="btn-primary" style={{ marginTop: 24 }} onClick={() => (digits.length === 6 ? app.watch(digits) : app.say('O número da mesa tem 6 dígitos'))}>Abrir telão</button>
      </div>
    </div>
  )
}

export function TvScreen() {
  const app = useStore()
  const s = app.state
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t) }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') app.leave() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  const exit = (
    <button className="tv-exit" onClick={() => app.leave()}>Sair do telão</button>
  )
  if (!s) {
    return (
      <div className="tv tv-wait">
        <div className="monogram" style={{ width: 64, height: 64, fontSize: 36 }}>H</div>
        <p className="tv-lead">Procurando a mesa…</p>
        {exit}
      </div>
    )
  }
  const code = s.tableCode.slice(0, 3) + ' ' + s.tableCode.slice(3)
  if (s.phase === 'LOBBY') {
    return (
      <div className="tv tv-wait">
        <div className="monogram" style={{ width: 64, height: 64, fontSize: 36 }}>H</div>
        <div className="tv-overline">Mesa {code}</div>
        <p className="tv-lead">Aguardando o banqueiro começar a partida</p>
        <div className="tv-chips">{s.players.map((p) => <span key={p.id} style={{ borderColor: playerColor(p.colorIndex) }}><i style={{ background: playerColor(p.colorIndex) }} />{p.name}</span>)}</div>
        {exit}
      </div>
    )
  }
  // Placar pela ordem do dinheiro em conta; quem faliu fica no fim.
  const ranked = [...s.players].sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || b.balance - a.balance)
  const turn = s.players.find((p) => p.id === s.turnPlayerId)
  const ended = s.phase === 'ENDED'
  return (
    <div className="tv">
      <header className="tv-head">
        <div className="tv-brand">
          <div className="monogram" style={{ width: '2.6vw', height: '2.6vw', fontSize: '1.5vw' }}>H</div>
          <div>
            <div className="tv-title">Herdade</div>
            <div className="tv-sub">Mesa {code} · {s.config.moneyOnly ? 'Apenas transações' : R.board(s).name}</div>
          </div>
        </div>
        <div className="tv-head-mid">
          {ended ? <span className="tv-pill gold">Partida encerrada</span> : <>
            <span className="tv-pill">Rodada {s.round}</span>
            {turn && <span className="tv-pill" style={{ borderColor: playerColor(turn.colorIndex) }}><i style={{ background: playerColor(turn.colorIndex) }} />Vez de {turn.name}</span>}
            {turn && s.config.cardDeck && s.lastCard && s.lastCard.playerId === turn.id && R.card(s, s.lastCard.number) && (
              <span className="tv-pill tv-dice">{R.card(s, s.lastCard.number)!.kind === 'REVES' ? 'Revés' : 'Sorte'} · {R.card(s, s.lastCard.number)!.text}</span>
            )}
            {turn && s.config.dice?.enabled && s.lastRoll && s.lastRoll.playerId === turn.id && s.turnDice?.playerId === turn.id && (
              <span className="tv-pill tv-dice">Dados {s.lastRoll.faces.join(s.config.dice.showSum && s.lastRoll.sum != null ? ' + ' : ' · ')}{s.config.dice.showSum && s.lastRoll.sum != null && s.lastRoll.faces.length > 1 ? ` = ${s.lastRoll.sum}` : ''}{s.lastRoll.doubles ? ' · dupla' : ''}</span>
            )}
          </>}
        </div>
        <div className="tv-right">
          <span className="tv-clock num">{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          {exit}
        </div>
      </header>

      <div className={'tv-grid' + (s.config.moneyOnly ? ' no-map' : '')}>
        <section className="tv-card tv-score">
          <h2>Placar</h2>
          {ranked.map((p, i) => {
            const pat = R.patrimony(s, p.id)
            const props = s.ownerships.filter((o) => o.ownerId === p.id).length
            return (
              <div key={p.id} className={'tv-player' + (p.bankrupt ? ' out' : '')} style={{ borderLeftColor: playerColor(p.colorIndex) }}>
                <span className="tv-rank">{i + 1}º</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="tv-name">{p.name}{p.isBanker && <small> · banqueiro</small>}</div>
                  <div className="tv-balance num">{p.bankrupt ? 'Faliu' : money(p.balance)}</div>
                  {!p.bankrupt && (
                    <div className="tv-tags">
                      {!s.config.moneyOnly && <>Patrimônio {money(pat)} · {props} {props === 1 ? 'título' : 'títulos'}</>}
                      {p.jail && <span className="tv-flag">na Detenção</span>}
                      {!p.connected && <span className="tv-flag">desconectado</span>}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </section>

        <section className="tv-card tv-chart">
          <h2>{s.config.moneyOnly ? 'Saldo' : 'Patrimônio'} ao longo da partida</h2>
          <Chart s={s} />
        </section>

        {!s.config.moneyOnly && (
          <section className="tv-card tv-map">
            <h2>Imóveis <span className="tv-legend">{s.players.map((p) => <span key={p.id}><i style={{ background: playerColor(p.colorIndex) }} />{p.name}</span>)}<span><i className="free" />livre</span></span></h2>
            <PropertyMap s={s} />
          </section>
        )}

        <section className="tv-card tv-feed">
          <h2>Últimas operações</h2>
          {[...s.txns].reverse().slice(0, 6).map((t) => (
            <div key={t.id + t.at} className="tv-tx">
              <div style={{ minWidth: 0 }}>
                <div className="tv-tx-desc">{t.description}</div>
                <div className="tv-tx-who">{nameOf(s, t.fromId ?? BANK_ID)} → {nameOf(s, t.toId ?? BANK_ID)}</div>
              </div>
              <span className="num">{money(t.amount)}</span>
            </div>
          ))}
          {s.txns.length === 0 && <p className="tv-tx-who">Nenhuma operação ainda.</p>}
        </section>

        <section className="tv-card tv-stats">
          <Stats s={s} />
        </section>
      </div>

      {s.auction && (
        <div className="tv-auction" role="status">
          <div className="tv-overline">Leilão aberto</div>
          <div className="tv-auction-name">{R.auctionName(s, s.auction)}</div>
          <div className="tv-auction-bid">
            {s.auction.highestBidderId
              ? <>Lance de <b>{nameOf(s, s.auction.highestBidderId)}</b>: <span className="num">{money(s.auction.highestBid)}</span></>
              : 'Aguardando o primeiro lance'}
          </div>
        </div>
      )}
    </div>
  )
}

function Chart({ s }: { s: GameState }) {
  const series = s.series ?? []
  if (series.length < 2) return <p className="tv-tx-who">O gráfico aparece a partir das primeiras operações.</p>
  const W = 600, H = 400, padL = 70, padR = 90, padT = 16, padB = 16
  const vals = series.flatMap((pt) => Object.values(pt.v))
  // Eixo ajustado aos valores (sem forçar o zero), para as diferenças entre jogadores aparecerem.
  let lo = Math.min(...vals), hi = Math.max(...vals)
  const pad = Math.max((hi - lo) * 0.08, Math.abs(hi) * 0.05, 1)
  lo = Math.max(0, lo - pad); hi += pad
  const x = (i: number) => padL + (i / (series.length - 1)) * (W - padL - padR)
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (hi - lo))
  const ends: { y: number; name: string; color: string; v: number }[] = []
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="tv-svg" role="img" aria-label="Gráfico do patrimônio de cada jogador ao longo da partida">
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.08)" />
          <text x={padL - 10} y={y(t) + 5} textAnchor="end" fontSize="20" fill="rgba(255,255,255,.5)">{short(t)}</text>
        </g>
      ))}
      {s.players.map((p) => {
        const pts = series.map((pt, i) => (p.id in pt.v ? `${x(i).toFixed(1)},${y(pt.v[p.id]).toFixed(1)}` : null)).filter(Boolean)
        if (!pts.length) return null
        const last = series[series.length - 1].v[p.id] ?? 0
        ends.push({ y: y(last), name: p.name, color: playerColor(p.colorIndex), v: last })
        return <polyline key={p.id} points={pts.join(' ')} fill="none" stroke={playerColor(p.colorIndex)} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" opacity={p.bankrupt ? 0.35 : 1} />
      })}
      {/* Nomes no fim das linhas, afastados para não encavalar. */}
      {ends.sort((a, b) => a.y - b.y).map((e, i, arr) => {
        const yy = i > 0 ? Math.max(e.y, (arr[i - 1] as { yy?: number }).yy! + 24) : e.y
        ;(e as { yy?: number }).yy = yy
        return <text key={e.name} x={W - padR + 10} y={yy + 5} fontSize="20" fill={e.color} fontWeight="600">{e.name}</text>
      })}
    </svg>
  )
}

function PropertyMap({ s }: { s: GameState }) {
  const b = R.board(s)
  return (
    <div className="tv-groups">
      {b.groups.flatMap((g) => {
        const all = R.deedsInGroup(s, g.id)
        // Grupos grandes (as companhias) ocupam duas linhas, para os nomes caberem.
        const per = Math.ceil(all.length / Math.ceil(all.length / 4))
        return Array.from({ length: Math.ceil(all.length / per) }, (_, k) => all.slice(k * per, k * per + per))
      }).map((ds) => {
        const g = R.group(s, ds[0].groupId)
        return (
          <div key={ds[0].id} className="tv-group">
            {ds.map((d) => {
              const o = ownership(s, d.id)
              const owner = o ? s.players.find((p) => p.id === o.ownerId) : null
              const lvl = o && d.levels && o.level > 0 ? d.levels[o.level] : null
              const color = owner ? playerColor(owner.colorIndex) : undefined
              return (
                <div key={d.id} className={'tv-deed' + (o?.mortgaged ? ' mort' : '') + (owner ? ' owned' : ' free')}
                  style={{ borderTopColor: g.color, ...(owner ? { background: color + '1f', borderLeftColor: color, borderRightColor: color + '55', borderBottomColor: color + '55' } : {}) }}>
                  <span className="tv-deed-name">{d.name}</span>
                  <span className="tv-deed-foot">
                    <span className="tv-deed-own" style={owner ? { color } : undefined}>{owner ? owner.name : 'livre'}</span>
                    {(lvl || o?.mortgaged) && <span className="tv-deed-lvl">{o?.mortgaged ? 'hipotecada' : R.workName(lvl!.name).toLowerCase()}</span>}
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function Stats({ s }: { s: GameState }) {
  const active = s.players.filter((p) => !p.bankrupt)
  const circ = active.reduce((a, p) => a + p.balance, 0)
  const total = R.board(s).deeds.length
  const sold = s.ownerships.length
  const biggest = s.txns.reduce((a, t) => (t.amount > a.amount ? t : a), { amount: 0, description: '' } as { amount: number; description: string })
  const houses = R.housesLeft(s)
  const hotels = R.hotelsLeft(s)
  const leader = [...s.players].sort((a, b) => s.ownerships.filter((o) => o.ownerId === b.id).length - s.ownerships.filter((o) => o.ownerId === a.id).length)[0]
  const items: [string, string][] = [['Dinheiro com os jogadores', money(circ)]]
  if (!s.config.moneyOnly) {
    items.push(['Títulos com dono', `${sold} de ${total}`])
    if (leader && sold > 0) items.push(['Mais títulos', leader.name])
    if (houses != null) items.push(['Estoque do banco', `${houses} casas · ${hotels} hotéis`])
  }
  if (biggest.amount > 0) items.push(['Maior operação', money(biggest.amount)])
  items.push(['Jogadores na partida', `${active.length} de ${s.players.length}`])
  return (
    <div className="tv-stat-row">
      {items.map(([k, v]) => <div key={k} className="tv-stat"><span>{k}</span><b className="num">{v}</b></div>)}
    </div>
  )
}
