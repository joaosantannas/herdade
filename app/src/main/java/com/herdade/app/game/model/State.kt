package com.herdade.app.game.model

import kotlinx.serialization.Serializable

/** Quem é o dono de quê. Quem recebe dinheiro do banco ou paga a ele usa este id. */
const val BANK_ID = "bank"

@Serializable
enum class StockPreset { UNLIMITED, MONOPOLY, CUSTOM }

@Serializable
data class GameConfig(
    val boardId: String = "bi-junior",
    val stockPreset: StockPreset = StockPreset.UNLIMITED,
    /** null = sem limite. */
    val houseStock: Int? = null,
    val hotelStock: Int? = null,
    val startMoney: Money = 2_558_000,
    val salary: Money = 200_000,
    val bail: Money = 50_000,
    val maxJailRounds: Int = 3,
    val mortgageEnabled: Boolean = true,
    val auctionEnabled: Boolean = false,
    /** Percentual do preço recebido ao hipotecar. */
    val mortgageReceivePct: Int = 90,
    /** Percentual do preço pago para quitar a hipoteca. */
    val mortgagePayoffPct: Int = 110,
    /** Taxa, em décimos de ponto percentual, para quem compra um imóvel e mantém a hipoteca (5 = 0,5%). */
    val keepMortgageFeePermille: Int = 5,
    /** Quanto o banco devolve ao recomprar uma construção. */
    val buildingBuybackPct: Int = 50,
    val requireFullGroupToBuild: Boolean = true,
    val maxPlayers: Int = 6,
) {
    companion object {
        fun forStock(base: GameConfig, preset: StockPreset): GameConfig = when (preset) {
            StockPreset.UNLIMITED -> base.copy(stockPreset = preset, houseStock = null, hotelStock = null)
            StockPreset.MONOPOLY -> base.copy(stockPreset = preset, houseStock = 32, hotelStock = 12)
            StockPreset.CUSTOM -> base.copy(stockPreset = preset)
        }
    }
}

@Serializable
data class JailState(
    /** Tentativas de tirar dupla que já falharam. */
    val failedAttempts: Int = 0,
)

@Serializable
data class Debt(
    val creditorId: String,
    val amount: Money,
    val reason: String,
)

/** Recuperação judicial: dívida pendente e prazo contado em "vezes" do devedor. */
@Serializable
data class Recovery(
    val debts: List<Debt>,
    /** Quantos fins de vez do devedor ainda cabem no prazo. Chegando a 0 com dívida, falência. */
    val turnEndsLeft: Int,
) {
    val total: Money get() = debts.sumOf { it.amount }
}

@Serializable
data class Player(
    val id: String,
    val name: String,
    val colorIndex: Int,
    val balance: Money = 0,
    val isBanker: Boolean = false,
    val jail: JailState? = null,
    val recovery: Recovery? = null,
    val bankrupt: Boolean = false,
    val bankruptRound: Int? = null,
    val habeasCorpus: Int = 0,
    val compraLivre: Int = 0,
    val connected: Boolean = true,
)

@Serializable
data class Ownership(
    val deedId: String,
    val ownerId: String,
    /** Índice em Deed.levels. 0 = terreno. */
    val level: Int = 0,
    val mortgaged: Boolean = false,
)

@Serializable
enum class TxnKind { RENT, SALARY, CARD, BUY, BUILD, SELL_BUILDING, MORTGAGE, UNMORTGAGE, BAIL, DEAL, PROMISSORY, TRANSFER, BANKRUPTCY, OTHER }

@Serializable
data class Txn(
    val id: String,
    val round: Int,
    val at: Long,
    val fromId: String?,
    val toId: String?,
    val amount: Money,
    val kind: TxnKind,
    val description: String,
    val viaNfc: Boolean = false,
)

@Serializable
enum class RequestStatus { PENDING, APPROVED, REJECTED }

/** O que um jogador pede ao banco. Todo pedido passa pela aprovação do banqueiro. */
@Serializable
sealed interface BankOp {
    @Serializable data object Salary : BankOp
    @Serializable data class Card(val number: Int, val evenDice: Boolean? = null) : BankOp
    @Serializable data class BuyProperty(val deedId: String, val viaFreeBuySpace: Boolean = false) : BankOp
    @Serializable data class Build(val deedId: String, val viaBuilderSpace: Boolean = false) : BankOp
    @Serializable data class SellBuilding(val deedId: String) : BankOp
    @Serializable data class Mortgage(val deedId: String) : BankOp
    @Serializable data class Unmortgage(val deedId: String) : BankOp
    @Serializable data object Bail : BankOp
    @Serializable data class PayBank(val amount: Money, val reason: String) : BankOp
    @Serializable data class ReceiveFromBank(val amount: Money, val reason: String) : BankOp
}

