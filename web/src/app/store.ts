// Estado do aplicativo no navegador: sessão da mesa, pilha de telas e mensagens.
import { type AuditAlert, audit, dismissAudit } from './audit'
import type { CustomSpec } from '../game/custom'
import { useSyncExternalStore } from 'react'
import type { Action } from '../game/engine'
import { defaultConfig, type GameConfig, type GameState } from '../game/model'
import { startDemo } from './demo'
import { ClientSession, HostSession } from '../net/session'

export type Screen =
  | { name: 'home' }
  | { name: 'start' }
  | { name: 'howto' }
  | { name: 'perks' }
  | { name: 'configure' }
  | { name: 'join'; code?: string }
  | { name: 'lobby' }
  | { name: 'cards' }
  | { name: 'panel' }
  | { name: 'charge'; deedId?: string; payerId?: string }
  | { name: 'pay'; chargeId: string }
  | { name: 'scan' }
  | { name: 'receipt'; txnId: string; fresh?: boolean }
  | { name: 'bank' }
  | { name: 'approvals' }
  | { name: 'auction' }
  | { name: 'build'; deedId?: string }
  | { name: 'deals' }
  | { name: 'newDeal'; toId?: string; counterOf?: string }
  | { name: 'statement' }
  | { name: 'estate' }
  | { name: 'settings' }
  | { name: 'board' }
  | { name: 'realty' }
  | { name: 'bankruptcy' }
  | { name: 'buyConfirm'; deedId: string; free: boolean }
  | { name: 'privacy' }
  | { name: 'boardEditor' }
  | { name: 'tv' }
  | { name: 'tvJoin' }

const LS = { id: 'herdade.playerId', name: 'herdade.name', client: 'herdade.client', watch: 'herdade.watch' }

/** Dados guardados neste aparelho somem depois de 30 dias sem uso (aviso de privacidade). */
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000
const LAST_USE = 'herdade.lastUse'
export function wipeLocalData() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('herdade.')) localStorage.removeItem(k)
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('herdade.')) sessionStorage.removeItem(k)
  } catch { /* sem armazenamento */ }
}
;(() => {
  try {
    const last = Number(localStorage.getItem(LAST_USE) || 0)
    if (last && Date.now() - last > RETENTION_MS) wipeLocalData()
    localStorage.setItem(LAST_USE, String(Date.now()))
  } catch { /* nada */ }
})()

let lastTouch = 0
function touch() { const n = Date.now(); if (n - lastTouch > 60_000) { lastTouch = n; try { localStorage.setItem(LAST_USE, String(n)) } catch { /* nada */ } } }

function load(key: string) { try { return localStorage.getItem(key) } catch { return null } }
function save(key: string, v: string | null) { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v) } catch { /* nada */ } }

class AppStore {
  readonly myId: string
  myName: string
  session: (HostSession | ClientSession) | null = null
  stack: Screen[] = [{ name: 'home' }]
  toast: string | null = null
  draftConfig: GameConfig = defaultConfig()
  /** Regras em edição enquanto o jogador monta um tabuleiro personalizado. */
  editingConfig: GameConfig | null = null
  /** Tabuleiro aberto no editor. */
  editingSpec: CustomSpec | null = null
  /** Saldos que mudaram sem linha no extrato (auditoria do cofre). */
  auditAlerts: AuditAlert[] = []
  private audited: GameState | null = null
  private checkAudit() {
    const s = this.session?.state ?? null
    if (s === this.audited) return
    this.audited = s
    this.auditAlerts = s?.config.sandbox ? [] : audit(s)
  }
  dismissAudit() { dismissAudit(); this.auditAlerts = []; this.emit() }
  /** Cobranças que já abriram a tela de pagar neste aparelho. */
  seenCharges = new Set<string>()
  private tick = 0
  private listeners = new Set<() => void>()
  private toastTimer: ReturnType<typeof setTimeout> | null = null
  private demoStop: (() => void) | null | undefined = null
  private unsub: (() => void) | null = null

