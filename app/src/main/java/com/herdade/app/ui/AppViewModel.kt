package com.herdade.app.ui

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.herdade.app.game.engine.Action
import com.herdade.app.game.model.ChargeStatus
import com.herdade.app.game.model.GameConfig
import com.herdade.app.game.model.GameState
import com.herdade.app.game.model.Phase
import com.herdade.app.net.ClientSession
import com.herdade.app.net.FoundTable
import com.herdade.app.net.GameSession
import com.herdade.app.net.HostSession
import com.herdade.app.net.NearbyTransport
import com.herdade.app.nfc.CardIdentity
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.emptyFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

/** As telas do app. A pilha de navegação é uma lista simples. */
sealed interface Screen {
    data object Home : Screen
    data object Configure : Screen
    data object Join : Screen
    data object Lobby : Screen
    data object Panel : Screen
    data object Charge : Screen
    data class PayConfirm(val chargeId: String, val viaNfc: Boolean = false) : Screen
    data class Receipt(val txnId: String) : Screen
    data object Bank : Screen
    data object Approvals : Screen
    data class Build(val deedId: String? = null) : Screen
    data class NewDeal(val toId: String? = null, val counterOf: String? = null) : Screen
    data object Deals : Screen
    data object Statement : Screen
    data object Estate : Screen
    data object Recovery : Screen
    data object Catalog : Screen
}

@OptIn(ExperimentalCoroutinesApi::class)
class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = app.getSharedPreferences("herdade", Context.MODE_PRIVATE)
    val myId: String = prefs.getString("player_id", null) ?: UUID.randomUUID().toString().also {
        prefs.edit().putString("player_id", it).apply()
    }
    var myName: String
        get() = prefs.getString("player_name", "") ?: ""
        set(v) = prefs.edit().putString("player_name", v.trim()).apply()

    private val transport = NearbyTransport(app)
    val foundTables: StateFlow<List<FoundTable>> = transport.found

    private val _session = MutableStateFlow<GameSession?>(null)
    val session: StateFlow<GameSession?> = _session

    val state: StateFlow<GameState?> = _session
        .flatMapLatest { it?.state ?: flowOf(null) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, null)

    private val _messages = MutableSharedFlow<String>(extraBufferCapacity = 8)
    val messages: SharedFlow<String> = _messages

    private val _stack = MutableStateFlow<List<Screen>>(listOf(Screen.Home))
    val stack: StateFlow<List<Screen>> = _stack

    /** Cobrança aberta na maquininha: enquanto não for nula, o NFC fica em modo leitor. */
    private val _readerChargeId = MutableStateFlow<String?>(null)
    val readerChargeId: StateFlow<String?> = _readerChargeId

    init {
        // Uma cobrança chegou por aproximação: abre a confirmação de pagamento.
        viewModelScope.launch {
            CardIdentity.taps.collect { tap -> navigate(Screen.PayConfirm(tap.chargeId, viaNfc = true)) }
        }
        // Mantém o cartão Herdade com a identidade da partida em andamento.
        viewModelScope.launch {
            state.collect { s ->
                CardIdentity.playerId = if (s?.phase == Phase.PLAYING) myId else null
                CardIdentity.tableCode = s?.tableCode
                val readerId = _readerChargeId.value
                if (readerId != null && s?.charges?.firstOrNull { it.id == readerId }?.status != ChargeStatus.OPEN) {
                    _readerChargeId.value = null
                }
            }
        }
        viewModelScope.launch {
            _session.flatMapLatest { it?.errors ?: emptyFlow() }.collect { _messages.emit(it) }
        }
    }

    fun toast(msg: String) { _messages.tryEmit(msg) }

    // ---------- navegação ----------

    fun navigate(s: Screen) { _stack.value = _stack.value + s }
    fun replaceAll(s: Screen) { _stack.value = listOf(s) }
    fun back(): Boolean {
        val st = _stack.value
        if (st.size <= 1) return false
        if (st.last() == Screen.Charge) _readerChargeId.value = null
        _stack.value = st.dropLast(1)
        return true
    }

    // ---------- mesa ----------

    fun host(config: GameConfig) {
        _session.value?.close()
        _session.value = HostSession(transport, viewModelScope, myId, myName, config)
        replaceAll(Screen.Lobby)
    }

    fun startDiscovery() = transport.discover()
    fun stopDiscovery() = transport.stopDiscovery()

    fun join(table: FoundTable) {
        _session.value?.close()
        _session.value = ClientSession(transport, viewModelScope, myId, myName, table)
        replaceAll(Screen.Lobby)
    }

    fun leave() {
        _session.value?.close()
        _session.value = null
        _readerChargeId.value = null
        replaceAll(Screen.Home)
    }

    fun dispatch(action: Action) {
        val s = _session.value ?: return toast("Sem partida")
        s.dispatch(action)
    }

    fun undo() {
        if (_session.value?.undo() == true) toast("Última operação desfeita") else toast("Nada para desfazer")
    }

    // ---------- NFC ----------

    fun armReader(chargeId: String?) { _readerChargeId.value = chargeId }

    /** O celular de quem paga foi encostado na maquininha. */
    fun onNfcPayer(chargeId: String, payerId: String, tableCode: String) {
        val s = state.value ?: return
        if (tableCode != s.tableCode) return toast("Esse celular está em outra mesa")
        dispatch(Action.AssignChargePayer(chargeId, payerId))
        toast("${s.nameOf(payerId)} está confirmando o pagamento")
    }

    override fun onCleared() {
        _session.value?.close()
        super.onCleared()
    }
}
