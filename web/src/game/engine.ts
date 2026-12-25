// O motor de regras. Função pura: recebe o estado, quem age e a ação; devolve o novo estado
// ou lança GameError com uma mensagem pronta para mostrar. Só o navegador do banqueiro (o cofre) executa.
import {
  type FreeMortgage,
  BANK_ID, type Auction, type BankOp, type BankRequest, type Charge, type ChargeStatus, type Debt,
  type GameConfig, type GameState, type LuckCard, type MortgageChoice, type Offer, type Ownership,
  type PayVia, type Player, type Promissory, type Proposal, type TxnKind,
  type RollOutcome, dieFaces, diceSummable,
  activePlayers, nameOf, offerIsEmpty, ownedBy, ownership, player, playerOrNull, recoveryTotal,
} from './model'
import * as R from './rules'

export type Action =
  | { t: 'join'; name: string }
  | { t: 'updateConfig'; config: GameConfig }
  | { t: 'registerCard'; cardId: string; playerId: string }
  | { t: 'start' }
  | { t: 'endTurn' }
  | { t: 'endGame' }
  | { t: 'createCharge'; amount: number; reason: string; deedId?: string; payerId?: string; via?: PayVia }
  | { t: 'assignChargePayer'; chargeId: string; payerId: string; via: PayVia }
  | { t: 'payCharge'; chargeId: string }
  | { t: 'rejectCharge'; chargeId: string }
  | { t: 'cancelCharge'; chargeId: string }
  | { t: 'requestBank'; op: BankOp }
  | { t: 'decideRequest'; requestId: string; approve: boolean }
  | { t: 'propose'; toId: string; give: Offer; take: Offer; counterOf?: string; mortgageChoices?: Record<string, MortgageChoice> }
  | { t: 'respondProposal'; proposalId: string; accept: boolean; mortgageChoices?: Record<string, MortgageChoice> }
  | { t: 'closeDeal'; proposalId: string; cardPlayerId: string | null }
  | { t: 'cancelProposal'; proposalId: string }
  | { t: 'useCompraLivre'; deedId: string }
  | { t: 'goToJail'; reason: string }
  | { t: 'leaveJailByDoubles' }
  | { t: 'jailAttemptFailed' }
  | { t: 'useHabeasCorpus' }
  | { t: 'payDebts' }
  | { t: 'proposePromissory'; creditorId: string; amount: number; dueRound: number }
  | { t: 'respondPromissory'; promissoryId: string; accept: boolean }
  | { t: 'payPromissory'; promissoryId: string }
  | { t: 'startAuction'; deedId?: string; label?: string; minBid?: number }
  | { t: 'bid'; amount: number }
  | { t: 'closeAuction' }
  | { t: 'declareBankruptcy' }
  /** rand é preenchido pelo aparelho do banqueiro (números de 0 a 1); o que vier de outro aparelho é trocado. */
  | { t: 'rollDice'; rand?: number[] }
  | { t: 'drawCard'; rand?: number[] }
  | { t: 'rollCardDice'; rand?: number[] }
  | { t: 'chooseCardPlayer'; targetId: string }
  | { t: 'passAuction' }
  | { t: 'rollOrder'; rand?: number[] }

export class GameError extends Error {}
const fail = (msg: string): never => { throw new GameError(msg) }

export function newGame(id: string, tableCode: string, config: GameConfig): GameState {
  return {
    id, tableCode, config, phase: 'LOBBY', players: [], ownerships: [], cards: {}, round: 1, turnPlayerId: null,
    txns: [], requests: [], charges: [], proposals: [], promissories: [], auction: null,
    winnerId: null, endedByBanker: false, version: 0, idSeq: 0,
  }
}

export function reduce(state: GameState, actorId: string, a: Action, now: number): GameState {
  let s: GameState
  if (a.t === 'join') s = join(state, actorId, a.name)
  else {
    const lobbyOk = a.t === 'updateConfig' || a.t === 'start' || a.t === 'registerCard' || a.t === 'rollOrder'
    if (!lobbyOk && state.phase !== 'PLAYING') fail('A partida não está em andamento')
    const actor = playerOrNull(state, actorId) ?? fail('Jogador fora da mesa')
    // Depois da falência ninguém age mais. Só o banqueiro segue cuidando do banco (aprovar pedidos,
    // leilões, passar a vez e encerrar), senão a mesa ficaria travada.
    const bankDuty = a.t === 'decideRequest' || a.t === 'closeAuction' || a.t === 'startAuction' || a.t === 'endGame' || a.t === 'endTurn'
    if (actor.bankrupt && !(actor.isBanker && bankDuty)) fail('Você já saiu da partida')
    s = new Ctx(state, actorId, now).apply(a)
  }
  return withSeries(state, { ...s, version: state.version + 1 }, now)
}

const SERIES_MAX = 240
/** Guarda um ponto do patrimônio de cada jogador sempre que o dinheiro ou os imóveis mudam. */
function withSeries(before: GameState, s: GameState, now: number): GameState {
  if (s.phase === 'LOBBY') return s
  if (before.phase !== 'LOBBY' && s.txns === before.txns && s.ownerships === before.ownerships) return s
  const v = Object.fromEntries(s.players.map((p) => [p.id, R.patrimony(s, p.id)]))
  const series = [...(s.series ?? []), { at: now, v }]
  return { ...s, series: series.length > SERIES_MAX ? [series[0], ...series.slice(-(SERIES_MAX - 1))] : series }
}

function join(s: GameState, id: string, name: string): GameState {
  if (playerOrNull(s, id)) return { ...s, players: s.players.map((p) => (p.id === id ? { ...p, connected: true } : p)) }
  if (s.phase !== 'LOBBY') fail('A partida já começou')
  if (s.players.length >= s.config.maxPlayers) fail('A mesa está cheia')
  const clean = (name.trim() || `Jogador ${s.players.length + 1}`).slice(0, 16)
  const p: Player = {
    id, name: clean, colorIndex: s.players.length, balance: 0, isBanker: s.players.length === 0,
    jail: null, recovery: null, bankrupt: false, bankruptRound: null, habeasCorpus: 0, compraLivre: 0, connected: true,
  }
  return { ...s, players: [...s.players, p] }
}

/** Ações desligadas no modo Apenas transações financeiras. */
const MONEY_ONLY_BLOCKED = new Set<Action['t']>([
  'propose', 'respondProposal', 'closeDeal', 'cancelProposal', 'useCompraLivre', 'goToJail', 'leaveJailByDoubles', 'jailAttemptFailed',
  'useHabeasCorpus', 'payDebts', 'proposePromissory', 'respondPromissory', 'payPromissory', 'declareBankruptcy',
])
const MONEY_ONLY_OPS = new Set<BankOp['t']>(['salary', 'payBank', 'receiveFromBank', 'mortgageValue', 'unmortgageValue'])

class Ctx {
  constructor(public s: GameState, readonly actorId: string, readonly now: number) {}
  get actor() { return player(this.s, this.actorId) }

