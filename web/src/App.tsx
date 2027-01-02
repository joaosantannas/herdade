import { HowToScreen } from './screens/HowTo'
import { AuctionAlert, AuctionScreen } from './screens/Auction'
import { TvJoinScreen, TvScreen, isTv } from './screens/Tv'
import { BoardEditorScreen } from './screens/BoardEditor'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AskSheet } from './ui/visual'
import { dragHandlers, slideOut } from './ui/drag'
import { playApproved, playNotice } from './app/sound'
import { useDesk, useWide } from './app/media'
import { type Screen, store, useStore } from './app/store'
import { parseLink } from './device/qr'
import { ApprovalsScreen, BankScreen, BuildScreen, BuyConfirmScreen, RealtyScreen } from './screens/Bank'
import { DealsScreen, NewDealScreen } from './screens/Deals'
import { BankruptcyScreen, EndScreen, EstateScreen } from './screens/Estate'
import { ChargeScreen, PayScreen, ReceiptScreen, ScanScreen, StatementScreen } from './screens/Money'
import { DeskShell } from './screens/Desk'
import { PrivacyScreen } from './screens/Privacy'
import { BoardScreen, PanelScreen, SettingsScreen, PerksScreen } from './screens/Panel'
import { CardsScreen, ConfigureScreen, ConnectingScreen, HomeScreen, JoinScreen, LobbyScreen, StartScreen } from './screens/Setup'

let booted = false
const inGame = new Set(['panel', 'charge', 'pay', 'scan', 'receipt', 'bank', 'approvals', 'auction', 'build', 'deals', 'newDeal', 'statement', 'estate', 'settings', 'board', 'buyConfirm', 'bankruptcy', 'realty'])

/** Lê ?mesa= e ?cobranca= do endereço (QR da mesa ou de cobrança lido pela câmera do celular). */
function readLink() {
  const { mesa, cobranca } = parseLink(location.href)
  if (!mesa) return
  history.replaceState(null, '', location.pathname)
  const s = store.state
  if (s && s.tableCode === mesa) {
    if (cobranca) {
      store.dispatch({ t: 'assignChargePayer', chargeId: cobranca, payerId: store.myId, via: 'qr' })
      store.seenCharges.add(cobranca)
      store.go({ name: 'pay', chargeId: cobranca })
    }
  } else {
    store.replace({ name: 'join', code: mesa })
  }
}

