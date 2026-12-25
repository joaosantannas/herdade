// Modelo da partida. Valores em unidades do jogo ($), sempre inteiros.

export type Money = number

export type BuildKind = 'NONE' | 'HOUSE' | 'HOTEL' | 'SHOPPING'
export interface RentLevel { name: string; rent: Money; buildCost: Money; kind: BuildKind }

export type DeedKind = 'PROPERTY' | 'COMPANY' | 'RAILROAD'
export interface ColorGroup { id: string; name: string; color: string }

export interface Deed {
  id: string
  number: number
  name: string
  kind: DeedKind
  price: Money
  groupId: string
  position: number
  levels?: RentLevel[]
  /** Companhias: aluguel = soma dos dados × multiplicador (índice = quantas do grupo o dono tem − 1). */
  diceMultipliers?: Money[]
  railroadRents?: Money[]
}

export type SpaceKind = 'START' | 'PROPERTY' | 'LUCK' | 'JAIL' | 'GO_TO_JAIL' | 'HOLIDAY' | 'BUILDER' | 'FREE_BUY' | 'TAX' | 'FREE_PARKING'
export interface BoardSpace { position: number; name: string; kind: SpaceKind; deedId?: string; note?: string }

export type CardKind = 'SORTE' | 'REVES' | 'SORTE_OU_REVES'
export type CardEffect =
  | { t: 'receive'; amount: Money }
  | { t: 'pay'; amount: Money }
  | { t: 'receiveFromEach'; amount: Money }
  | { t: 'goToStartAndReceive'; amount: Money }
  | { t: 'evenOdd'; amount: Money }
  | { t: 'goToJail' }
  | { t: 'habeasCorpus' }
  | { t: 'compraLivre' }
  | { t: 'rollAgain' }
  | { t: 'payEach'; amount: Money }
  /** Andar casas no tabuleiro físico (negativo volta); o app só registra. */
  | { t: 'move'; steps: number }
  /** Fica uma rodada sem jogar: o app pula a vez do jogador. */
  | { t: 'skipTurn' }
  /** Escolhe um jogador que paga a você. */
  | { t: 'chooseReceive'; amount: Money }
  /** Escolhe um jogador para receber de você. */
  | { t: 'choosePay'; amount: Money }
export interface LuckCard { number: number; kind: CardKind; text: string; effect: CardEffect }

export interface BoardPreset {
  id: string
  name: string
  groups: ColorGroup[]
  deeds: Deed[]
  spaces: BoardSpace[]
  cards: LuckCard[]
  startMoney: Money
  salary: Money
  bail: Money
  maxJailRounds: number
  /** Monopoly cobra o terreno em dobro quando o dono tem o grupo todo. */
  doubleRentOnFullGroup: boolean
}

export const BANK_ID = 'bank'

export type StockPreset = 'UNLIMITED' | 'MONOPOLY' | 'CUSTOM'

/** Um dado: numérico com N faces ou com faces escritas pelo banqueiro. */
export type DieSpec = { kind: 'num'; sides: number } | { kind: 'custom'; faces: string[] }
export interface DiceConfig { enabled: boolean; dice: DieSpec[]; showSum: boolean }
export const DIE_SIDES = [4, 6, 8, 10, 12, 20]
export const MAX_DICE = 4
export const defaultDice = (): DiceConfig => ({ enabled: true, dice: [{ kind: 'num', sides: 6 }, { kind: 'num', sides: 6 }], showSum: true })
export const dieFaces = (d: DieSpec): string[] => (d.kind === 'num' ? Array.from({ length: d.sides }, (_, i) => String(i + 1)) : d.faces)
/** Soma só faz sentido quando todos os dados são numéricos. */
export const diceSummable = (c: DiceConfig) => c.dice.every((d) => d.kind === 'num')

export interface GameConfig {
  boardId: string
  stockPreset: StockPreset
  /** null = sem limite */
  houseStock: number | null
  hotelStock: number | null
  startMoney: Money
  salary: Money
  bail: Money
  maxJailRounds: number
  mortgageEnabled: boolean
  auctionEnabled: boolean
  mortgageReceivePct: number
  mortgagePayoffPct: number
  /** Em milésimos: 5 = 0,5% */
  keepMortgageFeePermille: number
  buildingBuybackPct: number
  requireFullGroupToBuild: boolean
  maxPlayers: number
  /** Mesa de teste: um jogador só, sem internet, banqueiro aprova os próprios pedidos. */
  sandbox?: boolean
  /** Apenas transações financeiras: sem imóveis, construções, negociação, Detenção nem falência. */
  moneyOnly?: boolean
  /** Tabuleiro personalizado já montado; vai junto com as regras para todos os aparelhos. */
  customBoard?: BoardPreset
  /** Dados do app. Ausente (mesas antigas) = desligados. */
  dice?: DiceConfig
  /** Baralho de Sorte ou Revés no app: sorteia sem repetir até acabar. Ausente = desligado (escolhe a carta física). */
  cardDeck?: boolean
  /** Quem aprova pedidos: só o banqueiro (os do banqueiro, outro jogador) ou qualquer jogador menos quem pediu. Ausente = banqueiro. */
  approvals?: 'banker' | 'anyone'
  /** Antes de começar, cada um joga os dados; o maior começa e a ordem segue do maior para o menor. */
  orderByDice?: boolean
}

