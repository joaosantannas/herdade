import { ThemePicker } from '../ui/ThemePicker'
import { TextSizePicker } from '../ui/TextSize'
import { SoundPicker } from '../ui/SoundPicker'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDesk } from '../app/media'
import { store, useStore } from '../app/store'
import { nfcSupported, scanCards } from '../device/nfc'
import { type GameState, type Proposal, nameOf, ownedBy } from '../game/model'
import * as R from '../game/rules'
import { IBank, IBell, IBuild, IDown, IRealty, IEstate, IGear, IHome, ISwap, IStatement, IUp, NfcCardArt } from '../ui/icons'
import { Chevron, Dot, TopBar, TxnLine, money, playerColor } from '../ui/kit'
import { DiceBox } from '../ui/Dice'
import { TableMenuLogo } from '../ui/TableMenu'

const ALL_TABS = ['panel', 'statement', 'estate', 'settings'] as const
type TabId = (typeof ALL_TABS)[number]
/** Na mesa só de transações não há imóveis, então a aba Patrimônio some. */
const tabsFor = (s: GameState | null): readonly TabId[] => (s?.config.moneyOnly ? ALL_TABS.filter((t) => t !== 'estate') : ALL_TABS)
/** Aba mostrada antes da troca: a barra anima a partir dela. */
let lastTab: TabId | null = null
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Tabs({ current }: { current: TabId }) {
  const app = useStore()
  const root = useRef<HTMLDivElement>(null)
  const TAB_ORDER = tabsFor(app.state)
  const idx = TAB_ORDER.indexOf(current)
  const fromIdx = lastTab ? TAB_ORDER.indexOf(lastTab) : idx
  const [shown, setShown] = useState(fromIdx)

  // Desliza o círculo da aba anterior até a atual e entra o conteúdo pelo lado certo.
  useLayoutEffect(() => {
    const screen = root.current?.parentElement
    if (fromIdx !== idx && screen && !reduceMotion()) screen.classList.add(idx > fromIdx ? 'tab-in-right' : 'tab-in-left')
    lastTab = current
    const id = requestAnimationFrame(() => setShown(idx))
    return () => cancelAnimationFrame(id)
  }, [current])

  const goTo = (i: number) => { if (i >= 0 && i < TAB_ORDER.length && i !== idx) app.replace({ name: TAB_ORDER[i] }) }

  // Trocar de aba deslizando o dedo para os lados.
  useEffect(() => {
    let x0 = 0, y0 = 0, t0 = 0, ok = false
    const start = (e: TouchEvent) => {
      const t = e.touches[0]
      const target = e.target as HTMLElement
      // Fora das bordas (gesto de voltar do celular), de campos e de áreas que rolam para o lado.
      ok = e.touches.length === 1 && t.clientX > 24 && t.clientX < innerWidth - 24 && !target.closest('input, textarea, select, .sheet, [data-no-swipe]')
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now()
    }
    const end = (e: TouchEvent) => {
      if (!ok) return
      const t = e.changedTouches[0]
      const dx = t.clientX - x0, dy = t.clientY - y0
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 600) goTo(dx < 0 ? idx + 1 : idx - 1)
    }
    addEventListener('touchstart', start, { passive: true })
    addEventListener('touchend', end, { passive: true })
    return () => { removeEventListener('touchstart', start); removeEventListener('touchend', end) }
  }, [idx])

  const tab = (id: TabId, label: string, Icon: (p: { size?: number }) => JSX.Element) => (
    <button className={current === id ? 'on' : ''} aria-current={current === id ? 'page' : undefined} title={label} onClick={() => app.replace({ name: id })}>
      <Icon size={28} /><span className="tab-label">{label}</span>
    </button>
  )
  return (
    <div className="tabs" ref={root}>
      <nav aria-label="Navegação principal">
        <span className="tab-pill" aria-hidden="true" style={{ transform: `translateX(${shown * 72}px)` }} />
        {tab('panel', 'Início', IHome)}
        {tab('statement', 'Extrato', IStatement)}
        {TAB_ORDER.includes('estate') && tab('estate', 'Patrimônio', IEstate)}
        {tab('settings', 'Ajustes', IGear)}
      </nav>
    </div>
  )
}

