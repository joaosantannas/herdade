package com.herdade.app.game.data

import com.herdade.app.game.model.*

/**
 * Monopoly, edição americana padrão: preços e aluguéis das 22 ruas, 4 ferrovias e 2 companhias.
 * As cartas de Chance e Community Chest não estão cadastradas: o jogador registra o valor da carta
 * em "Pagar ao banco" ou "Receber do banco".
 */
object Monopoly {
    private fun levels(r: List<Money>, house: Money) = listOf(
        RentLevel("Terreno", r[0], 0, BuildKind.NONE),
        RentLevel("1 casa", r[1], house, BuildKind.HOUSE),
        RentLevel("2 casas", r[2], house, BuildKind.HOUSE),
        RentLevel("3 casas", r[3], house, BuildKind.HOUSE),
        RentLevel("4 casas", r[4], house, BuildKind.HOUSE),
        RentLevel("Hotel", r[5], house, BuildKind.HOTEL),
    )

    val groups = listOf(
        ColorGroup("brown", "Marrom", 0xFF8B5A3C),
        ColorGroup("lightblue", "Azul-claro", 0xFF8EC9E8),
        ColorGroup("pink", "Rosa", 0xFFD0609E),
        ColorGroup("orange", "Laranja", 0xFFE3A35A),
        ColorGroup("red", "Vermelho", 0xFFC8574B),
        ColorGroup("yellow", "Amarelo", 0xFFE2C54B),
        ColorGroup("green", "Verde", 0xFF5FA36F),
        ColorGroup("darkblue", "Azul-escuro", 0xFF3E5FB0),
        ColorGroup("railroad", "Ferrovias", 0xFFA3A89F),
        ColorGroup("utility", "Companhias", 0xFF7F8A83),
    )

