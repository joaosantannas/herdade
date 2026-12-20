package com.herdade.app.nfc

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow

/**
 * Protocolo de aproximação do Herdade.
 *
 * Quem COBRA põe o celular em modo leitor (a maquininha). Quem PAGA tem o cartão Herdade
 * emulado pelo [HerdadeCardService]. Ao encostar:
 *  1. o leitor seleciona o cartão Herdade (SELECT AID) e recebe "mesa|jogador" de quem paga;
 *  2. o leitor envia "cobrança|recebedor" (comando CHARGE);
 *  3. o celular de quem paga abre a tela de confirmação; o pagamento em si vai pela rede da mesa,
 *     depois da digital. O NFC só identifica as duas pontas; nenhum dinheiro passa por ele.
 */
object Apdu {
    /** F0 + "HERDADE" em ASCII. Igual ao res/xml/apduservice.xml. */
    val AID: ByteArray = hex("F048455244414445")
    val OK: ByteArray = byteArrayOf(0x90.toByte(), 0x00)
    val NOT_FOUND: ByteArray = byteArrayOf(0x6A, 0x82.toByte())
    val UNKNOWN: ByteArray = byteArrayOf(0x6D, 0x00)

    private const val CLA_HERDADE: Byte = 0x80.toByte()
    private const val INS_CHARGE: Byte = 0x10

    fun select(): ByteArray = byteArrayOf(0x00, 0xA4.toByte(), 0x04, 0x00, AID.size.toByte()) + AID + byteArrayOf(0x00)

    fun charge(chargeId: String, receiverId: String): ByteArray {
        val data = "$chargeId|$receiverId".toByteArray(Charsets.UTF_8)
        require(data.size <= 255) { "Cobrança grande demais para um APDU" }
        return byteArrayOf(CLA_HERDADE, INS_CHARGE, 0x00, 0x00, data.size.toByte()) + data
    }

    fun isSelect(cmd: ByteArray): Boolean =
        cmd.size >= 5 + AID.size && cmd[0] == 0x00.toByte() && cmd[1] == 0xA4.toByte() &&
            cmd.copyOfRange(5, 5 + AID.size).contentEquals(AID)

    fun isCharge(cmd: ByteArray): Boolean = cmd.size >= 5 && cmd[0] == CLA_HERDADE && cmd[1] == INS_CHARGE

    fun chargeData(cmd: ByteArray): String {
        val len = cmd[4].toInt() and 0xFF
        return String(cmd, 5, minOf(len, cmd.size - 5), Charsets.UTF_8)
    }

    fun isOk(resp: ByteArray): Boolean =
        resp.size >= 2 && resp[resp.size - 2] == 0x90.toByte() && resp[resp.size - 1] == 0x00.toByte()

    fun body(resp: ByteArray): String = String(resp, 0, resp.size - 2, Charsets.UTF_8)

    private fun hex(s: String): ByteArray = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
}

/** Uma cobrança que chegou por aproximação no celular de quem paga. */
data class Tap(val chargeId: String, val receiverId: String)

/** Identidade que o cartão Herdade apresenta. Preenchida enquanto há uma partida em andamento. */
object CardIdentity {
    @Volatile var playerId: String? = null
    @Volatile var tableCode: String? = null

    private val _taps = MutableSharedFlow<Tap>(extraBufferCapacity = 4)
    val taps: SharedFlow<Tap> = _taps
    fun emit(tap: Tap) = _taps.tryEmit(tap)
}
