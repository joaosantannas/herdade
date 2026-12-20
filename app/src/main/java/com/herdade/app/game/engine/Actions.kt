package com.herdade.app.game.engine

import com.herdade.app.game.model.BankOp
import com.herdade.app.game.model.GameConfig
import com.herdade.app.game.model.MortgageChoice
import com.herdade.app.game.model.Money
import com.herdade.app.game.model.Offer
import kotlinx.serialization.Serializable

/**
 * Tudo o que um jogador pode fazer. O celular do banqueiro (o cofre central) recebe estas ações,
 * aplica as regras e devolve o novo estado para a mesa toda.
 */
@Serializable
sealed interface Action {
    // Mesa
    @Serializable data class Join(val name: String) : Action
    @Serializable data class UpdateConfig(val config: GameConfig) : Action
    @Serializable data object Start : Action
    @Serializable data object EndTurn : Action
    @Serializable data object EndGame : Action

    // Cobrança entre jogadores (maquininha)
    @Serializable data class CreateCharge(val amount: Money, val reason: String, val deedId: String? = null, val payerId: String? = null) : Action
    @Serializable data class AssignChargePayer(val chargeId: String, val payerId: String) : Action
    @Serializable data class PayCharge(val chargeId: String, val viaNfc: Boolean) : Action
    @Serializable data class RejectCharge(val chargeId: String) : Action
    @Serializable data class CancelCharge(val chargeId: String) : Action

    // Banco
    @Serializable data class RequestBank(val op: BankOp) : Action
    @Serializable data class DecideRequest(val requestId: String, val approve: Boolean) : Action

    // Negociação
    @Serializable data class Propose(
        val toId: String,
        val give: Offer,
        val take: Offer,
        val counterOf: String? = null,
        /** Escolha de quem propõe para cada imóvel hipotecado que vai receber. */
        val mortgageChoices: Map<String, MortgageChoice> = emptyMap(),
    ) : Action
    @Serializable data class RespondProposal(
        val proposalId: String,
        val accept: Boolean,
        /** Escolha de quem aceita para cada imóvel hipotecado que vai receber. */
        val mortgageChoices: Map<String, MortgageChoice> = emptyMap(),
    ) : Action
    @Serializable data class CancelProposal(val proposalId: String) : Action
    @Serializable data class UseCompraLivre(val deedId: String) : Action

    // Detenção
    @Serializable data class GoToJail(val reason: String) : Action
    @Serializable data object LeaveJailByDoubles : Action
    @Serializable data object JailAttemptFailed : Action
    @Serializable data object UseHabeasCorpus : Action

    // Recuperação judicial
    @Serializable data object PayDebts : Action
    @Serializable data class ProposePromissory(val creditorId: String, val amount: Money, val dueRound: Int) : Action
    @Serializable data class RespondPromissory(val promissoryId: String, val accept: Boolean) : Action
    @Serializable data class PayPromissory(val promissoryId: String) : Action

    // Leilão
    @Serializable data class StartAuction(val deedId: String) : Action
    @Serializable data class Bid(val amount: Money) : Action
    @Serializable data object CloseAuction : Action
}

class GameError(message: String) : Exception(message)