  constructor() {
    this.myId = load(LS.id) ?? (() => { const id = crypto.randomUUID(); save(LS.id, id); return id })()
    this.myName = load(LS.name) ?? ''
  }

  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l) } }
  snapshot = () => this.tick
  emit() { this.tick++; this.listeners.forEach((l) => l()); touch() }

  get state(): GameState | null { return this.session?.state ?? null }
  get screen(): Screen { return this.stack[this.stack.length - 1] }

  // ---------- navegação ----------
  go(s: Screen) { this.stack = [...this.stack, s]; this.emit() }
  replace(s: Screen) { this.stack = [s]; this.emit() }
  /** Mostra a tela de trás enquanto uma folha de tarefa é minimizada. */
  peek = false
  setPeek(v: boolean) { if (this.peek !== v) { this.peek = v; this.emit() } }
  /** Camadas abertas por cima da tela (folhas, carta aberta): o voltar do celular fecha a de cima primeiro. */
  private backLayers: (() => void)[] = []
  pushBackLayer(close: () => void) { this.backLayers.push(close); return () => { this.backLayers = this.backLayers.filter((f) => f !== close) } }
  closeTopLayer() { const f = this.backLayers[this.backLayers.length - 1]; if (!f) return false; f(); return true }
  /** Voltar pelo botão do app: se a tela é uma folha, ela desce com a mesma animação do gesto. */
  animatedBack() { if (!this.closeTopLayer()) this.back() }
  back() { if (this.stack.length > 1) { this.stack = this.stack.slice(0, -1); this.emit() } }

  /** Pergunta aberta na tela (sair da mesa, apagar dados…). */
  question: { text: string; done: (v: boolean) => void } | null = null
  ask(text: string) { this.question?.done(false); return new Promise<boolean>((done) => { this.question = { text, done }; this.emit() }) }
  answer(v: boolean) { const q = this.question; this.question = null; this.emit(); q?.done(v) }

  say(msg: string) {
    this.toast = msg
    if (this.toastTimer) clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => { this.toast = null; this.emit() }, 3800)
    this.emit()
  }

  setName(n: string) { this.myName = n.trim().slice(0, 16); save(LS.name, this.myName); this.emit() }

  // ---------- mesa ----------
  private attach(s: HostSession | ClientSession) {
    this.unsub?.()
    this.demoStop?.()
    this.session = s
    this.unsub = s.subscribe(() => { this.checkAudit(); this.emit() })
    this.checkAudit()
    if (import.meta.env.VITE_DEMO) this.demoStop = startDemo(s)
    this.emit()
  }

  host(config: GameConfig) {
    this.leave(false)
    this.attach(new HostSession(this.myId, this.myName, (m) => this.say(m), config))
    this.replace({ name: 'lobby' })
  }

  /** Mesa de teste com um jogador só, neste aparelho. */
  experiment() {
    this.leave(false)
    const session = new HostSession(this.myId, this.myName || 'Você', (m) => this.say(m), { ...defaultConfig(), sandbox: true })
    this.attach(session)
    if (!import.meta.env.VITE_DEMO) session.dispatch({ t: 'start' })
    this.replace({ name: 'panel' })
  }

  join(code: string) {
    this.leave(false)
    save(LS.client, code)
    this.attach(new ClientSession(this.myId, this.myName, code, (m) => this.say(m), () => { this.leave(); this.say('O banqueiro fechou a mesa') }))
    this.replace({ name: 'lobby' })
  }

  /** Telão: acompanha a mesa sem ser jogador. */
  watch(code: string) {
    this.leave(false)
    save(LS.watch, code)
    this.attach(new ClientSession(this.myId, '', code, (m) => this.say(m), () => { this.leave(); this.say('O banqueiro fechou a mesa') }, true))
    this.replace({ name: 'tv' })
  }
  get watching() { return !!load(LS.watch) && !!this.session }

  /** Volta para a partida depois de recarregar a página. */
  resume(): boolean {
    const saved = HostSession.saved()
    if (saved && saved.players.some((p) => p.id === this.myId)) {
      this.attach(new HostSession(this.myId, this.myName, (m) => this.say(m), undefined, saved))
      this.replace({ name: saved.phase === 'LOBBY' ? 'lobby' : 'panel' })
      return true
    }
    const watchCode = load(LS.watch)
    if (watchCode) { this.watch(watchCode); return true }
    const code = load(LS.client)
    if (code && this.myName) {
      this.attach(new ClientSession(this.myId, this.myName, code, (m) => this.say(m), () => { this.leave(); this.say('O banqueiro fechou a mesa') }))
      this.replace({ name: 'lobby' })
      return true
    }
    return false
  }

  /** Apaga tudo o que o Herdade guardou neste aparelho e recomeça do zero. */
  wipe() {
    this.unsub?.(); this.unsub = null
    this.session?.close()
    this.session = null
    wipeLocalData()
    location.replace(location.pathname)
  }

  leave(goHome = true) {
    this.unsub?.(); this.unsub = null
    this.session?.close()
    this.session = null
    save(LS.client, null)
    save(LS.watch, null)
    this.seenCharges.clear()
    if (goHome) this.replace({ name: 'home' })
    else this.emit()
  }

  dispatch(a: Action) {
    if (!this.session) { this.say('Sem partida'); return }
    this.session.dispatch(a)
  }

  undo() { this.say(this.session?.undo() ? 'Última operação desfeita' : 'Nada para desfazer') }
}

export const store = new AppStore()

/** Faz a tela redesenhar quando a loja muda. */
export function useStore() {
  useSyncExternalStore(store.subscribe, store.snapshot)
  return store
}
