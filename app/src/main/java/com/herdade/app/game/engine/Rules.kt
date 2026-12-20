package com.herdade.app.game.engine

import com.herdade.app.game.data.Boards
import com.herdade.app.game.model.*

/** Cálculos que as telas e o motor usam: aluguel, estoque, patrimônio, grupo completo. */
object Rules {

    fun board(s: GameState): BoardPreset = Boards.byId(s.config.boardId)

    fun ownsFullGroup(s: GameState, playerId: String, groupId: String): Boolean {
        val deeds = board(s).deedsInGroup(groupId)
        return deeds.isNotEmpty() && deeds.all { s.ownership(it.id)?.ownerId == playerId }
    }

    /**
     * Aluguel que o dono cobra. Para companhias, informe a soma dos dados.
     * Propriedade hipotecada não cobra aluguel.
     */
    fun rent(s: GameState, deedId: String, diceSum: Int? = null): Money {
        val b = board(s)
        val deed = b.deed(deedId)
        val own = s.ownership(deedId) ?: return 0
        if (own.mortgaged) return 0
        return when (deed.kind) {
            DeedKind.PROPERTY -> {
                val base = deed.levels[own.level].rent
                if (own.level == 0 && b.doubleRentOnFullGroup && ownsFullGroup(s, own.ownerId, deed.groupId)) base * 2 else base
            }
            DeedKind.COMPANY -> {
                val count = b.deedsInGroup(deed.groupId).count { s.ownership(it.id)?.ownerId == own.ownerId }
                val mult = deed.diceMultipliers.getOrElse(count - 1) { deed.diceMultipliers.last() }
                (diceSum ?: 0) * mult
            }
            DeedKind.RAILROAD -> {
                val count = b.deedsInGroup(deed.groupId).count { s.ownership(it.id)?.ownerId == own.ownerId }
                deed.railroadRents.getOrElse(count - 1) { deed.railroadRents.last() }
            }
        }
    }

    fun housesIn(s: GameState, own: Ownership): Int {
        val deed = board(s).deed(own.deedId)
        if (deed.kind != DeedKind.PROPERTY || own.level == 0) return 0
        if (deed.levels[own.level].kind != BuildKind.HOUSE) return 0
        return deed.levels.take(own.level + 1).count { it.kind == BuildKind.HOUSE }
    }

    fun hotelsIn(s: GameState, own: Ownership): Int {
        val deed = board(s).deed(own.deedId)
        if (deed.kind != DeedKind.PROPERTY || own.level == 0) return 0
        val k = deed.levels[own.level].kind
        return if (k == BuildKind.HOTEL || k == BuildKind.SHOPPING) 1 else 0
    }

    fun housesLeft(s: GameState): Int? = s.config.houseStock?.let { it - s.ownerships.sumOf { o -> housesIn(s, o) } }
    fun hotelsLeft(s: GameState): Int? = s.config.hotelStock?.let { it - s.ownerships.sumOf { o -> hotelsIn(s, o) } }

    /** Quanto já foi gasto em obras numa propriedade. */
    fun buildingValue(s: GameState, own: Ownership): Money {
        val deed = board(s).deed(own.deedId)
        return deed.levels.take(own.level + 1).sumOf { it.buildCost }
    }

    fun mortgageReceive(s: GameState, deed: Deed): Money = deed.price * s.config.mortgageReceivePct / 100
    fun mortgagePayoff(s: GameState, deed: Deed): Money = deed.price * s.config.mortgagePayoffPct / 100

    /** Por que não dá para construir aqui agora; null = pode. */
    fun whyCannotBuild(s: GameState, playerId: String, deedId: String): String? {
        val deed = board(s).deed(deedId)
        val own = s.ownership(deedId) ?: return "Propriedade sem dono"
        if (own.ownerId != playerId) return "Esta propriedade não é sua"
        if (deed.kind != DeedKind.PROPERTY) return "Só propriedades recebem construções"
        if (own.mortgaged) return "Quite a hipoteca antes de construir"
        if (own.level >= deed.levels.lastIndex) return "Já está no nível máximo"
        if (s.config.requireFullGroupToBuild) {
            if (!ownsFullGroup(s, playerId, deed.groupId)) return "É preciso ter o grupo de cor completo"
            val anyMortgaged = board(s).deedsInGroup(deed.groupId).any { s.ownership(it.id)?.mortgaged == true }
            if (anyMortgaged) return "Há imóvel hipotecado no grupo"
        }
        val next = deed.levels[own.level + 1]
        when (next.kind) {
            BuildKind.HOUSE -> housesLeft(s)?.let { if (it <= 0) return "Estoque de casas esgotado" }
            BuildKind.HOTEL, BuildKind.SHOPPING -> {
                // Passar de casa para hotel usa uma peça de hotel; as casas voltam ao estoque.
                // Hotel e shopping ocupam a mesma peça.
                if (hotelsIn(s, own) == 0) hotelsLeft(s)?.let { if (it <= 0) return "Estoque de hotéis esgotado" }
            }
            BuildKind.NONE -> Unit
        }
        if (s.player(playerId).balance < next.buildCost) return "Saldo insuficiente"
        return null
    }

    /**
     * Patrimônio para o ranking: dinheiro + imóveis + construções − hipotecas em aberto,
     * mais promissórias a receber, menos promissórias a pagar.
     */
    fun patrimony(s: GameState, playerId: String): Money {
        val p = s.player(playerId)
        if (p.bankrupt) return 0
        val b = board(s)
        val estate = s.ownedBy(playerId).sumOf { o ->
            val d = b.deed(o.deedId)
            val land = if (o.mortgaged) d.price - mortgagePayoff(s, d) else d.price
            land + buildingValue(s, o)
        }
        val credit = s.promissories.filter { it.status == PromissoryStatus.ACTIVE && it.creditorId == playerId }.sumOf { it.amount }
        val debit = s.promissories.filter { it.status == PromissoryStatus.ACTIVE && it.debtorId == playerId }.sumOf { it.amount }
        val debts = p.recovery?.total ?: 0L
        return p.balance + estate + credit - debit - debts
    }

    fun ranking(s: GameState): List<Pair<Player, Money>> =
        s.players.map { it to patrimony(s, it.id) }
            .sortedWith(compareBy<Pair<Player, Money>> { it.first.bankrupt }.thenByDescending { it.second })
}