  apply(a: Action): GameState {
    if (this.s.config.moneyOnly && MONEY_ONLY_BLOCKED.has(a.t)) fail('Esta mesa é só de transações financeiras')
    switch (a.t) {
      case 'join': break
      case 'updateConfig': this.updateConfig(a.config); break
      case 'registerCard': this.registerCard(a.cardId, a.playerId); break
      case 'start': this.start(); break
      case 'endTurn': this.endTurn(); break
      case 'endGame': this.requireBanker(); this.finish(true); break
      case 'createCharge': this.createCharge(a); break
      case 'assignChargePayer': this.assignPayer(a.chargeId, a.payerId, a.via); break
      case 'payCharge': this.payCharge(a.chargeId); break
      case 'rejectCharge': this.closeCharge(a.chargeId, 'REJECTED', true); break
      case 'cancelCharge': this.closeCharge(a.chargeId, 'CANCELLED', false); break
      case 'requestBank': this.requestBank(a.op); break
      case 'decideRequest': this.decide(a.requestId, a.approve); break
      case 'propose': this.propose(a); break
      case 'respondProposal': this.respond(a.proposalId, a.accept, a.mortgageChoices ?? {}); break
      case 'closeDeal': this.closeDeal(a.proposalId, a.cardPlayerId); break
      case 'cancelProposal': this.cancelProposal(a.proposalId); break
      case 'useCompraLivre': this.useCompraLivre(a.deedId); break
      case 'goToJail': this.goToJail(this.actorId, a.reason); break
      case 'leaveJailByDoubles': this.leaveJail('tirou uma dupla'); break
      case 'jailAttemptFailed': this.jailAttemptFailed(); break
      case 'useHabeasCorpus': this.useHabeasCorpus(); break
      case 'payDebts': this.payDebts(this.actorId); break
      case 'proposePromissory': this.proposePromissory(a.creditorId, a.amount, a.dueRound); break
      case 'respondPromissory': this.respondPromissory(a.promissoryId, a.accept); break
      case 'payPromissory': this.payPromissory(a.promissoryId); break
      case 'startAuction': this.startAuction(a.deedId, a.label, a.minBid); break
      case 'bid': this.bid(a.amount); break
      case 'closeAuction': this.closeAuction(); break
      case 'declareBankruptcy': this.declareBankruptcy(); break
      case 'rollDice': this.rollDice(a.rand); break
      case 'drawCard': this.drawCard(a.rand); break
      case 'rollCardDice': this.rollCardDice(a.rand); break
      case 'chooseCardPlayer': this.chooseCardPlayer(a.targetId); break
      case 'passAuction': this.passAuction(); break
      case 'rollOrder': this.rollOrder(a.rand); break
    }
    return this.s
  }

  // ---------- utilidades ----------

  newId(prefix: string) {
    const n = this.s.idSeq + 1
    this.s = { ...this.s, idSeq: n }
    return prefix + n
  }
  requireBanker() { if (!this.actor.isBanker) fail('Só o banqueiro pode fazer isso') }
  updatePlayer(id: string, f: (p: Player) => Player) {
    this.s = { ...this.s, players: this.s.players.map((p) => (p.id === id ? f(p) : p)) }
  }
  setOwnership(o: Ownership | null, deedId: string) {
    const rest = this.s.ownerships.filter((x) => x.deedId !== deedId)
    this.s = { ...this.s, ownerships: o ? [...rest, o] : rest }
  }
  log(from: string | null, to: string | null, amount: number, kind: TxnKind, description: string, via?: PayVia) {
    const t = { id: this.newId('t'), round: this.s.round, at: this.now, fromId: from, toId: to, amount, kind, description, via }
    this.s = { ...this.s, txns: [...this.s.txns, t].slice(-400) }
  }
  credit(id: string, amount: number) {
    if (id !== BANK_ID) this.updatePlayer(id, (p) => ({ ...p, balance: p.balance + amount }))
  }

  /** Move dinheiro. Sem saldo, a operação não acontece: o jogador hipoteca ou negocia antes. */
  pay(from: string, to: string, amount: number, kind: TxnKind, desc: string, via?: PayVia): boolean {
    if (amount <= 0) return true
    if (from === BANK_ID) { this.credit(to, amount); this.log(from, to, amount, kind, desc, via); return true }
    if (player(this.s, from).balance >= amount) {
      this.updatePlayer(from, (p) => ({ ...p, balance: p.balance - amount }))
      this.credit(to, amount)
      this.log(from, to, amount, kind, desc, via)
      return true
    }
    return fail(from === this.actorId ? (this.s.config.moneyOnly ? 'Saldo insuficiente.' : 'Saldo insuficiente. Hipoteque ou negocie antes de pagar.') : `${nameOf(this.s, from)} não tem saldo suficiente`)
  }
  /** Para o que exige dinheiro em mãos (comprar, construir). */
  payNow(from: string, to: string, amount: number, kind: TxnKind, desc: string) {
    if (from !== BANK_ID && player(this.s, from).balance < amount) fail('Saldo insuficiente')
    this.pay(from, to, amount, kind, desc)
  }
  addDebt(playerId: string, debt: Debt) {
    this.updatePlayer(playerId, (p) => {
      const turnEnds = this.s.turnPlayerId === playerId ? 2 : 1
      return { ...p, recovery: p.recovery ? { ...p.recovery, debts: [...p.recovery.debts, debt] } : { debts: [debt], turnEndsLeft: turnEnds } }
    })
  }
  owned(playerId: string, deedId: string): Ownership {
    const o = ownership(this.s, deedId)
    return o && o.ownerId === playerId ? o : fail('Esta propriedade não é sua')
  }

  // ---------- mesa e vez ----------

  updateConfig(c: GameConfig) {
    this.requireBanker()
    if (this.s.phase !== 'LOBBY') fail('As regras só mudam antes de começar')
    this.s = { ...this.s, config: c }
  }

  registerCard(cardId: string, playerId: string) {
    this.requireBanker()
    if (!playerOrNull(this.s, playerId)) fail('Jogador não encontrado')
    // Um cartão gravado de novo troca de dono; cada jogador fica com um cartão só.
    const cards = Object.fromEntries(Object.entries(this.s.cards).filter(([id, p]) => id !== cardId && p !== playerId))
    this.s = { ...this.s, cards: { ...cards, [cardId]: playerId } }
  }

  start() {
    this.requireBanker()
    if (this.s.phase !== 'LOBBY') fail('A partida já começou')
    if (this.s.players.length < (this.s.config.sandbox ? 1 : 2)) fail('São precisos pelo menos 2 jogadores')
    const money = this.s.config.startMoney
    if (this.s.config.orderByDice && !this.s.config.sandbox) {
      if (!orderReady(this.s)) fail('Todos precisam jogar os dados para a ordem (e desempatar)')
      this.s = { ...this.s, players: orderByRolls(this.s) }
    }
    this.s = { ...this.s, phase: 'PLAYING', players: this.s.players.map((p) => ({ ...p, balance: money })), turnPlayerId: this.s.players[0].id }
    this.s.players.forEach((p) => this.log(BANK_ID, p.id, money, 'OTHER', 'Saldo inicial'))
  }

  endTurn() {
    const current = this.s.turnPlayerId
    if (current !== this.actorId && !this.actor.isBanker) fail('Não é a sua vez')
    const td = this.s.turnDice
    if (current === this.actorId && this.s.config.dice?.enabled && td?.playerId === this.actorId && td.canRoll && td.doublesInRow > 0 && !this.actor.jail) fail('Você tirou dupla: jogue os dados de novo')
    if (this.s.lastCard?.pending && this.s.lastCard.playerId === current) fail('Resolva a carta de Sorte ou Revés antes')
    const who = current ?? this.actorId
    const order = this.s.players
    const idx = order.findIndex((p) => p.id === who)
    let next = idx
    let wrapped = false
    for (let guard = 0; guard < order.length * 4; guard++) {
      next = (next + 1) % order.length
      if (next === 0) wrapped = true
      const cand = order[next]
      if (cand.bankrupt && next !== idx) continue
      if ((cand.skipTurns ?? 0) > 0 && next !== idx) {
        this.updatePlayer(cand.id, (p) => ({ ...p, skipTurns: (p.skipTurns ?? 1) - 1 }))
        this.log(null, cand.id, 0, 'CARD', 'Perdeu a vez (carta de Sorte ou Revés)')
        continue
      }
      break
    }
    this.s = { ...this.s, turnPlayerId: order[next].id, round: wrapped ? this.s.round + 1 : this.s.round, turnDice: null }
    if (wrapped) this.duePromissories()
  }

