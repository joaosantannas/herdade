// Conexão entre os aparelhos com PeerJS (WebRTC). O navegador do banqueiro é o cofre central:
// guarda o estado oficial, aplica as regras e envia o estado a todos depois de cada mudança.
import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { type Action, GameError, newGame, reduce } from '../game/engine'
import type { GameConfig, GameState } from '../game/model'

/** Servidor de sinalização: o público do PeerJS, ou um local para testes (?peer=host:porta). */
const customPeer = (() => {
  const v = new URLSearchParams(location.search).get('peer')
  try { if (v) sessionStorage.setItem('herdade.peer', v); return v ?? sessionStorage.getItem('herdade.peer') } catch { return v }
})()
function peerOptions(): PeerOptions {
  if (!customPeer) return { debug: 0 }
  const [host, port] = customPeer.split(':')
  return { host, port: Number(port || 9000), path: '/', secure: false, debug: 1 }
}

type Wire =
  | { t: 'hello'; playerId: string; name: string; key?: string }
  | { t: 'act'; playerId: string; action: Action }
  /** Telão: só assiste, não é jogador. */
  | { t: 'watch' }
  | { t: 'state'; state: GameState }
  | { t: 'err'; message: string }
  /** O banqueiro fechou a mesa: todos saem. */
  | { t: 'closed' }

export type ConnStatus = 'connecting' | 'online' | 'reconnecting' | 'offline'

const PREFIX = 'herdade-mesa-'
const HOST_KEY = 'herdade.host'
/** Chaves secretas dos jogadores desta mesa: ficam só no aparelho do banqueiro. */
const KEYS_KEY = 'herdade.hostKeys'
const DEVICE_KEY = 'herdade.key'

/** Chave secreta deste aparelho. Só ele e o banqueiro a conhecem; prova que o jogador é quem diz ser. */
function deviceKey(): string {
  try {
    const k = localStorage.getItem(DEVICE_KEY)
    if (k) return k
  } catch { /* sem armazenamento */ }
  const k = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(DEVICE_KEY, k) } catch { /* segue só nesta sessão */ }
  return k
}

export interface Session {
  readonly myId: string
  readonly isHost: boolean
  readonly tableCode: string
  state: GameState | null
  status: ConnStatus
  dispatch(a: Action): void
  undo(): boolean
  close(): void
}

type Listener = () => void

abstract class Base implements Session {
  state: GameState | null = null
  status: ConnStatus = 'connecting'
  protected listeners = new Set<Listener>()
  protected onError: (msg: string) => void
  abstract readonly isHost: boolean
  constructor(readonly myId: string, readonly tableCode: string, onError: (msg: string) => void) { this.onError = onError }
  subscribe(l: Listener) { this.listeners.add(l); return () => { this.listeners.delete(l) } }
  protected emit() { this.listeners.forEach((l) => l()) }
  protected setStatus(s: ConnStatus) { this.status = s; this.emit() }
  abstract dispatch(a: Action): void
  undo() { return false }
  abstract close(): void
}

export function randomTableCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

/** O cofre central. */
export class HostSession extends Base {
  readonly isHost = true
  private peer: Peer | null = null
  private conns = new Map<string, { conn: DataConnection; playerId?: string; watcher?: boolean }>()
  private history: GameState[] = []
  private closed = false
  private keys: Record<string, string> = {}

  constructor(myId: string, myName: string, onError: (m: string) => void, config?: GameConfig, resume?: GameState) {
    super(myId, resume?.tableCode ?? randomTableCode(), onError)
    this.state = resume ?? newGame(crypto.randomUUID(), this.tableCode, config!)
    if (resume) {
      try {
        const saved = JSON.parse(localStorage.getItem(KEYS_KEY) || 'null') as { gameId: string; keys: Record<string, string> } | null
        if (saved?.gameId === resume.id) this.keys = saved.keys
      } catch { /* sem chaves guardadas */ }
    }
    if (!resume) this.apply(myId, { t: 'join', name: myName })
    this.persist()
    // Mesa de teste: fica só neste aparelho, sem conexão.
    if (this.state.config.sandbox) this.setStatus('online')
    else { this.open(); this.watch() }
  }

  /** Registra o número da mesa no servidor de apresentação, para os outros aparelhos acharem o banqueiro. */
  private open() {
    if (this.closed) return
    this.peer?.destroy()
    const peer = new Peer(PREFIX + this.tableCode, peerOptions())
    this.peer = peer
    this.setStatus(this.status === 'online' ? 'reconnecting' : this.status)
    peer.on('open', () => { if (peer === this.peer) this.setStatus('online') })
    peer.on('connection', (conn) => this.accept(conn))
    peer.on('disconnected', () => { if (!this.closed && peer === this.peer) { this.setStatus('reconnecting'); this.heal() } })
    peer.on('error', (e: { type?: string }) => {
      if (peer !== this.peer || e.type === 'peer-unavailable') return
      // Depois de recarregar a página o número leva alguns segundos para ficar livre; queda de rede e de servidor
      // também se resolvem sozinhas. O vigia abaixo tenta de novo até dar certo.
      this.setStatus('reconnecting')
    })
  }

