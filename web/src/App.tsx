import { HowToScreen } from './screens/HowTo'
import { AuctionAlert, AuctionScreen } from './screens/Auction'
import { TvJoinScreen, TvScreen, isTv } from './screens/Tv'
import { BoardEditorScreen } from './screens/BoardEditor'
import { useEffect, useMemo, useRef } from 'react'
import { AskSheet } from './ui/visual'
import { dragHandlers } from './ui/drag'
import { playApproved, playNotice } from './app/sound'
import { useDesk, useWide } from './app/media'
import { store, useStore } from './app/store'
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

  let view: JSX.Element
  if (screen.name === 'tv') return <TvScreen />
  if (screen.name === 'tvJoin') return <TvJoinScreen />
  if (s?.phase === 'ENDED') view = <EndScreen />
  else if (!s && (inGame.has(screen.name) || screen.name === 'lobby' || screen.name === 'cards')) view = app.session && !app.session.isHost ? <ConnectingScreen /> : <HomeScreen />
  else switch (screen.name) {
    case 'home': view = <HomeScreen />; break
    case 'start': view = <StartScreen />; break
    case 'howto': view = <HowToScreen />; break
    case 'perks': view = <PerksScreen />; break
    case 'configure': view = <ConfigureScreen />; break
    case 'join': view = <JoinScreen code={screen.code} />; break
    case 'lobby': view = <LobbyScreen />; break
    case 'cards': view = <CardsScreen />; break
    case 'panel': view = <PanelScreen />; break
    case 'charge': view = <ChargeScreen deedId={screen.deedId} payerId={screen.payerId} />; break
    case 'pay': view = <PayScreen key={screen.chargeId} chargeId={screen.chargeId} />; break
    case 'scan': view = <ScanScreen />; break
    case 'receipt': view = <ReceiptScreen key={screen.txnId} txnId={screen.txnId} fresh={screen.fresh} />; break
    case 'bank': view = <BankScreen />; break
    case 'approvals': view = <ApprovalsScreen />; break
    case 'auction': view = <AuctionScreen />; break
    case 'build': view = <BuildScreen deedId={screen.deedId} />; break
    case 'deals': view = <DealsScreen />; break
    case 'newDeal': view = <NewDealScreen toId={screen.toId} counterOf={screen.counterOf} />; break
    case 'statement': view = <StatementScreen />; break
    case 'estate': view = <EstateScreen />; break
    case 'settings': view = <SettingsScreen />; break
    case 'board': view = <BoardScreen />; break
    case 'realty': view = <RealtyScreen />; break
    case 'privacy': view = <PrivacyScreen />; break
    case 'boardEditor': view = <BoardEditorScreen />; break
    case 'bankruptcy': view = <BankruptcyScreen />; break
    case 'buyConfirm': view = <BuyConfirmScreen deedId={screen.deedId} free={screen.free} />; break
  }
  if (s && s.phase === 'LOBBY' && inGame.has(screen.name)) view = <LobbyScreen />

  // Telas de tarefa sobem como folha branca sobre o fundo escuro; as abas ficam no fundo escuro.
  const sheet = s?.phase === 'PLAYING' && inGame.has(screen.name) && !['panel', 'statement', 'estate', 'settings'].includes(screen.name)
  return (
    <>
      {desk && s?.phase === 'PLAYING' && inGame.has(screen.name)
        ? <DeskShell wide={wide}><main key={screen.name + app.stack.length}>{view}</main></DeskShell>
        : <main key={screen.name + app.stack.length} className={sheet ? 'as-sheet' : undefined}>{sheet && <SheetGrab />}{view}</main>}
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
  useEffect(() => { target.current = grab.current?.parentElement?.querySelector(':scope > .screen') ?? null }, [])
  const drag = useMemo(() => dragHandlers(target, () => store.back()), [])
  return <div className="grab sheet-grab" ref={grab} aria-hidden="true" {...drag} />
}