  duePromissories() {
    for (const p of this.s.promissories.filter((n) => n.status === 'ACTIVE' && n.dueRound < this.s.round)) {
      this.s = { ...this.s, promissories: this.s.promissories.map((n) => (n.id === p.id ? { ...n, status: 'PAID' } : n)) }
      if (!player(this.s, p.debtorId).bankrupt) this.pay(p.debtorId, p.creditorId, p.amount, 'PROMISSORY', 'Promissória vencida')
    }
  }

  finish(byBanker: boolean) {
    const w = R.ranking(this.s).find((x) => !x.player.bankrupt)?.player
    this.s = { ...this.s, phase: 'ENDED', winnerId: w?.id ?? null, endedByBanker: byBanker }
  }

  /**
   * Falência declarada pelo próprio jogador.
   * Devendo: paga as cobranças abertas com o dinheiro que tem e, se faltar, com imóveis.
   * O que sobrar: o dinheiro é dividido igualmente entre os outros jogadores e os imóveis vão a leilão.
   */
  declareBankruptcy() {
    if (this.s.phase !== 'PLAYING') fail('A partida não está em andamento')
    const id = this.actorId
    if (this.actor.bankrupt) fail('Sua falência já foi decretada')
    const name = this.actor.name
    // 1. Construções voltam ao banco pelo valor de recompra.
    for (const o of ownedBy(this.s, id).filter((x) => x.level > 0)) {
      const d = R.deed(this.s, o.deedId)
      const value = Math.floor((R.buildingValue(this.s, o) * this.s.config.buildingBuybackPct) / 100)
      this.setOwnership({ ...o, level: 0 }, o.deedId)
      this.pay(BANK_ID, id, value, 'SELL_BUILDING', `Falência · construções de ${d.name} vendidas ao banco`)
    }
    // 2. Dívidas: cobranças abertas para ele, da mais antiga para a mais nova.
    const equity = (o: Ownership) => { const d = R.deed(this.s, o.deedId); return o.mortgaged ? Math.max(0, d.price - R.mortgageReceive(this.s, d)) : d.price }
    let props = ownedBy(this.s, id).sort((x, y) => equity(y) - equity(x))
    for (const c of this.s.charges.filter((x) => x.status === 'OPEN' && x.payerId === id).sort((x, y) => x.createdAt - y.createdAt)) {
      const creditor = c.receiverId
      if (creditor !== BANK_ID && player(this.s, creditor).bankrupt) continue
      let owed = c.amount
      const cash = Math.min(player(this.s, id).balance, owed)
      if (cash > 0) { this.pay(id, creditor, cash, 'BANKRUPTCY', `Falência · dívida com ${nameOf(this.s, creditor)}`); owed -= cash }
      while (owed > 0 && props.length) {
        const o = props.shift()!
        const d = R.deed(this.s, o.deedId)
        this.setOwnership(creditor === BANK_ID ? null : { ...o, ownerId: creditor }, o.deedId)
        this.log(id, creditor, 0, 'BANKRUPTCY', `Falência · ${d.name} entregue a ${nameOf(this.s, creditor)}`)
        owed -= equity(o)
      }
      this.s = { ...this.s, charges: this.s.charges.map((x) => (x.id === c.id ? { ...x, status: 'PAID' } : x)) }
    }
    // 3. O dinheiro que sobrar é dividido igualmente entre os outros jogadores.
    const others = activePlayers(this.s).filter((p) => p.id !== id)
    const rest = player(this.s, id).balance
    if (rest > 0 && !others.length) this.pay(id, BANK_ID, rest, 'BANKRUPTCY', `Falência de ${name} · saldo ao banco`)
    if (rest > 0 && others.length) {
      const share = Math.floor(rest / others.length)
      for (const p of others) if (share > 0) this.pay(id, p.id, share, 'BANKRUPTCY', `Falência de ${name} · parte do saldo`)
      const left = player(this.s, id).balance
      if (left > 0) this.pay(id, BANK_ID, left, 'BANKRUPTCY', `Falência de ${name} · sobra da divisão`)
    }
    // 4. Os imóveis que sobrarem voltam ao banco e vão a leilão.
    props = ownedBy(this.s, id)
    for (const o of props) this.setOwnership(null, o.deedId)
    { const bp = player(this.s, id); this.returnHeld('habeasCorpus', bp.habeasCorpus); this.returnHeld('compraLivre', bp.compraLivre) }
    this.updatePlayer(id, (x) => ({ ...x, balance: 0, bankrupt: true, bankruptRound: this.s.round, recovery: null, jail: null, habeasCorpus: 0, compraLivre: 0 }))
    this.s = {
      ...this.s,
      charges: this.s.charges.map((c) => (c.status === 'OPEN' && (c.payerId === id || c.receiverId === id) ? { ...c, status: 'CANCELLED' } : c)),
      proposals: this.s.proposals.map((x) => ((x.status === 'OPEN' || x.status === 'AWAITING_TAP') && (x.fromId === id || x.toId === id) ? { ...x, status: 'CANCELLED' } : x)),
      requests: this.s.requests.map((r) => (r.status === 'PENDING' && r.playerId === id ? { ...r, status: 'REJECTED' } : r)),
    }
    this.log(id, null, 0, 'BANKRUPTCY', 'Declarou falência')
    if (activePlayers(this.s).length <= 1) { this.finish(false); return }
    const queue = [...(this.s.auctionQueue ?? []), ...props.map((o) => o.deedId)]
    this.s = { ...this.s, auctionQueue: queue }
    if (!this.s.auction) this.nextAuction()
  }
  nextAuction() {
    const [next, ...rest] = this.s.auctionQueue ?? []
    this.s = { ...this.s, auctionQueue: rest, auction: next ? this.turnAuction({ deedId: next, highestBid: 0, highestBidderId: null }) : null }
  }


  // ---------- cobranças ----------