  private watchdog: ReturnType<typeof setInterval> | null = null
  private lastHeal = 0
  /** Vigia: se o banqueiro perdeu o registro no servidor (rede caiu, celular dormiu), registra de novo. */
  private watch() {
    const tick = () => this.heal()
    this.watchdog = setInterval(tick, 4000)
    addEventListener('online', tick)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick() })
  }

  private heal() {
    const peer = this.peer
    if (this.closed || !peer || (!peer.destroyed && !peer.disconnected)) return
    const now = Date.now()
    if (now - this.lastHeal < 3000) return
    this.lastHeal = now
    // Desconectado do servidor: reconecta sem derrubar os jogadores já ligados. Destruído: abre de novo.
    if (peer.destroyed) this.open()
    else { try { peer.reconnect() } catch { this.open() } }
  }

  private accept(conn: DataConnection) {
    this.conns.set(conn.peer, { conn })
    conn.on('data', (raw) => this.onMessage(conn, raw as Wire))
    conn.on('close', () => {
      const pid = this.conns.get(conn.peer)?.playerId
      this.conns.delete(conn.peer)
      if (pid && this.state) {
        this.state = { ...this.state, players: this.state.players.map((p) => (p.id === pid ? { ...p, connected: false } : p)) }
        this.broadcast()
      }
    })
  }

  private onMessage(conn: DataConnection, msg: Wire) {
    if (msg.t === 'watch') {
      this.conns.set(conn.peer, { conn, watcher: true })
      conn.send({ t: 'state', state: this.state! } satisfies Wire)
      return
    }
    if (msg.t === 'hello') {
      const deny = (message: string) => conn.send({ t: 'err', message } satisfies Wire)
      // Ninguém entra como o banqueiro, e cada jogador só volta pelo aparelho que tem a chave dele.
      if (!msg.key) return deny('Atualize o Herdade: feche o site e abra de novo.')
      if (msg.playerId === this.myId) return deny('Este jogador já está na mesa em outro aparelho.')
      const known = this.keys[msg.playerId]
      if (known && known !== msg.key) return deny('Este jogador já está na mesa em outro aparelho.')
      const err = this.apply(msg.playerId, { t: 'join', name: msg.name })
      if (err) return deny(err)
      if (!known) { this.keys = { ...this.keys, [msg.playerId]: msg.key }; this.persistKeys() }
      this.conns.set(conn.peer, { conn, playerId: msg.playerId })
      conn.send({ t: 'state', state: this.state! } satisfies Wire)
    } else if (msg.t === 'act') {
      // Um aparelho só age em nome do jogador que se apresentou por ele.
      if (this.conns.get(conn.peer)?.playerId !== msg.playerId) return
      const err = this.apply(msg.playerId, msg.action)
      if (err) conn.send({ t: 'err', message: err } satisfies Wire)
    }
  }

  /** Devolve a mensagem de erro, ou null se a ação valeu. */
  private apply(playerId: string, action: Action): string | null {
    if (!this.state) return 'Partida encerrada'
    // O sorteio dos dados acontece aqui, no aparelho do banqueiro: ninguém escolhe o próprio resultado.
    if (action.t === 'rollDice') action = { t: 'rollDice', rand: secureRandoms(8) }
    if (action.t === 'drawCard') action = { t: 'drawCard', rand: secureRandoms(3) }
    if (action.t === 'rollCardDice') action = { t: 'rollCardDice', rand: secureRandoms(2) }
    if (action.t === 'rollOrder') action = { t: 'rollOrder', rand: secureRandoms(2) }
    try {
      const next = reduce(this.state, playerId, action, Date.now())
      this.history.push(this.state)
      if (this.history.length > 20) this.history.shift()
      this.state = next
      this.persist()
      this.broadcast()
      return null
    } catch (e) {
      if (e instanceof GameError) return e.message
      console.error(e)
      return 'Ação inválida'
    }
  }

  private persistKeys() {
    try { localStorage.setItem(KEYS_KEY, JSON.stringify({ gameId: this.state!.id, keys: this.keys })) } catch { /* nada */ }
  }

  private persist() {
    try { localStorage.setItem(HOST_KEY, JSON.stringify(this.state)) } catch { /* sem armazenamento: segue sem retomar */ }
  }

  private broadcast() {
    const msg: Wire = { t: 'state', state: this.state! }
    this.conns.forEach(({ conn, playerId, watcher }) => { if ((playerId || watcher) && conn.open) conn.send(msg) })
    this.emit()
  }

  dispatch(a: Action) {
    const err = this.apply(this.myId, a)
    if (err) this.onError(err)
  }

  /** Só na demonstração: um jogador simulado age na mesa de teste. */
  actAs(playerId: string, a: Action) { return this.state?.config.sandbox ? this.apply(playerId, a) : 'Só na mesa de teste' }

  undo() {
    const prev = this.history.pop()
    if (!prev || !this.state) return false
    const cur = this.state
    this.state = { ...prev, players: prev.players.map((p) => ({ ...p, connected: cur.players.find((x) => x.id === p.id)?.connected ?? p.connected })), version: cur.version + 1 }
    this.persist()
    this.broadcast()
    return true
  }

  close() {
    this.closed = true
    try { localStorage.removeItem(HOST_KEY); localStorage.removeItem(KEYS_KEY) } catch { /* nada */ }
    // Avisa todos os aparelhos e dá um instante para a mensagem sair antes de desligar.
    for (const { conn } of this.conns.values()) { try { if (conn.open) conn.send({ t: 'closed' } satisfies Wire) } catch { /* já caiu */ } }
    const peer = this.peer
    if (this.watchdog) clearInterval(this.watchdog)
    setTimeout(() => peer?.destroy(), 600)
    this.state = null
    this.emit()
  }

  /** Partida que este navegador estava hospedando, para retomar depois de recarregar. */
  static saved(): GameState | null {
    try {
      const raw = localStorage.getItem(HOST_KEY)
      const s = raw ? (JSON.parse(raw) as GameState) : null
      return s && s.phase !== 'ENDED' ? s : null
    } catch { return null }
  }
}

