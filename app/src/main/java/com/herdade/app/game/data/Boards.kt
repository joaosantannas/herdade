package com.herdade.app.game.data

import com.herdade.app.game.model.BoardPreset

object Boards {
    val all: List<BoardPreset> = listOf(BancoImobiliarioJunior.preset, Monopoly.preset)
    fun byId(id: String): BoardPreset = all.firstOrNull { it.id == id } ?: BancoImobiliarioJunior.preset
}
