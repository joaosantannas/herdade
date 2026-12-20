package com.herdade.app.nfc

import android.nfc.cardemulation.HostApduService
import android.os.Bundle

/** O cartão Herdade emulado no celular de quem paga. */
class HerdadeCardService : HostApduService() {

    override fun processCommandApdu(commandApdu: ByteArray, extras: Bundle?): ByteArray {
        val player = CardIdentity.playerId
        val table = CardIdentity.tableCode
        return when {
            Apdu.isSelect(commandApdu) ->
                if (player == null || table == null) Apdu.NOT_FOUND
                else "$table|$player".toByteArray(Charsets.UTF_8) + Apdu.OK
            Apdu.isCharge(commandApdu) -> {
                val parts = Apdu.chargeData(commandApdu).split('|')
                if (parts.size == 2 && player != null) {
                    CardIdentity.emit(Tap(chargeId = parts[0], receiverId = parts[1]))
                    Apdu.OK
                } else Apdu.NOT_FOUND
            }
            else -> Apdu.UNKNOWN
        }
    }

    override fun onDeactivated(reason: Int) = Unit
}