    val deeds = listOf(
        Deed("mediterranean-avenue", 1, "Mediterranean Avenue", DeedKind.PROPERTY, 60, "brown", 1, levels(listOf(2, 10, 30, 90, 160, 250), 50)),
        Deed("baltic-avenue", 2, "Baltic Avenue", DeedKind.PROPERTY, 60, "brown", 3, levels(listOf(4, 20, 60, 180, 320, 450), 50)),
        Deed("reading-railroad", 3, "Reading Railroad", DeedKind.RAILROAD, 200, "railroad", 5, railroadRents = listOf(25, 50, 100, 200)),
        Deed("oriental-avenue", 4, "Oriental Avenue", DeedKind.PROPERTY, 100, "lightblue", 6, levels(listOf(6, 30, 90, 270, 400, 550), 50)),
        Deed("vermont-avenue", 5, "Vermont Avenue", DeedKind.PROPERTY, 100, "lightblue", 8, levels(listOf(6, 30, 90, 270, 400, 550), 50)),
        Deed("connecticut-avenue", 6, "Connecticut Avenue", DeedKind.PROPERTY, 120, "lightblue", 9, levels(listOf(8, 40, 100, 300, 450, 600), 50)),
        Deed("st-charles-place", 7, "St. Charles Place", DeedKind.PROPERTY, 140, "pink", 11, levels(listOf(10, 50, 150, 450, 625, 750), 100)),
        Deed("electric-company", 8, "Electric Company", DeedKind.COMPANY, 150, "utility", 12, diceMultipliers = listOf(4, 10)),
        Deed("states-avenue", 9, "States Avenue", DeedKind.PROPERTY, 140, "pink", 13, levels(listOf(10, 50, 150, 450, 625, 750), 100)),
        Deed("virginia-avenue", 10, "Virginia Avenue", DeedKind.PROPERTY, 160, "pink", 14, levels(listOf(12, 60, 180, 500, 700, 900), 100)),
        Deed("pennsylvania-railroad", 11, "Pennsylvania Railroad", DeedKind.RAILROAD, 200, "railroad", 15, railroadRents = listOf(25, 50, 100, 200)),
        Deed("st-james-place", 12, "St. James Place", DeedKind.PROPERTY, 180, "orange", 16, levels(listOf(14, 70, 200, 550, 750, 950), 100)),
        Deed("tennessee-avenue", 13, "Tennessee Avenue", DeedKind.PROPERTY, 180, "orange", 18, levels(listOf(14, 70, 200, 550, 750, 950), 100)),
        Deed("new-york-avenue", 14, "New York Avenue", DeedKind.PROPERTY, 200, "orange", 19, levels(listOf(16, 80, 220, 600, 800, 1000), 100)),
        Deed("kentucky-avenue", 15, "Kentucky Avenue", DeedKind.PROPERTY, 220, "red", 21, levels(listOf(18, 90, 250, 700, 875, 1050), 150)),
        Deed("indiana-avenue", 16, "Indiana Avenue", DeedKind.PROPERTY, 220, "red", 23, levels(listOf(18, 90, 250, 700, 875, 1050), 150)),
        Deed("illinois-avenue", 17, "Illinois Avenue", DeedKind.PROPERTY, 240, "red", 24, levels(listOf(20, 100, 300, 750, 925, 1100), 150)),
        Deed("b-o-railroad", 18, "B&O Railroad", DeedKind.RAILROAD, 200, "railroad", 25, railroadRents = listOf(25, 50, 100, 200)),
        Deed("atlantic-avenue", 19, "Atlantic Avenue", DeedKind.PROPERTY, 260, "yellow", 26, levels(listOf(22, 110, 330, 800, 975, 1150), 150)),
        Deed("ventnor-avenue", 20, "Ventnor Avenue", DeedKind.PROPERTY, 260, "yellow", 27, levels(listOf(22, 110, 330, 800, 975, 1150), 150)),
        Deed("water-works", 21, "Water Works", DeedKind.COMPANY, 150, "utility", 28, diceMultipliers = listOf(4, 10)),
        Deed("marvin-gardens", 22, "Marvin Gardens", DeedKind.PROPERTY, 280, "yellow", 29, levels(listOf(24, 120, 360, 850, 1025, 1200), 150)),
        Deed("pacific-avenue", 23, "Pacific Avenue", DeedKind.PROPERTY, 300, "green", 31, levels(listOf(26, 130, 390, 900, 1100, 1275), 200)),
        Deed("north-carolina-avenue", 24, "North Carolina Avenue", DeedKind.PROPERTY, 300, "green", 32, levels(listOf(26, 130, 390, 900, 1100, 1275), 200)),
        Deed("pennsylvania-avenue", 25, "Pennsylvania Avenue", DeedKind.PROPERTY, 320, "green", 34, levels(listOf(28, 150, 450, 1000, 1200, 1400), 200)),
        Deed("short-line", 26, "Short Line", DeedKind.RAILROAD, 200, "railroad", 35, railroadRents = listOf(25, 50, 100, 200)),
        Deed("park-place", 27, "Park Place", DeedKind.PROPERTY, 350, "darkblue", 37, levels(listOf(35, 175, 500, 1100, 1300, 1500), 200)),
        Deed("boardwalk", 28, "Boardwalk", DeedKind.PROPERTY, 400, "darkblue", 39, levels(listOf(50, 200, 600, 1400, 1700, 2000), 200)),
    )

