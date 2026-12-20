package com.herdade.app.nfc

import android.app.Activity
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.os.Handler
import android.os.Looper
import android.util.Log

/** A maquininha: lê o cartão Herdade de quem paga e envia a cobrança. */
class NfcCharger(private val activity: Activity) {
    private val adapter: NfcAdapter? = NfcAdapter.getDefaultAdapter(activity)
    private val main = Handler(Looper.getMainLooper())

    val available: Boolean get() = adapter?.isEnabled == true

    /**
     * Liga o modo leitor para uma cobrança. [onPayer] recebe o id de quem encostou o celular
     * e a mesa dele, já na thread principal.
     */
    fun start(chargeId: String, receiverId: String, onPayer: (payerId: String, tableCode: String) -> Unit, onError: (String) -> Unit) {
        val nfc = adapter ?: return onError("Este celular não tem NFC")
        val flags = NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
        nfc.enableReaderMode(activity, { tag -> handle(tag, chargeId, receiverId, onPayer, onError) }, flags, null)
    }

    fun stop() {
        adapter?.disableReaderMode(activity)
    }

    private fun handle(tag: Tag, chargeId: String, receiverId: String, onPayer: (String, String) -> Unit, onError: (String) -> Unit) {
        val iso = IsoDep.get(tag)
        if (iso == null) {
            main.post { onError("Este aparelho não é um cartão Herdade") }
            return
        }
        try {
            iso.connect()
            iso.timeout = 3000
            val sel = iso.transceive(Apdu.select())
            if (!Apdu.isOk(sel)) {
                main.post { onError("O outro celular não está numa partida do Herdade") }
                return
            }
            val parts = Apdu.body(sel).split('|')
            if (parts.size != 2) {
                main.post { onError("Resposta inválida do cartão") }
                return
            }
            val (table, payer) = parts
            val ack = iso.transceive(Apdu.charge(chargeId, receiverId))
            if (!Apdu.isOk(ack)) {
                main.post { onError("O outro celular recusou a cobrança") }
                return
            }
            main.post { onPayer(payer, table) }
        } catch (e: Exception) {
            Log.w("HerdadeNfc", "Falha na aproximação", e)
            main.post { onError("Afaste e encoste de novo os celulares") }
        } finally {
            runCatching { iso.close() }
        }
    }
}