export const defaultConfig = (): GameConfig => ({
  boardId: 'bi-junior',
  stockPreset: 'UNLIMITED',
  houseStock: null,
  hotelStock: null,
  startMoney: 2_558_000,
  salary: 200_000,
  bail: 50_000,
  maxJailRounds: 3,
  mortgageEnabled: true,
  auctionEnabled: false,
  mortgageReceivePct: 90,
  mortgagePayoffPct: 110,
  keepMortgageFeePermille: 5,
  buildingBuybackPct: 50,
  requireFullGroupToBuild: true,
  maxPlayers: 6,
  dice: defaultDice(),
  cardDeck: true,
  approvals: 'anyone',
  orderByDice: false,
})

export function withStock(c: GameConfig, preset: StockPreset): GameConfig {
  if (preset === 'UNLIMITED') return { ...c, stockPreset: preset, houseStock: null, hotelStock: null }
  if (preset === 'MONOPOLY') return { ...c, stockPreset: preset, houseStock: 32, hotelStock: 12 }
  return { ...c, stockPreset: preset, houseStock: c.houseStock ?? 32, hotelStock: c.hotelStock ?? 12 }
}

export type RollOutcome = 'NORMAL' | 'DOUBLES_AGAIN' | 'THIRD_DOUBLES_JAIL' | 'LEFT_JAIL' | 'STAYED_IN_JAIL'
/** Última carta tirada do baralho do app (todos veem). */
export interface CardDraw { seq: number; playerId: string; number: number; dice?: number[]; reshuffled?: boolean; at: number; targetId?: string; /** Carta de par ou ímpar esperando quem tirou jogar os dados. */ pending?: boolean }
export interface DiceRoll { seq: number; playerId: string; faces: string[]; sum: number | null; doubles: boolean; outcome: RollOutcome; at: number }

export interface JailState { failedAttempts: number }
export interface Debt { creditorId: string; amount: Money; reason: string }
export interface Recovery { debts: Debt[]; turnEndsLeft: number }
export const recoveryTotal = (r: Recovery) => r.debts.reduce((a, d) => a + d.amount, 0)

export interface Player {
  /** Vezes que o jogador vai perder (carta "fique uma rodada sem jogar"). */
  skipTurns?: number
  id: string
  name: string
  colorIndex: number
  balance: Money
  isBanker: boolean
  jail: JailState | null
  recovery: Recovery | null
  bankrupt: boolean
  bankruptRound: number | null
  habeasCorpus: number
  compraLivre: number
  connected: boolean
}

export interface Ownership { deedId: string; ownerId: string; level: number; mortgaged: boolean }

export type TxnKind = 'RENT' | 'SALARY' | 'CARD' | 'BUY' | 'BUILD' | 'SELL_BUILDING' | 'MORTGAGE' | 'UNMORTGAGE' | 'BAIL' | 'DEAL' | 'PROMISSORY' | 'TRANSFER' | 'BANKRUPTCY' | 'OTHER'
export type PayVia = 'nfc' | 'qr' | 'mesa'
export interface Txn {
  id: string
  round: number
  at: number
  fromId: string | null
  toId: string | null
  amount: Money
  kind: TxnKind
  description: string
  via?: PayVia
}

export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type BankOp =
  | { t: 'salary' }
  | { t: 'card'; number: number; evenDice?: boolean; targetId?: string }
  | { t: 'buy'; deedId: string; viaFreeBuySpace?: boolean }
  | { t: 'build'; deedId: string; viaBuilderSpace?: boolean }
  | { t: 'sellBuilding'; deedId: string }
  | { t: 'mortgage'; deedId: string }
  | { t: 'unmortgage'; deedId: string }
  | { t: 'bail' }
  /** Modo só transações: hipoteca da escritura de papel pelo valor digitado. */
  | { t: 'mortgageValue'; value: Money; label: string }
  | { t: 'unmortgageValue'; mortgageId: string }
  | { t: 'payBank'; amount: Money; reason: string }
  | { t: 'receiveFromBank'; amount: Money; reason: string }

export interface BankRequest { id: string; playerId: string; op: BankOp; createdAt: number; status: RequestStatus; decidedBy?: string }

export type ChargeStatus = 'OPEN' | 'PAID' | 'REJECTED' | 'CANCELLED'
export interface Charge {
  id: string
  receiverId: string
  amount: Money
  reason: string
  deedId?: string
  /** Preenchido quando quem cobra lê o cartão, quando quem paga lê o QR ou quando quem cobra escolhe da lista. */
  payerId?: string
  via?: PayVia
  status: ChargeStatus
  createdAt: number
}