export function App() {
  const app = useStore()
  const desk = useDesk()
  const wide = useWide()
  const s = app.state
  const screen = app.screen

  // Primeira carga: volta para a partida salva e trata links.
  useEffect(() => {
    if (booted) return
    booted = true
    const resumed = app.resume()
    readLink()
    // Smart TV reconhecida: abre direto no modo telão (dá para voltar ao início).
    let skip = false
    try { skip = !!sessionStorage.getItem('herdade.tvSkip') } catch { /* nada */ }
    if (!resumed && store.screen.name === 'home' && isTv() && !skip) app.replace({ name: 'tvJoin' })
    // Botão voltar do Android/navegador volta uma tela dentro do app.
    history.pushState({ herdade: 1 }, '')
    // Nunca sai do app sem querer: fecha a folha aberta, volta uma tela, volta ao painel a partir das outras abas
    // e, no painel ou na tela inicial, pede um segundo gesto em até 2 segundos para sair.
    let leaveAt = 0
    const onPop = () => {
      const stay = () => history.pushState({ herdade: 1 }, '')
      if (store.closeTopLayer()) return stay()
      if (store.stack.length > 1) { store.back(); return stay() }
      const st = store.state
      const name = store.screen.name
      if (st?.phase === 'PLAYING' && ['statement', 'estate', 'settings'].includes(name)) { store.replace({ name: 'panel' }); return stay() }
      if (Date.now() - leaveAt < 2000) { history.back(); return }
      leaveAt = Date.now()
      store.say('Volte de novo para sair do Herdade')
      stay()
    }
    addEventListener('popstate', onPop)
  }, [])

  // A partida começou / terminou: leva todo mundo para a tela certa.
  useEffect(() => {
    if (!s) return
    if (s.phase === 'PLAYING' && screen.name === 'lobby') app.replace({ name: 'panel' })
  }, [s?.phase, screen.name])

  // Cobrança atribuída a mim (cartão lido ou escolhida na lista): abre a tela de pagar.
  useEffect(() => {
    if (!s || s.phase !== 'PLAYING') return
    const c = s.charges.find((x) => x.status === 'OPEN' && x.payerId === app.myId && !app.seenCharges.has(x.id))
    if (c) {
      app.seenCharges.add(c.id)
      if (!(screen.name === 'pay' && screen.chargeId === c.id)) app.go({ name: 'pay', chargeId: c.id })
    }
  }, [s?.version])

  // Minha compra foi aprovada (estava pendente e agora não está mais): toca o som de compra aprovada.
  const waitingBuys = useRef(new Set<string>())
  useEffect(() => {
    if (!s) return
    for (const r of s.requests) {
      if (r.playerId !== app.myId || r.op.t !== 'buy') continue
      if (r.status === 'PENDING') waitingBuys.current.add(r.id)
      else if (waitingBuys.current.delete(r.id) && r.status === 'APPROVED') playApproved()
    }
  }, [s?.version])

  // Proposta de negócio nova para mim: aviso sonoro (só as que chegam depois de abrir o app).
  const seenDeals = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!s) return
    const open = s.proposals.filter((p) => p.status === 'OPEN' && p.toId === app.myId).map((p) => p.id)
    if (seenDeals.current && open.some((id) => !seenDeals.current!.has(id))) { playNotice('proposal'); try { navigator.vibrate?.(60) } catch { /* nada */ } }
    seenDeals.current = new Set([...(seenDeals.current ?? []), ...open])
  }, [s?.version])

  // Cada tela nova abre no topo; ao voltar, a tela de trás volta para onde estava rolada.
  const lastY = useRef(0)
  const scrolls = useRef<number[]>([])
  const prevLen = useRef(app.stack.length)
  useEffect(() => { const on = () => { lastY.current = scrollY }; addEventListener('scroll', on, { passive: true }); return () => removeEventListener('scroll', on) }, [])
  useLayoutEffect(() => {
    const len = app.stack.length, was = prevLen.current
    let y = 0
    if (len > was) scrolls.current[was - 1] = lastY.current
    else if (len < was) y = scrolls.current[len - 1] ?? 0
    scrolls.current.length = Math.min(scrolls.current.length, len)
    prevLen.current = len
    window.scrollTo({ top: y, left: 0, behavior: 'instant' as ScrollBehavior })
    lastY.current = y
  }, [app.stack])

  let view: JSX.Element
  if (screen.name === 'tv') return <TvScreen />
  if (screen.name === 'tvJoin') return <TvJoinScreen />
  if (s?.phase === 'ENDED') view = <EndScreen />
  else if (!s && (inGame.has(screen.name) || screen.name === 'lobby' || screen.name === 'cards')) view = app.session && !app.session.isHost ? <ConnectingScreen /> : <HomeScreen />
  else view = viewFor(screen)
  if (s && s.phase === 'LOBBY' && inGame.has(screen.name)) view = <LobbyScreen />

  // Telas de tarefa sobem como folha branca sobre o fundo escuro; as abas ficam no fundo escuro.
  const sheet = s?.phase === 'PLAYING' && inGame.has(screen.name) && !['panel', 'statement', 'estate', 'settings'].includes(screen.name)
  return (
    <>
      {desk && s?.phase === 'PLAYING' && inGame.has(screen.name)
        ? <DeskShell wide={wide}><main key={screen.name + app.stack.length}>{view}</main></DeskShell>
        : <>
          {sheet && app.peek && app.stack.length > 1 && <div className="behind" aria-hidden="true" {...{ inert: '' }}><div style={{ transform: `translateY(${-(scrolls.current[app.stack.length - 2] ?? 0)}px)` }}>{behindView(app.stack[app.stack.length - 2])}</div></div>}
          <main key={screen.name + app.stack.length} className={sheet ? 'as-sheet' : undefined}>{sheet && <SheetGrab />}{view}</main>
        </>}
      {!desk && s?.phase === 'PLAYING' && !sheet && <CompactTitle key={screen.name} />}
      <AuctionAlert />
      <AskSheet />
      {app.toast && <div className="toast" role="status" aria-live="polite">{app.toast}</div>}
    </>
  )
}

