package com.herdade.app.net

import com.herdade.app.game.engine.Action
import com.herdade.app.game.model.GameState
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

/** Mensagens trocadas entre os celulares e o cofre central. */
@Serializable
sealed interface Wire {
    /** Primeira mensagem de quem entra na mesa (e de quem reconecta). */
    @Serializable @SerialName("hello")
    data class Hello(val playerId: String, val name: String) : Wire

    /** Um jogador pede uma ação; o cofre aplica as regras. */
    @Serializable @SerialName("act")
    data class Act(val requestId: String, val playerId: String, val action: Action) : Wire

    /** O estado completo da partida, enviado a todos depois de cada mudança. */
    @Serializable @SerialName("state")
    data class StateMsg(val state: GameState) : Wire

    /** A ação foi recusada pelas regras. */
    @Serializable @SerialName("err")
    data class Err(val requestId: String, val message: String) : Wire
}

object WireCodec {
    val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = false
    }

    fun encode(w: Wire): ByteArray {
        val text = json.encodeToString(Wire.serializer(), w).toByteArray(Charsets.UTF_8)
        val out = ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(text) }
        return out.toByteArray()
    }

    fun decode(bytes: ByteArray): Wire {
        val text = GZIPInputStream(ByteArrayInputStream(bytes)).use { it.readBytes() }.toString(Charsets.UTF_8)
        return json.decodeFromString(Wire.serializer(), text)
    }
}