/** Um aparelho de jogador conectado ao cofre central. */
export class ClientSession extends Base {
  readonly isHost = false
  private peer: Peer
  private conn: DataConnection | null = null
  private closed = false
  private retry: ReturnType<typeof setTimeout> | null = null

  constructor(myId: string, private myName: string, tableCode: string, onError: (m: string) => void, private onClosed: () => void = () => {}, private watcher = false) {
    super(myId, tableCode, onError)
    this.peer = this.makePeer()
  }

  /** Quantas vezes seguidas a mesa não foi achada (para a tela de entrada explicar o que conferir). */
  misses = 0

  private makePeer(): Peer {
    const peer = new Peer(peerOptions())
    peer.on('open', () => { if (peer === this.peer) this.connect() })
    peer.on('disconnected', () => { if (!this.closed && peer === this.peer) this.scheduleRetry() })
    peer.on('error', (e: { type?: string }) => {
      if (peer !== this.peer) return
      if (e.type === 'peer-unavailable') {
        this.misses += 1
        this.setStatus(this.state ? 'reconnecting' : 'offline')
      } else {
        this.setStatus('reconnecting')
      }
      this.scheduleRetry()
    })
    return peer
  }

  private openTimer: ReturnType<typeof setTimeout> | null = null
  private connect() {
    if (this.closed) return
    try { this.conn?.close() } catch { /* já fechada */ }
    const conn = this.peer.connect(PREFIX + this.tableCode, { reliable: true })
    this.conn = conn
    // Se a ligação direta não abrir em 12 s (rede que bloqueia), tenta de novo do zero.
    if (this.openTimer) clearTimeout(this.openTimer)
    this.openTimer = setTimeout(() => { if (conn === this.conn && !conn.open) { this.setStatus(this.state ? 'reconnecting' : 'offline'); this.scheduleRetry() } }, 12000)
    conn.on('open', () => {
      if (this.openTimer) clearTimeout(this.openTimer)
      this.misses = 0
      this.setStatus('online')
      conn.send((this.watcher ? { t: 'watch' } : { t: 'hello', playerId: this.myId, name: this.myName, key: deviceKey() }) satisfies Wire)
    })
    conn.on('data', (raw) => {
      const msg = raw as Wire
      if (msg.t === 'state') {
        const cur = this.state
        if (!cur || msg.state.id !== cur.id || msg.state.version >= cur.version) { this.state = msg.state; this.emit() }
      } else if (msg.t === 'err') this.onError(msg.message)
      else if (msg.t === 'closed') { this.close(); this.onClosed() }
    })
    conn.on('close', () => { if (!this.closed && conn === this.conn) { this.setStatus('reconnecting'); this.scheduleRetry() } })
  }

  private scheduleRetry() {
    if (this.closed || this.retry) return
    this.retry = setTimeout(() => {
      this.retry = null
      if (this.closed) return
      if (this.peer.destroyed) this.peer = this.makePeer()
      else if (this.peer.disconnected) { try { this.peer.reconnect() } catch { this.peer.destroy(); this.peer = this.makePeer() } }
      else this.connect()
    }, 2500)
  }

  dispatch(a: Action) {
    if (!this.conn?.open) { this.onError('Sem conexão com a mesa. Tentando de novo…'); return }
    this.conn.send({ t: 'act', playerId: this.myId, action: a } satisfies Wire)
  }

  close() {
    this.closed = true
    if (this.retry) clearTimeout(this.retry)
    if (this.openTimer) clearTimeout(this.openTimer)
    this.peer.destroy()
    this.state = null
    this.emit()
  }
}

/** Números de 0 (inclusive) a 1 (exclusive) do gerador do navegador próprio para sorteios. */
function secureRandoms(n: number): number[] {
  const buf = new Uint32Array(n)
  try { crypto.getRandomValues(buf) } catch { return Array.from({ length: n }, () => Math.random()) }
  return Array.from(buf, (x) => x / 4294967296)
}
