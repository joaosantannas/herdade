package com.herdade.app.game.model

import kotlinx.serialization.Serializable

/** Valores em unidades do jogo ($). Sempre inteiros. */
typealias Money = Long

@Serializable
enum class BuildKind { NONE, HOUSE, HOTEL, SHOPPING }

/** Um nível de uma propriedade: terreno, casa, hotel, shopping... */
@Serializable
data class RentLevel(
    val name: String,
    val rent: Money,
    /** Custo para construir ESTE nível a partir do anterior. 0 no terreno. */
    val buildCost: Money,
    val kind: BuildKind,
)

@Serializable
enum class DeedKind { PROPERTY, COMPANY, RAILROAD }

@Serializable
data class ColorGroup(val id: String, val name: String, val argb: Long)

/** Título de posse: propriedade, companhia ou ferrovia. */
@Serializable
data class Deed(
    val id: String,
    val number: Int,
    val name: String,
    val kind: DeedKind,
    val price: Money,
    val groupId: String,
    val position: Int,
    /** Só propriedades. levels[0] é o terreno. */
    val levels: List<RentLevel> = emptyList(),
    /** Companhias: aluguel = soma dos dados × multiplicador. Índice = quantas do grupo o dono tem, menos 1. */
    val diceMultipliers: List<Money> = emptyList(),
    /** Ferrovias: aluguel pela quantidade de ferrovias do dono, menos 1. */
    val railroadRents: List<Money> = emptyList(),
)

@Serializable
enum class SpaceKind { START, PROPERTY, LUCK, JAIL, GO_TO_JAIL, HOLIDAY, BUILDER, FREE_BUY, TAX, FREE_PARKING }

@Serializable
data class BoardSpace(
    val position: Int,
    val name: String,
    val kind: SpaceKind,
    val deedId: String? = null,
    val note: String? = null,
)

@Serializable
enum class CardKind { SORTE, REVES, SORTE_OU_REVES }

@Serializable
sealed interface CardEffect {
    @Serializable data class Receive(val amount: Money) : CardEffect
    @Serializable data class Pay(val amount: Money) : CardEffect
    @Serializable data class ReceiveFromEach(val amount: Money) : CardEffect
    @Serializable data class GoToStartAndReceive(val amount: Money) : CardEffect
    @Serializable data class EvenOdd(val amount: Money) : CardEffect
    @Serializable data object GoToJail : CardEffect
    @Serializable data object HabeasCorpus : CardEffect
    @Serializable data object CompraLivre : CardEffect
    @Serializable data object RollAgain : CardEffect
}

@Serializable
data class LuckCard(
    val number: Int,
    val kind: CardKind,
    val text: String,
    val effect: CardEffect,
)

/** Um tabuleiro completo: títulos, casas, cartas e valores padrão. */
@Serializable
data class BoardPreset(
    val id: String,
    val name: String,
    val groups: List<ColorGroup>,
    val deeds: List<Deed>,
    val spaces: List<BoardSpace>,
    val cards: List<LuckCard>,
    val startMoney: Money,
    val salary: Money,
    val bail: Money,
    val maxJailRounds: Int,
    /** Monopoly cobra aluguel em dobro no terreno quando o dono tem o grupo todo. */
    val doubleRentOnFullGroup: Boolean,
) {
    fun deed(id: String): Deed = deeds.first { it.id == id }
    fun group(id: String): ColorGroup = groups.first { it.id == id }
    fun deedsInGroup(groupId: String): List<Deed> = deeds.filter { it.groupId == groupId }
    fun card(number: Int): LuckCard = cards.first { it.number == number }
}