@Serializable
data class BankRequest(
    val id: String,
    val playerId: String,
    val op: BankOp,
    val createdAt: Long,
    val status: RequestStatus = RequestStatus.PENDING,
    val decidedBy: String? = null,
)

@Serializable
enum class ChargeStatus { OPEN, PAID, REJECTED, CANCELLED }

/** Uma cobrança entre jogadores (a "maquininha"). */
@Serializable
data class Charge(
    val id: String,
    val receiverId: String,
    val amount: Money,
    val reason: String,
    val deedId: String? = null,
    /** Preenchido quando os celulares se encostam, ou quando quem cobra escolhe da lista. */
    val payerId: String? = null,
    val status: ChargeStatus = ChargeStatus.OPEN,
    val createdAt: Long,
)

@Serializable
data class Offer(
    val cash: Money = 0,
    val deedIds: List<String> = emptyList(),
    val habeasCorpus: Int = 0,
) {
    val isEmpty: Boolean get() = cash == 0L && deedIds.isEmpty() && habeasCorpus == 0
}

@Serializable
enum class ProposalStatus { OPEN, ACCEPTED, REJECTED, CANCELLED }

@Serializable
enum class MortgageChoice { KEEP, PAY_OFF }

@Serializable
data class Proposal(
    val id: String,
    val fromId: String,
    val toId: String,
    /** O que quem propõe entrega. */
    val give: Offer,
    /** O que quem propõe recebe. */
    val take: Offer,
    val status: ProposalStatus = ProposalStatus.OPEN,
    val createdAt: Long,
    /** Contraproposta: id da proposta que esta substitui. */
    val counterOf: String? = null,
    /** O que quem propõe escolheu para cada imóvel hipotecado que vai receber. */
    val proposerMortgageChoices: Map<String, MortgageChoice> = emptyMap(),
)

@Serializable
enum class PromissoryStatus { PROPOSED, ACTIVE, PAID, REJECTED }

@Serializable
data class Promissory(
    val id: String,
    val debtorId: String,
    val creditorId: String,
    val amount: Money,
    /** Rodada até a qual deve ser paga. */
    val dueRound: Int,
    val status: PromissoryStatus = PromissoryStatus.PROPOSED,
)

@Serializable
data class Auction(
    val deedId: String,
    val highestBid: Money = 0,
    val highestBidderId: String? = null,
)

@Serializable
enum class Phase { LOBBY, PLAYING, ENDED }

@Serializable
data class GameState(
    val id: String,
    val tableCode: String,
    val config: GameConfig,
    val phase: Phase = Phase.LOBBY,
    val players: List<Player> = emptyList(),
    val ownerships: List<Ownership> = emptyList(),
    val round: Int = 1,
    val turnPlayerId: String? = null,
    val txns: List<Txn> = emptyList(),
    val requests: List<BankRequest> = emptyList(),
    val charges: List<Charge> = emptyList(),
    val proposals: List<Proposal> = emptyList(),
    val promissories: List<Promissory> = emptyList(),
    val auction: Auction? = null,
    val winnerId: String? = null,
    val endedByBanker: Boolean = false,
    val version: Long = 0,
    val idSeq: Long = 0,
) {
    fun player(id: String): Player = players.first { it.id == id }
    fun playerOrNull(id: String?): Player? = players.firstOrNull { it.id == id }
    fun ownership(deedId: String): Ownership? = ownerships.firstOrNull { it.deedId == deedId }
    fun ownedBy(playerId: String): List<Ownership> = ownerships.filter { it.ownerId == playerId }
    val banker: Player? get() = players.firstOrNull { it.isBanker }
    val activePlayers: List<Player> get() = players.filter { !it.bankrupt }
    fun nameOf(id: String?): String = when (id) {
        null -> "—"
        BANK_ID -> "Banco"
        else -> playerOrNull(id)?.name ?: "?"
    }
}
