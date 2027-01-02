import { useEffect, useRef, useState } from 'react'
import { useStore } from '../app/store'
import { playNotice } from '../app/sound'
import { nameOf } from '../game/model'
import * as R from '../game/rules'
import { IGavel } from '../ui/icons'
import { Dot, MoneyInput, TopBar, money, playerColor } from '../ui/kit'

/** Leilão em vez, como nos jogos de tabuleiro digitais: cada um, na ordem, cobre o lance ou desiste; vence quem sobrar. */
export function AuctionScreen() {
  const app = useStore()
  const s = app.state!
  const a = s.auction
  const me = s.players.find((p) => p.id === app.myId)!
  const base = a ? Math.max(a.highestBid, (a.minBid ?? 0) - 1) : 0
  const [custom, setCustom] = useState(0)
  useEffect(() => { setCustom(0) }, [a?.highestBid])
  if (!a) {
    return (
      <div className="screen">
        <TopBar title="Leilão" />
        <h1 className="h1" style={{ marginTop: '1.5rem' }}>Nenhum leilão aberto</h1>
        <p className="lead">O resultado do último leilão está no extrato.</p>
        <button className="btn-secondary" style={{ marginTop: '1.5rem' }} onClick={() => app.back()}>Voltar</button>
      </div>
    )
  }
  const d = a.deedId ? R.deed(s, a.deedId) : null
  const myTurn = a.turn === app.myId
  const passed = a.passed ?? []
  const inIt = (a.order ?? []).includes(app.myId) && !passed.includes(app.myId)
  const steps = [10_000, 50_000, 100_000]
  const bid = (v: number) => app.dispatch({ t: 'bid', amount: v })
  const lastBidOf = (id: string) => [...(a.bids ?? [])].reverse().find((b) => b.playerId === id)
  return (
    <div className="screen auction-screen">
      <TopBar title="Leilão" right={<span className="seal">Banco</span>} />
      <div className="overline" style={{ marginTop: '1.5rem', color: 'var(--gold)' }}>Em leilão</div>
      <h1 className="h1" style={{ marginTop: '0.25rem' }}>{R.auctionName(s, a)}</h1>
      <p className="caption">{d ? `Preço de tabela ${money(d.price)}` : a.minBid ? `Lance mínimo ${money(a.minBid)}` : 'Sem lance mínimo'}</p>

      <section className="panel gold auction-high" aria-live="polite">
        <div className="overline">Maior lance</div>
        <div className="balance num">{a.highestBidderId ? money(a.highestBid) : '—'}</div>
        <div className="caption">{a.highestBidderId ? `de ${nameOf(s, a.highestBidderId)}` : 'Ninguém deu lance ainda'}</div>
      </section>

      <div className={'auction-turn' + (myTurn ? ' mine' : '')} aria-live="polite">
        {myTurn ? 'Sua vez: cubra o lance ou desista' : a.turn ? `Vez de ${nameOf(s, a.turn)}` : 'Fechando o leilão…'}
      </div>

      {myTurn && (
        <section className="auction-controls">
          <div className="auction-steps">
            {steps.map((st) => { const v = Math.max(base + st, a.minBid ?? 0); return <button key={st} className="btn-secondary" disabled={v > me.balance} onClick={() => bid(v)}><span className="num">{money(v)}</span><small>+ {money(st)}</small></button> })}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginTop: '0.75rem' }}>
            <div style={{ flex: 1 }}><MoneyInput label="Outro valor" value={custom} onChange={setCustom} onEnter={() => custom > a.highestBid && bid(custom)} /></div>
            <button className="btn-gold sm" style={{ height: '3rem' }} disabled={custom <= a.highestBid} onClick={() => bid(custom)}>Dar lance</button>
          </div>
          <button className="btn-secondary danger" style={{ marginTop: '0.75rem' }} onClick={() => app.dispatch({ t: 'passAuction' })}>Desistir</button>
        </section>
      )}
      {!myTurn && inIt && <p className="caption" style={{ marginTop: '0.75rem' }}>Espere a sua vez. Você pode desistir quando ela chegar.</p>}
      {!inIt && !myTurn && passed.includes(app.myId) && <p className="caption" style={{ marginTop: '0.75rem' }}>Você desistiu deste leilão.</p>}

      <div className="overline" style={{ marginTop: '1.75rem' }}>Participantes</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        {(a.order ?? []).map((id) => {
          const p = s.players.find((x) => x.id === id)!
          const lb = lastBidOf(id)
          const st = passed.includes(id) ? 'Desistiu' : a.highestBidderId === id ? 'Maior lance' : a.turn === id ? 'Na vez' : lb ? 'Coberto' : 'Aguardando'
          return (
            <div key={id} className={'row' + (a.turn === id ? ' on' : '')} style={{ padding: '0.625rem 1rem', opacity: passed.includes(id) ? 0.55 : 1 }}>
              <Dot color={playerColor(p.colorIndex)} />
              <span className="fill body">{p.name}{id === app.myId ? ' (você)' : ''}</span>
              <span className="caption" style={{ marginRight: '0.75rem', color: a.highestBidderId === id ? 'var(--gold)' : undefined }}>{st}</span>
              <span className="body num">{lb ? money(lb.amount) : '—'}</span>
            </div>
          )
        })}
      </div>

      <div className="overline" style={{ marginTop: '1.5rem' }}>Lances</div>
      {(a.bids ?? []).length === 0 ? <p className="caption" style={{ marginTop: '0.5rem' }}>Nenhum lance ainda.</p> : (
        <div className="panel" style={{ marginTop: '0.5rem' }}>
          {[...(a.bids ?? [])].reverse().map((b, i) => (
            <div key={i} className="row" style={{ padding: '0.5rem 1rem' }}>
              <span className="fill caption" style={{ color: 'var(--ink)' }}>{nameOf(s, b.playerId)}</span>
              <span className="body num" style={{ fontWeight: i === 0 ? 600 : 400, color: i === 0 ? 'var(--gold)' : undefined }}>{money(b.amount)}</span>
            </div>
          ))}
        </div>
      )}
      {me.isBanker && <button className="link" style={{ marginTop: '1.25rem' }} onClick={async () => { if (await app.ask(a.highestBidderId ? `Encerrar agora e vender para ${nameOf(s, a.highestBidderId)} por ${money(a.highestBid)}?` : 'Encerrar o leilão sem venda?')) app.dispatch({ t: 'closeAuction' }) }}>Encerrar agora (se alguém saiu da mesa)</button>}
    </div>
  )
}