export function pendingApprovalsFor(s: GameState, me: string) {
  const amBanker = s.players.find((p) => p.id === me)?.isBanker
  return s.requests.filter((r) => r.status === 'PENDING' && (s.players.find((p) => p.id === r.playerId)?.isBanker ? r.playerId !== me || !!s.config.sandbox : amBanker))
}

/** 2 · Painel (e 13 · Detenção, que é um estado do painel). */
export function PanelScreen() {
  const app = useStore()
  const desk = useDesk()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const b = R.board(s)
  const incomingDeals = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId)
  const toClose = s.proposals.filter((p) => p.status === 'AWAITING_TAP' && p.fromId === app.myId)
  const pending = pendingApprovalsFor(s, app.myId)
  const notifications = pending.length + incomingDeals.length + toClose.length
  const myTxns = s.txns.filter((t) => (t.fromId === app.myId || t.toId === app.myId) && t.amount > 0).slice(desk ? -5 : -3).reverse()
  const others = s.players.filter((p) => p.id !== app.myId)
  const openForMe = s.charges.filter((c) => c.status === 'OPEN' && c.payerId === app.myId)

  return (
    <div className="screen with-tabs" style={{ paddingLeft: 0, paddingRight: 0 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className="panel-monogram"><TableMenuLogo /></span>
          <div>
            <div style={{ fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600 }}>{s.config.sandbox ? 'Mesa de teste' : `Partida de ${s.players.find((p) => p.isBanker)?.name}`}</div>
            <div style={{ fontSize: '0.8125rem', lineHeight: '16px', color: 'var(--ink-muted)' }}>Rodada {s.round} · {s.config.moneyOnly ? 'Apenas transações' : b.name}</div>
          </div>
        </div>
        <button className="iconbtn" aria-label={`Notificações${notifications ? `: ${notifications}` : ''}`} onClick={() => app.go({ name: incomingDeals.length || toClose.length ? 'deals' : 'approvals' })}>
          <IBell />
          {notifications > 0 && <span className="badge-dot" />}
        </button>
      </header>

      <section style={{ padding: '2rem 1.5rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="overline">Saldo disponível</div>
          {me.jail ? <span className="seal outline-ink">Detido</span> : s.turnPlayerId === app.myId ? <span className="seal seal-11">Sua vez</span> : null}
        </div>
        <h1 className="balance" style={{ marginTop: '0.5rem' }}>{money(me.balance)}</h1>
        {!s.config.moneyOnly && <div className="caption" style={{ marginTop: '0.375rem' }}>
          Patrimônio total <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{money(R.patrimony(s, app.myId))}</span> · {ownedBy(s, app.myId).length} {ownedBy(s, app.myId).length === 1 ? 'propriedade' : 'propriedades'}
        </div>}
        <div className="hairline-gold" style={{ marginTop: '1.5rem' }} />
      </section>

      <div style={{ padding: '0 1.5rem' }}>
        {app.auditAlerts.length > 0 && (
          <div className="alert danger audit-alert" role="alert" style={{ marginBottom: '0.75rem', cursor: 'default', alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div className="body neg" style={{ fontWeight: 600 }}>Saldo alterado sem registro no extrato</div>
              <div className="caption" style={{ marginTop: '0.25rem' }}>
                {app.auditAlerts.flatMap((a) => a.changes).map((c, i) => (
                  <span key={i} style={{ display: 'block' }}>{c.name}: {c.diff > 0 ? '+' : '−'}{money(Math.abs(c.diff))}</span>
                ))}
              </div>
              <div className="caption" style={{ marginTop: '0.375rem' }}>Toda mudança de saldo deveria aparecer no extrato. Confira com a mesa antes de continuar.</div>
              <button className="link" style={{ marginTop: '0.5rem' }} onClick={() => app.dismissAudit()}>Entendi</button>
            </div>
          </div>
        )}
        <DiceBox s={s} />
        {me.bankrupt && (
          <div className="alert danger" style={{ marginBottom: '0.75rem', cursor: 'default' }}>
            <div style={{ flex: 1 }}>
              <div className="body neg" style={{ fontWeight: 600 }}>Você declarou falência</div>
              <div className="caption">{me.isBanker ? 'Você saiu da disputa, mas como banqueiro continua aprovando os pedidos e cuidando dos leilões.' : 'Você saiu da disputa e acompanha a mesa até o fim. Ninguém pode cobrar, pagar ou negociar com você.'}</div>
            </div>
          </div>
        )}
        {s.auction && !me.bankrupt && (
          <button className="alert" style={{ marginBottom: '0.75rem' }} onClick={() => app.go({ name: 'bank' })}>
            <div style={{ flex: 1, textAlign: 'left' }}>
              <div className="body" style={{ fontWeight: 600 }}>Leilão aberto · {R.auctionName(s, s.auction)}</div>
              <div className="caption">{s.auction.highestBidderId ? `Lance atual ${money(s.auction.highestBid)} de ${nameOf(s, s.auction.highestBidderId)}` : 'Ainda sem lances'}{(s.auctionQueue?.length ?? 0) > 0 ? ` · mais ${s.auctionQueue!.length} na fila` : ''}</div>
            </div>
            <Chevron />
          </button>
        )}
        {openForMe.map((c) => (
          <button key={c.id} className="alert" onClick={() => app.go({ name: 'pay', chargeId: c.id })}>
            <div style={{ flex: 1 }}>
              <div className="body gold" style={{ fontWeight: 600 }}>Cobrança de {nameOf(s, c.receiverId)}</div>
              <div className="caption">{money(c.amount)} · {c.reason}</div>
            </div>
            <Chevron />
          </button>
        ))}
        {toClose.map((p) => <CloseDealBox key={p.id} s={s} p={p} />)}
        {me.jail && <JailBox />}
      </div>

      {!me.bankrupt && <nav aria-label="Ações" className="quick" style={{ padding: '0 1.5rem' }}>
        <button onClick={() => app.go({ name: 'charge' })}><IDown size={22} color="var(--gold)" />Cobrar</button>
        <button onClick={() => (openForMe[0] ? app.go({ name: 'pay', chargeId: openForMe[0].id }) : app.go({ name: 'scan' }))}>
          <IUp size={22} color="var(--gold)" />Pagar{openForMe.length > 0 && <span className="badge-dot" />}
        </button>
        {!s.config.moneyOnly && <button onClick={() => app.go({ name: 'deals' })}><ISwap size={22} color="var(--gold)" />Negociar{incomingDeals.length > 0 && <span className="badge-dot" />}</button>}
        <button onClick={() => app.go({ name: 'bank' })}><IBank size={22} color="var(--gold)" />Banco{pending.length > 0 && <span className="badge-dot" />}</button>
        {!s.config.moneyOnly && <button onClick={() => app.go({ name: 'realty' })}><IRealty size={22} color="var(--gold)" />Imobiliária</button>}
        {!s.config.moneyOnly && <button onClick={() => app.go({ name: 'build' })}><IBuild size={22} color="var(--gold)" />Construtora</button>}
      </nav>}
      {!me.bankrupt && !me.jail && !s.config.moneyOnly && <JailButton />}
      {!me.bankrupt && !s.config.sandbox && !s.config.moneyOnly && (
        <div className="jail-row" style={{ padding: '0.5rem 1.5rem 0' }}>
          <button className="btn-bankrupt" onClick={() => app.go({ name: 'bankruptcy' })}>Declarar falência</button>
        </div>
      )}
      {me.bankrupt && me.isBanker && (
        <div style={{ padding: '0 1.5rem' }}>
          <button className="btn-secondary" onClick={() => app.go({ name: 'bank' })}>Cuidar do banco{pending.length > 0 ? ` · ${pending.length} ${pending.length === 1 ? 'pedido' : 'pedidos'}` : ''}</button>
        </div>
      )}

      {s.players.length > 1 && <section className="panel-mesa" style={{ padding: '1.5rem 1.5rem 0' }}>
        <div className="overline" style={{ marginBottom: '0.5rem' }}>Mesa</div>
        <div className="panel">
          {others.map((p) => (
            <button key={p.id} className="row" onClick={() => app.go({ name: 'newDeal', toId: p.id })} disabled={p.bankrupt || me.bankrupt || !!s.config.moneyOnly} aria-label={`${p.name}, ${money(p.balance)}${s.config.moneyOnly ? '' : '. Propor negócio'}`}>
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

      <section style={{ padding: '1.25rem 1.5rem 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.5rem' }}>
          <div className="overline">Últimas operações</div>
          <a href="#" style={{ fontSize: '0.8125rem' }} onClick={(e) => { e.preventDefault(); app.replace({ name: 'statement' }) }}>Ver extrato</a>
        </div>
        {myTxns.length === 0 ? <p className="caption">Nenhuma operação ainda.</p> : myTxns.map((t) => <TxnLine key={t.id} s={s} t={t} me={app.myId} />)}
      </section>

      <div className="end-turn" style={{ padding: '1.25rem 1.5rem 0' }}>
        {s.turnPlayerId === app.myId && !me.bankrupt ? (
          <button className={desk ? 'btn-primary' : 'btn-gold'} onClick={() => app.dispatch({ t: 'endTurn' })}>Encerrar minha vez</button>
        ) : me.isBanker && s.turnPlayerId ? (
          <button className="link" onClick={() => app.dispatch({ t: 'endTurn' })}>Encerrar a vez de {nameOf(s, s.turnPlayerId)}</button>
        ) : null}
      </div>
      <Discover />
      <Tabs current="panel" />
    </div>
  )
}

const SITE = 'https://joaosantannas.github.io/herdade/'

/** Descubra mais: blocos com outras funcionalidades. */
function Discover() {
  const app = useStore()
  const invite = async () => {
    const text = 'Conheça o Herdade: o banco digital para jogos de tabuleiro. Cobranças, aluguéis e cartões por aproximação, sem notas de papel.'
    try {
      if (navigator.share) { await navigator.share({ title: 'Herdade', text, url: SITE }); return }
    } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    try { await navigator.clipboard.writeText(SITE); app.say('Link copiado. É só colar para seus amigos.') }
    catch { app.say(SITE) }
  }
  return (
    <section className="discover">
      <div className="overline" style={{ padding: '0 1.5rem' }}>Descubra mais</div>
      <div className="discover-row">
        <article className="discover-card">
          <img src={import.meta.env.BASE_URL + 'indique.webp'} alt="Duas pessoas rindo; uma delas mostra um cartão Herdade" loading="lazy" />
          <div className="discover-body">
            <h3 className="title">Indique o Herdade para amigos</h3>
            <p className="caption">Mostre como é simples controlar o dinheiro da partida pelo celular.</p>
            <div className="grow" />
            <button className="btn-gold sm" onClick={invite}>Indicar amigos</button>
          </div>
        </article>
        <article className="discover-card">
          <img src={import.meta.env.BASE_URL + 'vantagens.webp'} alt="Família rindo em volta de um tabuleiro, cada um com o celular na mesa" loading="lazy" style={{ objectPosition: '50% 45%' }} />
          <div className="discover-body">
            <h3 className="title">Por que jogar com o Herdade</h3>
            <p className="caption">Sem notas espalhadas, sem conta errada e sem discussão sobre quem pagou.</p>
            <div className="grow" />
            <button className="btn-gold sm" onClick={() => app.go({ name: 'perks' })}>Ver vantagens</button>
          </div>
        </article>
        <article className="discover-card">
          <img src={import.meta.env.BASE_URL + 'instagram.webp'} alt="Rapaz sorrindo no sofá, olhando o celular" loading="lazy" style={{ objectPosition: '60% 30%' }} />
          <div className="discover-body">
            <h3 className="title">Siga o Herdade no Instagram</h3>
            <p className="caption">Novidades, dicas de partida e tutoriais em @jogueherdade.</p>
            <div className="grow" />
            <a className="btn-gold sm" href="https://www.instagram.com/jogueherdade/" target="_blank" rel="noopener noreferrer">Seguir @jogueherdade</a>
          </div>
        </article>
      </div>
    </section>
  )
}

const PERKS: [string, string][] = [
  ['Contas certas', 'Aluguéis, construções e hipotecas são calculados sozinhos, seguindo as regras da mesa.'],
  ['Partida mais rápida', 'Cobrar e pagar leva segundos, por cartão ou QR code. Ninguém fica contando notas.'],
  ['Tudo registrado', 'O extrato mostra cada operação, e o Desfazer corrige um engano.'],
  ['Sem trapaça', 'Quem paga confirma no próprio celular, e os aparelhos avisam se um saldo for mexido sem registro.'],
  ['Nada se perde', 'A partida continua se alguém sair ou a internet cair, e volta de onde parou.'],
  ['Para todos', 'Tema claro ou escuro, texto maior para quem precisa e telão na TV para a mesa toda.'],
]

/** Vantagens de jogar com o Herdade (aberta pelo Descubra mais). */
export function PerksScreen() {
  const app = useStore()
  return (
    <div className="screen">
      <TopBar title="Descubra mais" />
      <img className="perks-photo" src={import.meta.env.BASE_URL + 'vantagens.webp'} alt="" />
      <h1 className="h1" style={{ marginTop: '1.25rem' }}>Por que jogar com o Herdade</h1>
      <p className="lead">O tabuleiro continua o mesmo. O dinheiro fica mais simples.</p>
      <div className="panel" style={{ marginTop: '1.25rem' }}>
        {PERKS.map(([t, d]) => (
          <div key={t} className="row perk-row">
            <span className="perk-mark" aria-hidden="true" />
            <span className="fill">
              <span className="body" style={{ display: 'block', fontWeight: 600 }}>{t}</span>
              <span className="caption" style={{ display: 'block', marginTop: '0.125rem' }}>{d}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="grow" style={{ minHeight: '1.5rem' }} />
      <button className="btn-primary" onClick={() => app.back()}>Voltar ao painel</button>
    </div>
  )
}

/** Parte de baixo da tela 13 · Detenção. */
function JailBox() {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const j = me.jail!
  const max = s.config.maxJailRounds
  const canBail = j.failedAttempts >= max
  return (
    <section className="sunken-box" style={{ marginBottom: '1.25rem', padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 className="heading">Na Detenção</h2>
        <div role="img" aria-label={`Tentativa ${j.failedAttempts} de ${max}`} style={{ display: 'flex', gap: '0.375rem' }}>
          {Array.from({ length: max }, (_, i) => (
            <span key={i} style={{ width: '0.625rem', height: '0.625rem', borderRadius: '50%', ...(i < j.failedAttempts ? { background: 'var(--gold)' } : { border: '1px solid var(--line-strong)' }) }} />
          ))}
        </div>
      </div>
      <p className="caption" style={{ margin: '0.375rem 0 0' }}>Rodada {Math.min(j.failedAttempts + 1, max)} de {max}. Seu peão não anda, mas você continua negociando, cobrando aluguel e construindo.</p>
      <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {s.config.dice?.enabled ? <p className="caption" style={{ margin: '0 0 0.25rem' }}>Na sua vez, jogue os dados no topo do painel: com dupla, você sai.</p> : <>
        <button className="btn-gold soft" onClick={() => app.dispatch({ t: 'leaveJailByDoubles' })}>Tirei uma dupla nos dados</button>
        {!canBail && <button className="btn-secondary" onClick={() => app.dispatch({ t: 'jailAttemptFailed' })}>Não tirei dupla</button>}
        </>}
        <button className="btn-secondary" disabled={me.habeasCorpus === 0} onClick={() => app.dispatch({ t: 'useHabeasCorpus' })}>
          {me.habeasCorpus > 0 ? 'Usar Habeas Corpus' : 'Usar Habeas Corpus · você não tem'}
        </button>
        <button className="btn-secondary" disabled={!canBail} onClick={() => { app.dispatch({ t: 'requestBank', op: { t: 'bail' } }); app.say('Pedido de fiança enviado ao banqueiro') }}>
          Pagar fiança {money(s.config.bail)}{canBail ? '' : ` · na ${max}ª rodada`}
        </button>
      </div>
    </section>
  )
}

/** Quem propôs fecha o negócio encostando o cartão de quem aceitou. */
export function CloseDealBox({ s, p }: { s: GameState; p: Proposal }) {
  const app = useStore()
  const [reading, setReading] = useState(false)
  const other = nameOf(s, p.toId)
  const hasCard = Object.values(s.cards).includes(p.toId)
  const useCard = nfcSupported() && hasCard
  useEffect(() => {
    if (!reading) return
    return scanCards(
      (cardId) => {
        const owner = s.cards[cardId]
        if (!owner) { app.say('Este cartão não está cadastrado nesta mesa'); return }
        app.dispatch({ t: 'closeDeal', proposalId: p.id, cardPlayerId: owner })
        setReading(false)
      },
      (m) => { app.say(m); setReading(false) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading])
  return (
    <section className="sunken-box" style={{ marginBottom: '0.75rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center' }}>
      <NfcCardArt size={72} />
      <div>
        <div className="title">{other} aceitou o negócio</div>
        <div className="caption" style={{ marginTop: '0.25rem' }}>
          {useCard ? `Para fechar, encoste o cartão de ${other} nas costas deste celular.`
            : hasCard ? 'Este aparelho não lê NFC: o negócio fecha pelo aceite na tela.'
            : `${other} não tem cartão gravado: o negócio fecha pelo aceite na tela.`}
        </div>
      </div>
      {useCard ? (
        <button className="btn-gold" onClick={() => setReading(true)} disabled={reading}>{reading ? 'Aguardando o cartão…' : 'Encostar o cartão'}</button>
      ) : (
        <button className="btn-gold" onClick={() => app.dispatch({ t: 'closeDeal', proposalId: p.id, cardPlayerId: null })}>Fechar negócio</button>
      )}
    </section>
  )
}

/** Ajustes (aba do design; esta tela não existe no design). */
export function SettingsScreen() {
  const app = useStore()
  const desk = useDesk()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const isHost = app.session?.isHost
  return (
    <div className="screen with-tabs">
      <TopBar title="Ajustes" back={false} />
      <h1 className="h1" style={{ marginTop: '1.5rem' }}>Mesa {s.tableCode.slice(0, 3)} {s.tableCode.slice(3)}</h1>
      <p className="lead">{me.name}{me.isBanker ? ' · banqueiro' : ''} · {app.session?.status === 'online' ? 'conectado' : 'reconectando…'}</p>
      <div className="panel" style={{ marginTop: '1.25rem' }}>
        {!s.config.moneyOnly && <button className="row" onClick={() => app.go({ name: 'board' })}><span className="fill body">Tabuleiro e donos</span><Chevron /></button>}
        {me.isBanker && !desk && <button className="row" onClick={() => app.go({ name: 'cards' })}><span className="fill body">Gravar cartões</span><Chevron /></button>}
        {isHost && <button className="row" onClick={() => app.undo()}><span className="fill body">Desfazer última operação</span><Chevron /></button>}
        {isHost && (
          <button className="row" onClick={() => { if (confirm('Encerrar a partida? Vence quem tiver o maior patrimônio agora. Não dá para desfazer.')) app.dispatch({ t: 'endGame' }) }}>
            <span className="fill body">Encerrar partida</span><Chevron />
          </button>
        )}
        <div className="row"><ThemePicker /></div>
        <div className="row"><TextSizePicker /></div>
        <div className="row"><SoundPicker /></div>
        <button className="row" onClick={() => app.go({ name: 'privacy' })}><span className="fill body">Privacidade</span><Chevron /></button>
        <button className="row" onClick={() => { if (confirm('Apagar tudo o que o Herdade guardou neste aparelho? Você sairá da mesa' + (isHost ? ' e ela será fechada para todos' : '') + '.')) app.wipe() }}><span className="fill body">Apagar meus dados deste aparelho</span><Chevron /></button>
        {s.phase === 'PLAYING' && !me.bankrupt && !s.config.sandbox && !s.config.moneyOnly && (
          <button className="row" onClick={() => app.go({ name: 'bankruptcy' })}><span className="fill body">Declarar falência</span><Chevron /></button>
        )}
        <button className="row" onClick={() => { if (confirm(isHost ? 'Sair e fechar a mesa para todos?' : 'Sair da mesa?')) app.leave() }}>
          <span className="fill body neg">{isHost ? 'Fechar a mesa' : 'Sair da mesa'}</span>
        </button>
      </div>
      {isHost && <p className="caption" style={{ marginTop: '1rem' }}>Este aparelho é o cofre da mesa: deixe o site aberto durante a partida. Se fechar sem querer, abra de novo que a partida volta.</p>}
      <p className="caption version">Herdade · versão {__APP_VERSION__} · © 2026 João Santanna</p>
      <Tabs current="settings" />
    </div>
  )
}

export function BoardScreen() {
  const app = useStore()
  const s = app.state!
  const b = R.board(s)
  return (
    <div className="screen">
      <TopBar title={`Tabuleiro · ${b.name}`} />
      <div className="panel" style={{ marginTop: '1rem' }}>
        {b.spaces.map((sp) => {
          const d = sp.deedId ? R.deed(s, sp.deedId) : null
          const o = d ? s.ownerships.find((x) => x.deedId === d.id) : null
          let sub = sp.note ?? ''
          if (d && !o) sub = `Livre · ${money(d.price)}`
          if (d && o) sub = nameOf(s, o.ownerId) + (d.kind === 'PROPERTY' ? ` · ${d.levels![o.level].name}` : '') + (o.mortgaged ? ' · hipotecada' : d.kind === 'COMPANY' ? ` · dados × ${money(d.diceMultipliers![0])}` : ` · aluguel ${money(R.rent(s, d.id))}`)
          return (
            <div className="row" key={sp.position}>
              <span className="caption" style={{ width: '1.375rem' }}>{sp.position}</span>
              {d && <span className="bar" style={{ background: R.group(s, d.groupId).color }} />}
              <span className="fill"><span className="body" style={{ display: 'block' }}>{sp.name}</span><span className="caption">{sub}</span></span>
              {o && <Dot color={playerColor(s.players.find((p) => p.id === o.ownerId)!.colorIndex)} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export { store }

/** Botão verde do painel para ir à Detenção (casa "Vá para a Detenção"). Pede um segundo toque. */
function JailButton() {
  const app = useStore()
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <div className="jail-row" style={{ padding: '0.75rem 1.5rem 0' }}>
      <button className="btn-jail" onClick={() => {
        if (!armed) { setArmed(true); return }
        app.dispatch({ t: 'goToJail', reason: 'caiu na casa Vá para a Detenção' })
        setArmed(false)
      }}>{armed ? 'Toque de novo para confirmar' : 'Ir para a Detenção'}</button>
    </div>
  )
}
