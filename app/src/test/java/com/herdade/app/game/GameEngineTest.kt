package com.herdade.app.game

import com.herdade.app.game.engine.Action
import com.herdade.app.game.engine.GameEngine
import com.herdade.app.game.engine.GameError
import com.herdade.app.game.engine.Rules
import com.herdade.app.game.model.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GameEngineTest {

    private var t = 0L
    private fun GameState.act(who: String, a: Action) = GameEngine.reduce(this, who, a, ++t)

    /** Marlon (banqueiro), Ana e Bruno, partida começada. */
    private fun started(config: GameConfig = GameConfig()): GameState =
        GameEngine.newGame("g", "482719", config)
            .act("m", Action.Join("Marlon"))
            .act("a", Action.Join("Ana"))
            .act("b", Action.Join("Bruno"))
            .act("m", Action.Start)

    private fun GameState.approveLast(by: String = "m"): GameState = act(by, Action.DecideRequest(requests.last().id, true))

    private fun GameState.buy(who: String, deedId: String): GameState =
        act(who, Action.RequestBank(BankOp.BuyProperty(deedId))).approveLast(if (who == "m") "a" else "m")

    @Test fun startGivesInitialMoney() {
        val s = started()
        assertEquals(Phase.PLAYING, s.phase)
        s.players.forEach { assertEquals(2_558_000L, it.balance) }
        assertTrue(s.player("m").isBanker)
    }

    @Test fun salaryNeedsBankerApproval() {
        var s = started().act("a", Action.RequestBank(BankOp.Salary))
        assertEquals(2_558_000L, s.player("a").balance)
        s = s.approveLast()
        assertEquals(2_758_000L, s.player("a").balance)
    }

    @Test(expected = GameError::class)
    fun bankerCannotApproveOwnRequest() {
        started().act("m", Action.RequestBank(BankOp.Salary)).approveLast("m")
    }

    @Test fun chargePaidByNfcMovesMoney() {
        var s = started().buy("m", "praca-castro-alves")
        s = s.act("m", Action.CreateCharge(26_000, "Aluguel", "praca-castro-alves"))
        val c = s.charges.last()
        s = s.act("m", Action.AssignChargePayer(c.id, "a"))
        s = s.act("a", Action.PayCharge(c.id, viaNfc = true))
        assertEquals(2_558_000L - 26_000, s.player("a").balance)
        assertEquals(ChargeStatus.PAID, s.charges.last().status)
        assertTrue(s.txns.last().viaNfc)
    }

    @Test fun buildingNeedsFullGroupAndFollowsLevels() {
        var s = started().buy("a", "av-sao-joao")
        val first = Rules.whyCannotBuild(s, "a", "av-sao-joao")
        assertEquals("É preciso ter o grupo de cor completo", first)
        s = s.buy("a", "av-ipiranga")
        assertNull(Rules.whyCannotBuild(s, "a", "av-ipiranga"))
        s = s.act("a", Action.RequestBank(BankOp.Build("av-ipiranga"))).approveLast()
        assertEquals(1, s.ownership("av-ipiranga")!!.level)
        assertEquals(40_000L, Rules.rent(s, "av-ipiranga"))
    }

    @Test fun mortgageAt90AndPayoffAt110() {
        var s = started().buy("a", "jardins") // preço 400.000
        val before = s.player("a").balance
        s = s.act("a", Action.RequestBank(BankOp.Mortgage("jardins"))).approveLast()
        assertEquals(before + 360_000, s.player("a").balance)
        assertEquals(0L, Rules.rent(s, "jardins"))
        s = s.act("a", Action.RequestBank(BankOp.Unmortgage("jardins"))).approveLast()
        assertEquals(before + 360_000 - 440_000, s.player("a").balance)
    }

    @Test fun insufficientFundsOpensRecoveryInsteadOfFailing() {
        var s = started()
        s = s.act("b", Action.RequestBank(BankOp.PayBank(3_000_000, "Teste"))).approveLast()
        val r = s.player("b").recovery
        assertNotNull(r)
        assertEquals(3_000_000L, r!!.total)
        assertEquals(2_558_000L, s.player("b").balance)
    }

    @Test fun recoveryDeadlineEndsInBankruptcy() {
        var s = started()
        s = s.act("b", Action.RequestBank(BankOp.PayBank(3_000_000, "Teste"))).approveLast()
        // Vez de Marlon; Bruno entrou em recuperação fora da vez dele: o prazo é o fim da próxima vez dele.
        s = s.act("m", Action.EndTurn).act("a", Action.EndTurn)
        assertEquals("b", s.turnPlayerId)
        s = s.act("b", Action.EndTurn)
        assertTrue(s.player("b").bankrupt)
    }

    @Test fun promissoryReplacesDebt() {
        var s = started()
        s = s.act("a", Action.CreateCharge(3_000_000, "Aluguel", payerId = "b"))
        s = s.act("b", Action.PayCharge(s.charges.last().id, viaNfc = false))
        assertEquals(3_000_000L, s.player("b").recovery!!.total)
        s = s.act("b", Action.ProposePromissory("a", 3_000_000, dueRound = 3))
        s = s.act("a", Action.RespondPromissory(s.promissories.last().id, true))
        assertNull(s.player("b").recovery)
        assertEquals(PromissoryStatus.ACTIVE, s.promissories.last().status)
    }

    @Test fun dealMovesPropertyCashAndHabeasCorpus() {
        var s = started().buy("m", "av-beira-mar")
        s = s.act("m", Action.RequestBank(BankOp.Card(5))).approveLast("a") // Habeas Corpus
        assertEquals(1, s.player("m").habeasCorpus)
        s = s.buy("a", "av-do-contorno")
        s = s.act("m", Action.Propose("a", Offer(50_000, listOf("av-beira-mar"), 1), Offer(deedIds = listOf("av-do-contorno"))))
        s = s.act("a", Action.RespondProposal(s.proposals.last().id, true))
        assertEquals("a", s.ownership("av-beira-mar")!!.ownerId)
        assertEquals("m", s.ownership("av-do-contorno")!!.ownerId)
        assertEquals(1, s.player("a").habeasCorpus)
    }

    @Test fun cardFromEachPlayer() {
        var s = started().act("a", Action.RequestBank(BankOp.Card(2))).approveLast()
        assertEquals(2_558_000L + 100_000, s.player("a").balance)
        assertEquals(2_558_000L - 50_000, s.player("b").balance)
    }

    @Test fun jailBailOnlyAfterThirdAttempt() {
        var s = started().act("b", Action.GoToJail("Camburão"))
        try { s.act("b", Action.RequestBank(BankOp.Bail)); throw AssertionError("deveria falhar") } catch (_: GameError) {}
        repeat(3) { s = s.act("b", Action.JailAttemptFailed) }
        s = s.act("b", Action.RequestBank(BankOp.Bail)).approveLast()
        assertNull(s.player("b").jail)
        assertEquals(2_558_000L - 50_000, s.player("b").balance)
    }

    @Test fun monopolyStockLimitsHouses() {
        val cfg = GameConfig.forStock(GameConfig(boardId = "monopoly", startMoney = 100_000), StockPreset.MONOPOLY).copy(houseStock = 1)
        var s = started(cfg).buy("a", "mediterranean-avenue").buy("a", "baltic-avenue")
        s = s.act("a", Action.RequestBank(BankOp.Build("baltic-avenue"))).approveLast()
        assertEquals("Estoque de casas esgotado", Rules.whyCannotBuild(s, "a", "mediterranean-avenue"))
        // Grupo completo sem construção neste terreno: aluguel em dobro no Monopoly.
        assertEquals(4L, Rules.rent(s, "mediterranean-avenue"))
    }

    @Test fun endGameByBankerPicksRichest() {
        var s = started().act("a", Action.RequestBank(BankOp.Salary)).approveLast()
        s = s.act("m", Action.EndGame)
        assertEquals(Phase.ENDED, s.phase)
        assertEquals("a", s.winnerId)
    }
}