export interface Offer { cash: Money; deedIds: string[]; habeasCorpus: number }
export const emptyOffer = (): Offer => ({ cash: 0, deedIds: [], habeasCorpus: 0 })
export const offerIsEmpty = (o: Offer) => o.cash === 0 && o.deedIds.length === 0 && o.habeasCorpus === 0

/** OPEN → (quem recebe aceita) → AWAITING_TAP → (encosta o cartão) → ACCEPTED */
export type ProposalStatus = 'OPEN' | 'AWAITING_TAP' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'
export type MortgageChoice = 'KEEP' | 'PAY_OFF'
export interface Proposal {
  id: string
  fromId: string
  toId: string
  give: Offer
  take: Offer
  status: ProposalStatus
  createdAt: number
  counterOf?: string
  proposerMortgageChoices: Record<string, MortgageChoice>
  acceptorMortgageChoices: Record<string, MortgageChoice>
}

export type PromissoryStatus = 'PROPOSED' | 'ACTIVE' | 'PAID' | 'REJECTED'
export interface Promissory { id: string; debtorId: string; creditorId: string; amount: Money; dueRound: number; status: PromissoryStatus }

export interface AuctionBid { playerId: string; amount: Money; at: number }
/** Leilão em vez: cada participante, na ordem, dá um lance maior ou desiste; termina quando sobra um. */
export interface Auction { deedId?: string; /** Modo só transações: o que o banqueiro está leiloando. */ label?: string; minBid?: Money; highestBid: Money; highestBidderId: string | null
  order?: string[]; passed?: string[]; turn?: string | null; bids?: AuctionBid[]; seq?: number }
/** Hipoteca pelo valor digitado (modo só transações). */
export interface FreeMortgage { id: string; playerId: string; label: string; value: Money; received: Money; payoff: Money; open: boolean }

export type Phase = 'LOBBY' | 'PLAYING' | 'ENDED'

export interface GameState {
  id: string
  tableCode: string
  config: GameConfig
  phase: Phase
  players: Player[]
  ownerships: Ownership[]
  /** Cartões NFC gravados: id do cartão → jogador. */
  cards: Record<string, string>
  round: number
  turnPlayerId: string | null
  txns: Txn[]
  requests: BankRequest[]
  charges: Charge[]
  proposals: Proposal[]
  promissories: Promissory[]
  auction: Auction | null
  /** Propriedades esperando a vez de ir a leilão (de quem declarou falência). */
  auctionQueue?: string[]
  freeMortgages?: FreeMortgage[]
  /** Patrimônio de cada jogador ao longo da partida (para o gráfico do telão). */
  series?: { at: number; v: Record<string, number> }[]
  /** Última jogada de dados da mesa (todos veem). */
  lastRoll?: DiceRoll | null
  /** Baralho do app: cartas já tiradas e cartas guardadas por jogadores (Habeas Corpus, Compra livre). */
  deck?: { drawn: number[]; held: number[] } | null
  lastCard?: CardDraw | null
  /** Ordem pelos dados, no saguão: as somas de cada jogador (mais de uma em caso de empate). */
  orderRolls?: Record<string, number[]>
  /** Controle da vez atual: quantas duplas seguidas e se ainda pode jogar. */
  turnDice?: { playerId: string; doublesInRow: number; canRoll: boolean } | null
  winnerId: string | null
  endedByBanker: boolean
  version: number
  idSeq: number
}

// Consultas simples ao estado

export const player = (s: GameState, id: string): Player => {
  const p = s.players.find((x) => x.id === id)
  if (!p) throw new Error('Jogador não encontrado')
  return p
}
export const playerOrNull = (s: GameState, id: string | null | undefined) => s.players.find((x) => x.id === id) ?? null
export const ownership = (s: GameState, deedId: string) => s.ownerships.find((o) => o.deedId === deedId) ?? null
export const ownedBy = (s: GameState, playerId: string) => s.ownerships.filter((o) => o.ownerId === playerId)
export const banker = (s: GameState) => s.players.find((p) => p.isBanker) ?? null
export const activePlayers = (s: GameState) => s.players.filter((p) => !p.bankrupt)
/** Promissórias que esperam a resposta deste jogador (as dele e, para o banqueiro, as do banco). */
export const promissoriesFor = (s: GameState, me: string) => {
  const meP = playerOrNull(s, me)
  return s.promissories.filter((n) => {
    if (n.status !== 'PROPOSED') return false
    if (n.creditorId !== BANK_ID) return n.creditorId === me
    const debtorIsBanker = playerOrNull(s, n.debtorId)?.isBanker
    return debtorIsBanker ? n.debtorId !== me || !!s.config.sandbox : !!meP?.isBanker
  })
}

export const nameOf = (s: GameState, id: string | null | undefined) =>
  id == null ? '—' : id === BANK_ID ? 'Banco' : playerOrNull(s, id)?.name ?? '?'