/** Alça das telas de tarefa: arrastar para baixo fecha a folha e volta para a tela de trás. */
function SheetGrab() {
  const target = useRef<HTMLElement | null>(null)
  const grab = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  useEffect(() => { target.current = grab.current?.parentElement?.querySelector(':scope > .screen') ?? null }, [])
  const leave = () => { if (closing.current) return; closing.current = true; store.back(); store.setPeek(false) }
  // Botão físico de voltar: a folha desce (mostrando a tela de trás) antes de voltar.
  useEffect(() => store.pushBackLayer(() => {
    if (closing.current) return
    store.setPeek(true)
    requestAnimationFrame(() => requestAnimationFrame(() => slideOut(target.current, leave)))
  }), [])
  const drag = useMemo(() => dragHandlers(target, leave, undefined, {
    onStart: () => store.setPeek(true),
    onCancel: () => setTimeout(() => { if (!closing.current) store.setPeek(false) }, 340),
  }), [])
  return <div className="grab sheet-grab" ref={grab} aria-hidden="true" {...drag} />
}

/** A tela de cada entrada da pilha (também usada para mostrar a tela de trás ao minimizar uma folha). */
function viewFor(screen: Screen): JSX.Element {
  switch (screen.name) {
    case 'home': return <HomeScreen />
    case 'start': return <StartScreen />
    case 'howto': return <HowToScreen />
    case 'perks': return <PerksScreen />
    case 'configure': return <ConfigureScreen />
    case 'join': return <JoinScreen code={screen.code} />
    case 'lobby': return <LobbyScreen />
    case 'cards': return <CardsScreen />
    case 'panel': return <PanelScreen />
    case 'charge': return <ChargeScreen deedId={screen.deedId} payerId={screen.payerId} />
    case 'pay': return <PayScreen key={screen.chargeId} chargeId={screen.chargeId} />
    case 'scan': return <ScanScreen />
    case 'receipt': return <ReceiptScreen key={screen.txnId} txnId={screen.txnId} fresh={screen.fresh} />
    case 'bank': return <BankScreen />
    case 'approvals': return <ApprovalsScreen />
    case 'auction': return <AuctionScreen />
    case 'build': return <BuildScreen deedId={screen.deedId} />
    case 'deals': return <DealsScreen />
    case 'newDeal': return <NewDealScreen toId={screen.toId} counterOf={screen.counterOf} />
    case 'statement': return <StatementScreen />
    case 'estate': return <EstateScreen />
    case 'settings': return <SettingsScreen />
    case 'board': return <BoardScreen />
    case 'realty': return <RealtyScreen />
    case 'privacy': return <PrivacyScreen />
    case 'boardEditor': return <BoardEditorScreen />
    case 'bankruptcy': return <BankruptcyScreen />
    case 'buyConfirm': return <BuyConfirmScreen deedId={screen.deedId} free={screen.free} />
  }
  return <HomeScreen />
}

/** Tela de trás, só para ver durante o minimizar: folha de tarefa aparece como folha; aba, como aba. */
function behindView(screen: Screen) {
  const tab = ['panel', 'statement', 'estate', 'settings'].includes(screen.name)
  return tab ? viewFor(screen) : <div className="as-sheet">{viewFor(screen)}</div>
}

/** Título grande que encolhe (iOS): ao rolar para além do título da aba, ele aparece pequeno na barra de cima. */
function CompactTitle() {
  const [title, setTitle] = useState('')
  const [on, setOn] = useState(false)
  useEffect(() => {
    const h = document.querySelector<HTMLElement>('main .tab-title')
    if (!h) return
    setTitle(h.textContent ?? '')
    const io = new IntersectionObserver(([e]) => { const hidden = !e.isIntersecting && e.boundingClientRect.top < 60; setOn(hidden); h.classList.toggle('shrunk', hidden) }, { rootMargin: '-44px 0px 0px 0px', threshold: 0 })
    io.observe(h)
    return () => { io.disconnect(); h.classList.remove('shrunk') }
  }, [])
  if (!title) return null
  return <div className={'nav-compact' + (on ? ' on' : '')} aria-hidden={!on}><span>{title}</span></div>
}