  createCharge(a: Extract<Action, { t: 'createCharge' }>) {
    if (this.s.config.moneyOnly && a.deedId) fail('Esta mesa é só de transações financeiras')
    if (!(a.amount > 0)) fail('Informe um valor')
    if (a.payerId === this.actorId) fail('Você não pode cobrar de si mesmo')
    if (a.payerId && player(this.s, a.payerId).bankrupt) fail('Jogador fora da partida')
    const c: Charge = { id: this.newId('c'), receiverId: this.actorId, amount: Math.floor(a.amount), reason: a.reason, deedId: a.deedId, payerId: a.payerId, via: a.payerId ? (a.via ?? 'mesa') : undefined, status: 'OPEN', createdAt: this.now }
    this.s = { ...this.s, charges: [...this.s.charges, c].slice(-100) }
  }
  charge(id: string) { return this.s.charges.find((c) => c.id === id) ?? fail('Cobrança não encontrada') }
  setCharge(id: string, patch: Partial<Charge>) {
    this.s = { ...this.s, charges: this.s.charges.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
  }

  assignPayer(chargeId: string, payerId: string, via: PayVia) {
    const c = this.charge(chargeId)
    // Quem cobra lê o cartão ou escolhe da lista; quem paga se identifica lendo o QR.
    if (c.receiverId !== this.actorId && payerId !== this.actorId) fail('Cobrança de outro jogador')
    if (payerId === c.receiverId) fail('Você não pode cobrar de si mesmo')
    if (c.status !== 'OPEN') fail('Cobrança encerrada')
    if (player(this.s, payerId).bankrupt) fail('Jogador fora da partida')
    this.setCharge(chargeId, { payerId, via })
  }

  payCharge(chargeId: string) {
    const c = this.charge(chargeId)
    if (c.status !== 'OPEN') fail('Esta cobrança já foi encerrada')
    if (c.payerId && c.payerId !== this.actorId) fail('Esta cobrança é para outro jogador')
    if (c.receiverId === this.actorId) fail('Você não pode pagar a si mesmo')
    this.setCharge(chargeId, { payerId: this.actorId, status: 'PAID' })
    const desc = c.reason + (c.deedId ? ' · ' + R.deed(this.s, c.deedId).name : '')
    this.pay(this.actorId, c.receiverId, c.amount, c.deedId ? 'RENT' : 'TRANSFER', desc, c.via ?? 'mesa')
  }

  closeCharge(chargeId: string, status: ChargeStatus, byPayer: boolean) {
    const c = this.charge(chargeId)
    if (c.status !== 'OPEN') fail('Cobrança encerrada')
    const ok = byPayer ? c.payerId === this.actorId || !c.payerId : c.receiverId === this.actorId
    if (!ok) fail('Cobrança de outro jogador')
    this.setCharge(chargeId, { status })
  }

  // ---------- banco ----------

  requestBank(op: BankOp) {
    const own = op.t === 'buy' || op.t === 'build' || op.t === 'mortgage' || op.t === 'unmortgage' || op.t === 'salary' || op.t === 'mortgageValue' || op.t === 'unmortgageValue'
    if (own && this.s.turnPlayerId && this.s.turnPlayerId !== this.actorId && !this.s.config.sandbox) fail('Só na sua vez')
    this.validateOp(this.actorId, op)
    const r: BankRequest = { id: this.newId('r'), playerId: this.actorId, op, createdAt: this.now, status: 'PENDING' }
    this.s = { ...this.s, requests: [...this.s.requests, r].slice(-200) }
  }

  decide(requestId: string, approve: boolean) {
    const r = this.s.requests.find((x) => x.id === requestId) ?? fail('Pedido não encontrado')
    if (r.status !== 'PENDING') fail('Este pedido já foi decidido')
    const requester = player(this.s, r.playerId)
    // Pedidos do banqueiro são aprovados por outro jogador; os demais, pelo banqueiro.
    const anyone = this.s.config.approvals === 'anyone'
    const can = anyone || requester.isBanker ? this.actorId !== requester.id || !!this.s.config.sandbox : this.actor.isBanker
    if (!can) fail(anyone || requester.isBanker ? 'Outro jogador precisa aprovar' : 'Só o banqueiro aprova pedidos')
    if (!approve && r.op.t === 'card') { const e = R.card(this.s, r.op.number)?.effect.t; if (e === 'habeasCorpus' || e === 'compraLivre') this.returnHeld(e) }
    if (approve) {
      if (requester.bankrupt) fail('Jogador fora da partida')
      this.validateOp(r.playerId, r.op)
      this.execute(r.playerId, r.op)
    }
    this.s = { ...this.s, requests: this.s.requests.map((x) => (x.id === requestId ? { ...x, status: approve ? 'APPROVED' : 'REJECTED', decidedBy: this.actorId } : x)) }
  }

  validateOp(playerId: string, op: BankOp) {
    const p = player(this.s, playerId)
    const cfg = this.s.config
    if (cfg.moneyOnly && !MONEY_ONLY_OPS.has(op.t)) fail('Esta mesa é só de transações financeiras')
    if (!cfg.moneyOnly && (op.t === 'mortgageValue' || op.t === 'unmortgageValue')) fail('Operação indisponível nesta mesa')
    switch (op.t) {
      case 'mortgageValue':
        if (!cfg.mortgageEnabled) fail('Hipoteca desligada nesta partida')
        if (!(op.value > 0)) fail('Informe o valor da propriedade')
        return
      case 'unmortgageValue': {
        const m = (this.s.freeMortgages ?? []).find((x) => x.id === op.mortgageId && x.playerId === playerId && x.open) ?? fail('Hipoteca não encontrada')
        if (p.balance < m.payoff) fail('Saldo insuficiente')
        return
      }
      case 'salary': return
      case 'card': {
        const c = R.card(this.s, op.number) ?? fail('Carta não encontrada')
        if (c.effect.t === 'evenOdd' && op.evenDice == null) fail('Informe se a soma dos dados foi par ou ímpar')
        if ((c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay') && !activePlayers(this.s).some((x) => x.id === op.targetId && x.id !== playerId)) fail('Escolha outro jogador da mesa')
        return
      }
      case 'buy':
        if (ownership(this.s, op.deedId)) fail('Esta propriedade já tem dono')
        if (this.s.auction?.deedId === op.deedId) fail('Esta propriedade está em leilão')
        if (p.balance < R.deed(this.s, op.deedId).price) fail('Saldo insuficiente')
        return
      case 'build': { const why = R.whyCannotBuild(this.s, playerId, op.deedId); if (why) fail(why); return }
      case 'sellBuilding': { this.owned(playerId, op.deedId); const why = R.whyCannotSell(this.s, playerId, op.deedId); if (why) fail(why); return }
      case 'mortgage': {
        if (!cfg.mortgageEnabled) fail('Hipoteca desligada nesta partida')
        const o = this.owned(playerId, op.deedId)
        if (o.mortgaged) fail('Já está hipotecada')
        if (o.level > 0) fail('Venda as construções antes de hipotecar')
        return
      }
      case 'unmortgage': {
        const o = this.owned(playerId, op.deedId)
        if (!o.mortgaged) fail('Não está hipotecada')
        if (p.balance < R.mortgagePayoff(this.s, R.deed(this.s, op.deedId))) fail('Saldo insuficiente')
        return
      }
      case 'bail': {
        const j = p.jail ?? fail('Você não está na Detenção')
        if (j.failedAttempts < cfg.maxJailRounds) fail(`A fiança só vale depois da ${cfg.maxJailRounds}ª tentativa`)
        return
      }
      case 'payBank': case 'receiveFromBank': if (!(op.amount > 0)) fail('Informe um valor'); return
    }
  }

  execute(playerId: string, op: BankOp) {
    const cfg = this.s.config
    switch (op.t) {
      case 'salary': this.pay(BANK_ID, playerId, cfg.salary, 'SALARY', 'Pró-labore'); return
      case 'card': this.applyCard(playerId, R.card(this.s, op.number)!, op.evenDice, op.targetId); return
      case 'buy': {
        const d = R.deed(this.s, op.deedId)
        this.payNow(playerId, BANK_ID, d.price, 'BUY', `Adquiriu ${d.name}` + (op.viaFreeBuySpace ? ' · Compra livre' : ''))
        this.setOwnership({ deedId: d.id, ownerId: playerId, level: 0, mortgaged: false }, d.id)
        return
      }
      case 'build': {
        const d = R.deed(this.s, op.deedId)
        const o = ownership(this.s, d.id)!
        const next = d.levels![o.level + 1]
        this.payNow(playerId, BANK_ID, next.buildCost, 'BUILD', `${R.workName(next.name)} em ${d.name}` + (op.viaBuilderSpace ? ' · Construtora' : ''))
        this.setOwnership({ ...o, level: o.level + 1 }, d.id)
        return
      }
      case 'sellBuilding': {
        const d = R.deed(this.s, op.deedId)
        const o = ownership(this.s, d.id)!
        const lvl = d.levels![o.level]
        this.setOwnership({ ...o, level: o.level - 1 }, d.id)
        this.pay(BANK_ID, playerId, Math.floor((lvl.buildCost * cfg.buildingBuybackPct) / 100), 'SELL_BUILDING', `Vendeu ${R.workName(lvl.name).toLowerCase()} de ${d.name}`)
        return
      }
      case 'mortgage': {
        const d = R.deed(this.s, op.deedId)
        this.setOwnership({ ...ownership(this.s, d.id)!, mortgaged: true }, d.id)
        this.pay(BANK_ID, playerId, R.mortgageReceive(this.s, d), 'MORTGAGE', `Hipoteca de ${d.name}`)
        return
      }
      case 'unmortgage': {
        const d = R.deed(this.s, op.deedId)
        this.payNow(playerId, BANK_ID, R.mortgagePayoff(this.s, d), 'UNMORTGAGE', `Quitou a hipoteca de ${d.name}`)
        this.setOwnership({ ...ownership(this.s, d.id)!, mortgaged: false }, d.id)
        return
      }
      case 'bail':
        this.pay(playerId, BANK_ID, cfg.bail, 'BAIL', 'Fiança da Detenção')
        this.updatePlayer(playerId, (p) => ({ ...p, jail: null }))
        return
      case 'payBank': this.pay(playerId, BANK_ID, op.amount, 'OTHER', op.reason); return
      case 'receiveFromBank': this.pay(BANK_ID, playerId, op.amount, 'OTHER', op.reason); return
      case 'mortgageValue': {
        const label = op.label.trim().slice(0, 40) || 'propriedade'
        const m: FreeMortgage = { id: this.newId('h'), playerId, label, value: Math.floor(op.value), received: R.freeMortgageReceive(this.s, op.value), payoff: R.freeMortgagePayoff(this.s, op.value), open: true }
        this.s = { ...this.s, freeMortgages: [...(this.s.freeMortgages ?? []), m] }
        this.pay(BANK_ID, playerId, m.received, 'MORTGAGE', `Hipoteca de ${label}`)
        return
      }
      case 'unmortgageValue': {
        const m = this.s.freeMortgages!.find((x) => x.id === op.mortgageId)!
        this.payNow(playerId, BANK_ID, m.payoff, 'UNMORTGAGE', `Quitou a hipoteca de ${m.label}`)
        this.s = { ...this.s, freeMortgages: this.s.freeMortgages!.map((x) => (x.id === m.id ? { ...x, open: false } : x)) }
        return
      }
    }
  }

  applyCard(playerId: string, c: LuckCard, evenDice?: boolean, targetId?: string) {
    const label = { SORTE: 'Sorte', REVES: 'Revés', SORTE_OU_REVES: 'Sorte ou Revés' }[c.kind] + ` nº ${c.number}`
    const e = c.effect
    switch (e.t) {
      case 'receive': this.pay(BANK_ID, playerId, e.amount, 'CARD', label); return
      case 'pay': this.pay(playerId, BANK_ID, e.amount, 'CARD', label); return
      case 'receiveFromEach':
        for (const p of activePlayers(this.s).filter((x) => x.id !== playerId)) this.pay(p.id, playerId, e.amount, 'CARD', label)
        return
      case 'goToStartAndReceive': this.pay(BANK_ID, playerId, e.amount, 'CARD', `${label} · foi ao Início`); return
      case 'evenOdd':
        if (evenDice) this.pay(BANK_ID, playerId, e.amount, 'CARD', `${label} · par`)
        else this.pay(playerId, BANK_ID, e.amount, 'CARD', `${label} · ímpar`)
        return
      case 'goToJail': if (player(this.s, playerId).jail) this.log(null, playerId, 0, 'CARD', `${label} · já estava na Detenção`); else this.goToJail(playerId, label); return
      case 'habeasCorpus':
        this.updatePlayer(playerId, (p) => ({ ...p, habeasCorpus: p.habeasCorpus + 1 }))
        this.log(BANK_ID, playerId, 0, 'CARD', `${label} · Habeas Corpus`)
        return
      case 'compraLivre':
        this.updatePlayer(playerId, (p) => ({ ...p, compraLivre: p.compraLivre + 1 }))
        this.log(BANK_ID, playerId, 0, 'CARD', `${label} · Compra livre`)
        return
      case 'rollAgain': this.log(null, playerId, 0, 'CARD', `${label} · jogue de novo`); return
      case 'payEach':
        for (const p of activePlayers(this.s).filter((x) => x.id !== playerId)) this.pay(playerId, p.id, e.amount, 'CARD', label)
        return
      case 'move': this.log(null, playerId, 0, 'CARD', `${label} · ${e.steps > 0 ? 'avance' : 'volte'} ${Math.abs(e.steps)} casas`); return
      case 'skipTurn':
        this.updatePlayer(playerId, (p) => ({ ...p, skipTurns: (p.skipTurns ?? 0) + 1 }))
        this.log(null, playerId, 0, 'CARD', `${label} · fica uma rodada sem jogar`)
        return
      case 'chooseReceive': case 'choosePay': {
        const t = activePlayers(this.s).find((x) => x.id === targetId && x.id !== playerId) ?? fail('Escolha outro jogador da mesa')
        if (e.t === 'chooseReceive') this.pay(t.id, playerId, e.amount, 'CARD', label)
        else this.pay(playerId, t.id, e.amount, 'CARD', label)
        return
      }
    }
  }

  // ---------- negociação ----------

  checkOffer(ownerId: string, o: Offer) {
    const p = player(this.s, ownerId)
    if (o.cash < 0 || o.habeasCorpus < 0) fail('Valores inválidos')
    if (o.cash > p.balance) fail(`${p.name} não tem esse saldo`)
    if (o.habeasCorpus > p.habeasCorpus) fail(`${p.name} não tem esse cartão`)
    for (const id of o.deedIds) {
      const own = ownership(this.s, id)
      if (!own || own.ownerId !== ownerId) fail(`${R.deed(this.s, id).name} não pertence a ${p.name}`)
      if (own!.level > 0) fail(`Venda as construções de ${R.deed(this.s, id).name} antes de negociar`)
    }
  }
  proposal(id: string) { return this.s.proposals.find((p) => p.id === id) ?? fail('Proposta não encontrada') }
  setProposal(id: string, patch: Partial<Proposal>) {
    this.s = { ...this.s, proposals: this.s.proposals.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
  }

  propose(a: Extract<Action, { t: 'propose' }>) {
    if (a.toId === this.actorId) fail('Escolha outro jogador')
    if (player(this.s, a.toId).bankrupt) fail('Jogador fora da partida')
    if (offerIsEmpty(a.give) && offerIsEmpty(a.take)) fail('A proposta está vazia')
    this.checkOffer(this.actorId, a.give)
    this.checkOffer(a.toId, a.take)
    if (a.counterOf) {
      const old = this.proposal(a.counterOf)
      if (old.toId !== this.actorId || old.status !== 'OPEN') fail('Não dá para contrapropor')
      this.setProposal(old.id, { status: 'REJECTED' })
    }
    const p: Proposal = {
      id: this.newId('p'), fromId: this.actorId, toId: a.toId, give: a.give, take: a.take, status: 'OPEN', createdAt: this.now,
      counterOf: a.counterOf, proposerMortgageChoices: a.mortgageChoices ?? {}, acceptorMortgageChoices: {},
    }
    this.s = { ...this.s, proposals: [...this.s.proposals, p].slice(-100) }
  }

  respond(id: string, accept: boolean, choices: Record<string, MortgageChoice>) {
    const p = this.proposal(id)
    if (p.toId !== this.actorId) fail('Esta proposta não é para você')
    if (p.status !== 'OPEN') fail('Esta proposta já foi encerrada')
    if (!accept) { this.setProposal(id, { status: 'REJECTED' }); return }
    this.checkOffer(p.fromId, p.give)
    this.checkOffer(p.toId, p.take)
    // O negócio só vale depois do "aperto de mão": o cartão de quem aceitou no celular de quem propôs.
    this.setProposal(id, { status: 'AWAITING_TAP', acceptorMortgageChoices: choices })
  }

  /** Quem propôs fecha o negócio lendo o cartão de quem aceitou (ou sem cartão, se o celular não tem NFC). */
  closeDeal(id: string, cardPlayerId: string | null) {
    const p = this.proposal(id)
    if (p.fromId !== this.actorId) fail('Só quem propôs fecha o negócio')
    if (p.status !== 'AWAITING_TAP') fail('Este negócio não está aguardando confirmação')
    if (cardPlayerId != null && cardPlayerId !== p.toId) fail(`Este cartão é de ${nameOf(this.s, cardPlayerId)}, não de ${nameOf(this.s, p.toId)}`)
    this.checkOffer(p.fromId, p.give)
    this.checkOffer(p.toId, p.take)
    const dealCash = p.give.cash + p.take.cash
    const move = (from: string, to: string, offer: Offer, choices: Record<string, MortgageChoice>) => {
      if (offer.cash > 0) this.pay(from, to, offer.cash, 'DEAL', `Negócio com ${nameOf(this.s, from === p.fromId ? p.toId : p.fromId)}`)
      if (offer.habeasCorpus > 0) {
        this.updatePlayer(from, (x) => ({ ...x, habeasCorpus: x.habeasCorpus - offer.habeasCorpus }))
        this.updatePlayer(to, (x) => ({ ...x, habeasCorpus: x.habeasCorpus + offer.habeasCorpus }))
      }
      for (const deedId of offer.deedIds) {
        const o = ownership(this.s, deedId)!
        const d = R.deed(this.s, deedId)
        this.setOwnership({ ...o, ownerId: to }, deedId)
        if (o.mortgaged) {
          if ((choices[deedId] ?? 'KEEP') === 'KEEP') {
            const base = dealCash > 0 ? dealCash : d.price
            this.pay(to, BANK_ID, Math.floor((base * this.s.config.keepMortgageFeePermille) / 1000), 'MORTGAGE', `Taxa para manter a hipoteca de ${d.name}`)
          } else {
            this.pay(to, BANK_ID, R.mortgagePayoff(this.s, d), 'UNMORTGAGE', `Quitou a hipoteca de ${d.name}`)
            this.setOwnership({ ...ownership(this.s, deedId)!, mortgaged: false }, deedId)
          }
        }
      }
    }
    move(p.fromId, p.toId, p.give, p.acceptorMortgageChoices)
    move(p.toId, p.fromId, p.take, p.proposerMortgageChoices)
    this.setProposal(id, { status: 'ACCEPTED' })
    this.log(p.fromId, p.toId, 0, 'DEAL', `${nameOf(this.s, p.fromId)} e ${nameOf(this.s, p.toId)} fecharam negócio`, cardPlayerId ? 'nfc' : 'mesa')
  }

  cancelProposal(id: string) {
    const p = this.proposal(id)
    if (p.fromId !== this.actorId) fail('Só quem propôs pode cancelar')
    if (p.status !== 'OPEN' && p.status !== 'AWAITING_TAP') fail('Esta proposta já foi encerrada')
    this.setProposal(id, { status: 'CANCELLED' })
  }

  useCompraLivre(deedId: string) {
    if (this.actor.compraLivre <= 0) fail('Você não tem o cartão Compra livre')
    const o = ownership(this.s, deedId) ?? fail('Use em uma propriedade com dono; terreno livre se compra no banco')
    if (o.ownerId === this.actorId) fail('Esta propriedade já é sua')
    if (o.level > 0) fail('Só vale para propriedade sem construções')
    const d = R.deed(this.s, deedId)
    this.payNow(this.actorId, o.ownerId, d.price, 'BUY', `Compra livre de ${d.name}`)
    this.setOwnership({ ...o, ownerId: this.actorId }, deedId)
    this.updatePlayer(this.actorId, (p) => ({ ...p, compraLivre: p.compraLivre - 1 }))
    this.returnHeld('compraLivre')
  }

  // ---------- baralho de Sorte ou Revés ----------

  /** Tira uma carta que ainda não saiu nesta partida; quando todas já saíram, embaralha de novo. Vale na hora. */
  drawCard(rand?: number[]) {
    const cards = R.board(this.s).cards
    if (!this.s.config.cardDeck || this.s.config.moneyOnly || cards.length === 0) fail('O baralho de Sorte ou Revés está desligado nesta mesa')
    if (this.actor.bankrupt) fail('Depois da falência você não tira mais cartas')
    if (this.s.turnPlayerId && this.s.turnPlayerId !== this.actorId) fail('Não é a sua vez')
    if (!this.s.config.sandbox && this.s.requests.some((r) => r.status === 'PENDING' && r.playerId === this.actorId && r.op.t === 'card')) fail('Espere a aprovação da carta anterior')
    if (!rand || rand.length < 3) fail('Sorteio inválido')
    if (this.s.lastCard?.pending) fail('Jogue os dados da carta antes de tirar outra')
    const deck = this.s.deck ?? { drawn: [], held: [] }
    let drawn = deck.drawn
    let avail = cards.filter((c) => !drawn.includes(c.number) && !deck.held.includes(c.number))
    let reshuffled = false
    if (avail.length === 0) { drawn = []; reshuffled = true; avail = cards.filter((c) => !deck.held.includes(c.number)) }
    if (avail.length === 0) fail('Todas as cartas estão guardadas com os jogadores')
    const c = avail[Math.min(avail.length - 1, Math.floor(rand![0] * avail.length))]
    const keep = c.effect.t === 'habeasCorpus' || c.effect.t === 'compraLivre'
    const choose = c.effect.t === 'chooseReceive' || c.effect.t === 'choosePay'
    const alone = activePlayers(this.s).filter((x) => x.id !== this.actorId).length === 0
    const pending = c.effect.t === 'evenOdd' || (choose && !alone)
    if (reshuffled) this.log(null, null, 0, 'CARD', 'Todas as cartas já saíram: baralho de Sorte ou Revés embaralhado de novo')
    this.s = { ...this.s,
      deck: { drawn: keep ? drawn : [...drawn, c.number], held: keep ? [...deck.held, c.number] : deck.held },
      lastCard: { seq: (this.s.lastCard?.seq ?? 0) + 1, playerId: this.actorId, number: c.number, reshuffled, at: this.now, pending } }
    if (choose && alone) this.log(null, this.actorId, 0, 'CARD', `${c.kind === 'REVES' ? 'Revés' : 'Sorte'} nº ${c.number} · não há outro jogador para escolher`)
    else if (!pending) this.requestBank({ t: 'card', number: c.number })
  }
  /** Carta de par ou ímpar: quem tirou joga os dois dados na própria carta; o sorteio é do banqueiro. */
  rollCardDice(rand?: number[]) {
    const d = this.s.lastCard ?? fail('Nenhuma carta esperando os dados')
    if (!d.pending || R.card(this.s, d.number)?.effect.t !== 'evenOdd') fail('Nenhuma carta esperando os dados')
    if (d.playerId !== this.actorId) fail('Só quem tirou a carta joga os dados')
    if (!rand || rand.length < 2) fail('Jogada inválida')
    const dice = [1 + Math.floor(rand![0] * 6), 1 + Math.floor(rand![1] * 6)]
    this.s = { ...this.s, lastCard: { ...d, dice, pending: false } }
    this.requestBank({ t: 'card', number: d.number, evenDice: (dice[0] + dice[1]) % 2 === 0 })
  }
  /** Carta de escolher jogador: quem tirou escolhe quem paga ou recebe. */
  chooseCardPlayer(targetId: string) {
    const d = this.s.lastCard ?? fail('Nenhuma carta esperando uma escolha')
    const c = R.card(this.s, d.number)
    if (!d.pending || !c || (c.effect.t !== 'chooseReceive' && c.effect.t !== 'choosePay')) fail('Nenhuma carta esperando uma escolha')
    if (d.playerId !== this.actorId) fail('Só quem tirou a carta escolhe')
    this.s = { ...this.s, lastCard: { ...d, pending: false, targetId } }
    this.requestBank({ t: 'card', number: c!.number, targetId })
  }
  /** Uma carta guardada (Habeas Corpus, Compra livre) foi usada ou perdida: volta ao baralho. */
  returnHeld(kind: 'habeasCorpus' | 'compraLivre', n = 1) {
    if (!this.s.deck || n <= 0) return
    const held = [...this.s.deck.held]
    for (let k = 0; k < n; k++) { const i = held.findIndex((num) => R.card(this.s, num)?.effect.t === kind); if (i >= 0) held.splice(i, 1) }
    this.s = { ...this.s, deck: { ...this.s.deck, held } }
  }

  // ---------- dados ----------

  rollDice(rand?: number[]) {
    const dc = this.s.config.dice
    if (!dc || !dc.enabled || dc.dice.length === 0) return fail('Os dados do app estão desligados nesta mesa')
    if (this.s.turnPlayerId !== this.actorId) fail('Não é a sua vez')
    const td = this.s.turnDice?.playerId === this.actorId ? this.s.turnDice : { playerId: this.actorId, doublesInRow: 0, canRoll: true }
    if (!td.canRoll) fail('Você já jogou os dados nesta vez')
    if (!rand || rand.length < dc.dice.length) fail('Jogada inválida')
    const faces = dc.dice.map((d, i) => { const f = dieFaces(d); return f[Math.min(f.length - 1, Math.floor(rand![i] * f.length))] })
    const sum = diceSummable(dc) ? faces.reduce((a, f) => a + Number(f), 0) : null
    const doubles = faces.length >= 2 && faces.every((f) => f === faces[0])
    const rules = !this.s.config.moneyOnly
    let outcome: RollOutcome = 'NORMAL'
    let next = { ...td, canRoll: false }
    if (rules && this.actor.jail) {
      if (doubles) { this.leaveJail('tirou uma dupla nos dados'); outcome = 'LEFT_JAIL' }
      else { this.jailAttemptFailed(); outcome = 'STAYED_IN_JAIL' }
    } else if (doubles) {
      const row = td.doublesInRow + 1
      if (rules && row >= 3) { this.goToJail(this.actorId, 'três duplas seguidas'); outcome = 'THIRD_DOUBLES_JAIL'; next = { ...next, doublesInRow: row } }
      else { outcome = 'DOUBLES_AGAIN'; next = { ...next, doublesInRow: row, canRoll: true } }
    }
    const seq = (this.s.lastRoll?.seq ?? 0) + 1
    this.s = { ...this.s, turnDice: next, lastRoll: { seq, playerId: this.actorId, faces, sum, doubles, outcome, at: this.now } }
  }

  // ---------- detenção ----------

  goToJail(playerId: string, reason: string) {
    if (player(this.s, playerId).jail) fail('Já está na Detenção')
    this.updatePlayer(playerId, (p) => ({ ...p, jail: { failedAttempts: 0 } }))
    this.log(null, playerId, 0, 'OTHER', `Foi para a Detenção · ${reason}`)
  }
  leaveJail(reason: string) {
    if (!this.actor.jail) fail('Você não está na Detenção')
    this.updatePlayer(this.actorId, (p) => ({ ...p, jail: null }))
    this.log(null, this.actorId, 0, 'OTHER', `Saiu da Detenção · ${reason}`)
  }
  jailAttemptFailed() {
    const j = this.actor.jail ?? fail('Você não está na Detenção')
    const n = Math.min(j.failedAttempts + 1, this.s.config.maxJailRounds)
    this.updatePlayer(this.actorId, (p) => ({ ...p, jail: { failedAttempts: n } }))
  }
  useHabeasCorpus() {
    if (this.actor.habeasCorpus <= 0) fail('Você não tem Habeas Corpus')
    if (!this.actor.jail) fail('Você não está na Detenção')
    this.updatePlayer(this.actorId, (p) => ({ ...p, habeasCorpus: p.habeasCorpus - 1 }))
    this.returnHeld('habeasCorpus')
    this.leaveJail('Habeas Corpus')
  }

  // ---------- recuperação judicial ----------

  payDebts(playerId: string) {
    const r = player(this.s, playerId).recovery ?? fail('Não há dívidas')
    const remaining: Debt[] = []
    for (const d of r.debts) {
      if (remaining.length === 0 && player(this.s, playerId).balance >= d.amount) {
        this.updatePlayer(playerId, (p) => ({ ...p, balance: p.balance - d.amount }))
        this.credit(d.creditorId, d.amount)
        this.log(playerId, d.creditorId, d.amount, 'TRANSFER', `Dívida quitada · ${d.reason}`)
      } else remaining.push(d)
    }
    if (remaining.length === r.debts.length) fail('Saldo insuficiente para a próxima dívida')
    this.updatePlayer(playerId, (p) => ({ ...p, recovery: remaining.length ? { ...r, debts: remaining } : null }))
    if (!remaining.length) this.log(null, playerId, 0, 'OTHER', 'Recuperação concluída')
  }

  proposePromissory(creditorId: string, amount: number, dueRound: number) {
    const r = this.actor.recovery ?? fail('Promissória só vale na Recuperação judicial')
    const owed = r.debts.filter((d) => d.creditorId === creditorId).reduce((a, d) => a + d.amount, 0)
    if (owed <= 0) fail(creditorId === BANK_ID ? 'Você não deve ao banco' : 'Você não deve a este jogador')
    if (!(amount > 0) || amount > owed) fail(`O valor deve ser de até ${owed}`)
    if (dueRound <= this.s.round) fail('O prazo deve ser uma rodada futura')
    const p: Promissory = { id: this.newId('n'), debtorId: this.actorId, creditorId, amount, dueRound, status: 'PROPOSED' }
    this.s = { ...this.s, promissories: [...this.s.promissories, p] }
  }

  respondPromissory(id: string, accept: boolean) {
    const p = this.s.promissories.find((n) => n.id === id) ?? fail('Promissória não encontrada')
    if (p.creditorId === BANK_ID) {
      // Promissória ao banco: o banqueiro decide; se o devedor for o banqueiro, outro jogador.
      const debtorIsBanker = player(this.s, p.debtorId).isBanker
      const can = debtorIsBanker ? this.actorId !== p.debtorId || !!this.s.config.sandbox : this.actor.isBanker
      if (!can) fail(debtorIsBanker ? 'Outro jogador precisa responder' : 'Só o banqueiro responde pelo banco')
    } else if (p.creditorId !== this.actorId) fail('Só o credor responde')
    if (p.status !== 'PROPOSED') fail('Já respondida')
    const setStatus = (status: Promissory['status']) => {
      this.s = { ...this.s, promissories: this.s.promissories.map((n) => (n.id === id ? { ...n, status } : n)) }
    }
    if (!accept) { setStatus('REJECTED'); return }
    // A promissória substitui a parte da dívida com este credor.
    const r = player(this.s, p.debtorId).recovery
    if (r) {
      let left = p.amount
      const debts: Debt[] = []
      for (const d of r.debts) {
        if (d.creditorId !== p.creditorId || left === 0) { debts.push(d); continue }
        const cut = Math.min(left, d.amount); left -= cut
        if (d.amount - cut > 0) debts.push({ ...d, amount: d.amount - cut })
      }
      this.updatePlayer(p.debtorId, (x) => ({ ...x, recovery: debts.length ? { ...r, debts } : null }))
    }
    setStatus('ACTIVE')
    this.log(p.debtorId, p.creditorId, 0, 'PROMISSORY', `Promissória de ${p.amount} aceita, vence na rodada ${p.dueRound}`)
  }

  payPromissory(id: string) {
    const p = this.s.promissories.find((n) => n.id === id) ?? fail('Promissória não encontrada')
    if (p.debtorId !== this.actorId || p.status !== 'ACTIVE') fail('Promissória indisponível')
    this.payNow(this.actorId, p.creditorId, p.amount, 'PROMISSORY', 'Promissória paga')
    this.s = { ...this.s, promissories: this.s.promissories.map((n) => (n.id === id ? { ...n, status: 'PAID' } : n)) }
  }

  // ---------- leilão ----------

  startAuction(deedId?: string, label?: string, minBid?: number) {
    this.requireBanker()
    if (!this.s.config.auctionEnabled) fail('Leilão desligado nesta partida')
    if (this.s.auction) fail('Já há um leilão aberto')
    let a: Auction
    if (this.s.config.moneyOnly) {
      const name = (label ?? '').trim().slice(0, 40)
      if (!name) fail('Diga o que está sendo leiloado')
      a = { label: name, minBid: minBid && minBid > 0 ? Math.floor(minBid) : undefined, highestBid: 0, highestBidderId: null }
    } else {
      const id = deedId ?? fail('Escolha a propriedade')
      if (ownership(this.s, id)) fail('Esta propriedade já tem dono')
      a = { deedId: id, highestBid: 0, highestBidderId: null }
    }
    this.s = { ...this.s, auction: this.turnAuction(a) }
  }
  /** Participam todos os jogadores ativos, começando por quem está na vez. */
  private turnAuction(a: Auction): Auction {
    const act = activePlayers(this.s).map((p) => p.id)
    const k = Math.max(0, act.indexOf(this.s.turnPlayerId ?? ''))
    const order = [...act.slice(k), ...act.slice(0, k)]
    return { ...a, order, passed: [], turn: order[0] ?? null, bids: [], seq: (this.s.auction?.seq ?? 0) + 1 }
  }
  /** Próximo da ordem que ainda não desistiu e não tem o maior lance. */
  private nextBidder(a: Auction, after: string): string | null {
    const order = a.order ?? []
    const live = order.filter((id) => !(a.passed ?? []).includes(id))
    if (live.length === 0) return null
    const i = order.indexOf(after)
    for (let k = 1; k <= order.length; k++) {
      const id = order[(i + k) % order.length]
      if (live.includes(id) && id !== a.highestBidderId) return id
    }
    return null
  }
  /** Fecha se sobrou só quem tem o maior lance (ou ninguém). */
  private settleAuction(a: Auction) {
    const live = (a.order ?? []).filter((id) => !(a.passed ?? []).includes(id))
    const next = this.nextBidder(a, a.turn ?? '')
    if (live.length === 0 || (a.highestBidderId && next === null)) { this.s = { ...this.s, auction: a }; this.finishAuction(); return }
    this.s = { ...this.s, auction: { ...a, turn: next } }
  }
  bid(amount: number) {
    const a = this.s.auction ?? fail('Não há leilão aberto')
    if (a.order && a.turn !== this.actorId) fail(a.turn ? `Agora é a vez de ${player(this.s, a.turn).name} dar lance` : 'O leilão está fechando')
    amount = Math.floor(amount)
    if (amount <= a.highestBid) fail(`O lance precisa superar ${a.highestBid}`)
    if (a.minBid && amount < a.minBid) fail(`O lance mínimo é ${a.minBid}`)
    if (this.actor.bankrupt) fail('Quem declarou falência não dá lance')
    if (amount > this.actor.balance) fail('Saldo insuficiente')
    const next: Auction = { ...a, highestBid: amount, highestBidderId: this.actorId, bids: [...(a.bids ?? []), { playerId: this.actorId, amount, at: this.now }] }
    if (!a.order) { this.s = { ...this.s, auction: next }; return }
    this.settleAuction({ ...next, turn: this.actorId })
  }
  passAuction() {
    const a = this.s.auction ?? fail('Não há leilão aberto')
    if (!a.order) fail('Este leilão não é em vez')
    if (a.turn !== this.actorId) fail('Espere a sua vez no leilão')
    this.settleAuction({ ...a, passed: [...(a.passed ?? []), this.actorId], turn: this.actorId })
  }
  /** O banqueiro encerra na hora: vende ao maior lance, se houver. Útil se alguém sumiu. */
  closeAuction() {
    this.requireBanker()
    this.s.auction ?? fail('Não há leilão aberto')
    this.finishAuction()
  }
  private finishAuction() {
    const a = this.s.auction!
    this.s = { ...this.s, auction: null }
    if (a.highestBidderId && !a.deedId) {
      this.payNow(a.highestBidderId, BANK_ID, a.highestBid, 'OTHER', `Arrematou ${a.label} em leilão`)
    } else if (a.highestBidderId && a.deedId) {
      const d = R.deed(this.s, a.deedId)
      this.payNow(a.highestBidderId, BANK_ID, a.highestBid, 'BUY', `Arrematou ${d.name} em leilão`)
      this.setOwnership({ deedId: d.id, ownerId: a.highestBidderId, level: 0, mortgaged: false }, d.id)
    } else this.log(null, null, 0, 'OTHER', `Leilão sem lances: ${a.deedId ? R.deed(this.s, a.deedId).name : a.label}`)
    this.nextAuction()
  }

  // ---------- ordem pelos dados ----------

  rollOrder(rand?: number[]) {
    if (this.s.phase !== 'LOBBY') fail('A partida já começou')
    if (!this.s.config.orderByDice) fail('A ordem pelos dados está desligada')
    if (!canRollOrder(this.s, this.actorId)) fail('Você já jogou: espere os outros')
    if (!rand || rand.length < 2) fail('Jogada inválida')
    const sum = 2 + Math.floor(rand![0] * 6) + Math.floor(rand![1] * 6)
    const rolls = this.s.orderRolls ?? {}
    this.s = { ...this.s, orderRolls: { ...rolls, [this.actorId]: [...(rolls[this.actorId] ?? []), sum] } }
  }

}

export { recoveryTotal }

/** Pode jogar para a ordem: ainda não jogou, ou empatou com alguém na mesma rodada de desempate. */
export function canRollOrder(s: GameState, id: string) {
  const r = s.orderRolls ?? {}
  const mine = r[id] ?? []
  if (mine.length === 0) return true
  return s.players.some((p) => { const q = r[p.id] ?? []; return p.id !== id && q.length >= mine.length && q.slice(0, mine.length).join(',') === mine.join(',') })
}
/** Todos jogaram e não há empate: a ordem está pronta. */
export function orderReady(s: GameState) {
  return s.players.every((p) => !canRollOrder(s, p.id))
}
/** Jogadores do maior para o menor resultado. */
export function orderByRolls(s: GameState) {
  const r = s.orderRolls ?? {}
  const cmp = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] ?? 0) - (a[i] ?? 0); if (d) return d } return 0 }
  return [...s.players].sort((x, y) => cmp(r[x.id] ?? [], r[y.id] ?? []))
}