/** Aviso em todas as telas enquanto há leilão: toca ao abrir e quando chega a sua vez. */
export function AuctionAlert() {
  const app = useStore()
  const s = app.state
  const a = s?.auction
  const seq = useRef<number | null>(null)
  const turn = useRef<string | null>(null)
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (!a) { seq.current = null; turn.current = null; return }
    if (seq.current !== a.seq) { seq.current = a.seq ?? 0; turn.current = a.turn ?? null; setFresh(true); setTimeout(() => setFresh(false), 6000); playNotice('auction'); try { navigator.vibrate?.([80, 60, 80]) } catch { /* nada */ } return }
    if (a.turn !== turn.current) { turn.current = a.turn ?? null; if (a.turn === app.myId) { playNotice('turn'); try { navigator.vibrate?.(60) } catch { /* nada */ } } }
  }, [a?.seq, a?.turn])
  if (!s || !a || s.phase !== 'PLAYING' || app.screen.name === 'auction') return null
  const mine = a.turn === app.myId
  if (!mine && !fresh) return null
  return (
    <button className={'auction-alert' + (mine ? ' mine' : '')} onClick={() => app.go({ name: 'auction' })}>
      <IGavel size={20} color={mine ? 'var(--on-gold)' : 'var(--gold)'} />
      <span className="fill"><b>{mine ? 'Sua vez no leilão' : 'Leilão aberto'}</b> · {R.auctionName(s, a)}</span>
      <span className="caption">{mine ? 'Dar lance' : 'Ver'}</span>
    </button>
  )
}