    val spaces = listOf(
        BoardSpace(0, "GO", SpaceKind.START, note = "Receba 200"),
        BoardSpace(1, "Mediterranean Avenue", SpaceKind.PROPERTY, deedId = "mediterranean-avenue"),
        BoardSpace(2, "Community Chest", SpaceKind.LUCK),
        BoardSpace(3, "Baltic Avenue", SpaceKind.PROPERTY, deedId = "baltic-avenue"),
        BoardSpace(4, "Income Tax", SpaceKind.TAX, note = "Pague 200"),
        BoardSpace(5, "Reading Railroad", SpaceKind.PROPERTY, deedId = "reading-railroad"),
        BoardSpace(6, "Oriental Avenue", SpaceKind.PROPERTY, deedId = "oriental-avenue"),
        BoardSpace(7, "Chance", SpaceKind.LUCK),
        BoardSpace(8, "Vermont Avenue", SpaceKind.PROPERTY, deedId = "vermont-avenue"),
        BoardSpace(9, "Connecticut Avenue", SpaceKind.PROPERTY, deedId = "connecticut-avenue"),
        BoardSpace(10, "Jail / Just Visiting", SpaceKind.JAIL),
        BoardSpace(11, "St. Charles Place", SpaceKind.PROPERTY, deedId = "st-charles-place"),
        BoardSpace(12, "Electric Company", SpaceKind.PROPERTY, deedId = "electric-company"),
        BoardSpace(13, "States Avenue", SpaceKind.PROPERTY, deedId = "states-avenue"),
        BoardSpace(14, "Virginia Avenue", SpaceKind.PROPERTY, deedId = "virginia-avenue"),
        BoardSpace(15, "Pennsylvania Railroad", SpaceKind.PROPERTY, deedId = "pennsylvania-railroad"),
        BoardSpace(16, "St. James Place", SpaceKind.PROPERTY, deedId = "st-james-place"),
        BoardSpace(17, "Community Chest", SpaceKind.LUCK),
        BoardSpace(18, "Tennessee Avenue", SpaceKind.PROPERTY, deedId = "tennessee-avenue"),
        BoardSpace(19, "New York Avenue", SpaceKind.PROPERTY, deedId = "new-york-avenue"),
        BoardSpace(20, "Free Parking", SpaceKind.FREE_PARKING),
        BoardSpace(21, "Kentucky Avenue", SpaceKind.PROPERTY, deedId = "kentucky-avenue"),
        BoardSpace(22, "Chance", SpaceKind.LUCK),
        BoardSpace(23, "Indiana Avenue", SpaceKind.PROPERTY, deedId = "indiana-avenue"),
        BoardSpace(24, "Illinois Avenue", SpaceKind.PROPERTY, deedId = "illinois-avenue"),
        BoardSpace(25, "B&O Railroad", SpaceKind.PROPERTY, deedId = "b-o-railroad"),
        BoardSpace(26, "Atlantic Avenue", SpaceKind.PROPERTY, deedId = "atlantic-avenue"),
        BoardSpace(27, "Ventnor Avenue", SpaceKind.PROPERTY, deedId = "ventnor-avenue"),
        BoardSpace(28, "Water Works", SpaceKind.PROPERTY, deedId = "water-works"),
        BoardSpace(29, "Marvin Gardens", SpaceKind.PROPERTY, deedId = "marvin-gardens"),
        BoardSpace(30, "Go To Jail", SpaceKind.GO_TO_JAIL),
        BoardSpace(31, "Pacific Avenue", SpaceKind.PROPERTY, deedId = "pacific-avenue"),
        BoardSpace(32, "North Carolina Avenue", SpaceKind.PROPERTY, deedId = "north-carolina-avenue"),
        BoardSpace(33, "Community Chest", SpaceKind.LUCK),
        BoardSpace(34, "Pennsylvania Avenue", SpaceKind.PROPERTY, deedId = "pennsylvania-avenue"),
        BoardSpace(35, "Short Line", SpaceKind.PROPERTY, deedId = "short-line"),
        BoardSpace(36, "Chance", SpaceKind.LUCK),
        BoardSpace(37, "Park Place", SpaceKind.PROPERTY, deedId = "park-place"),
        BoardSpace(38, "Luxury Tax", SpaceKind.TAX, note = "Pague 100"),
        BoardSpace(39, "Boardwalk", SpaceKind.PROPERTY, deedId = "boardwalk"),
    )

    val preset = BoardPreset(
        id = "monopoly",
        name = "Monopoly",
        groups = groups,
        deeds = deeds,
        spaces = spaces,
        cards = emptyList(),
        startMoney = 1_500,
        salary = 200,
        bail = 50,
        maxJailRounds = 3,
        doubleRentOnFullGroup = true,
    )
}
