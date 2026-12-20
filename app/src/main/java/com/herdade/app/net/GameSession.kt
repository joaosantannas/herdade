package com.herdade.app.net

import com.herdade.app.game.engine.Action
import com.herdade.app.game.engine.GameEngine
import com.herdade.app.game.engine.GameError
import com.herdade.app.game.model.GameConfig
import com.herdade.app.game.model.GameState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.util.UUID

/** O que as telas enxergam de uma partida, seja no cofre central ou num celular conectado a ele. */
interface GameSession {
    val myId: String
    val isHost: Boolean
    val state: StateFlow<GameState?>
    /** Mensagens de erro das regras, prontas para mostrar. */
    val errors: SharedFlow<String>
    fun dispatch(action: Action)
    /** Só no cofre central: volta o estado anterior à última ação. */
    fun undo(): Boolean = false
    fun close()
}

/**
 * O cofre central: roda no celular do banqueiro, guarda o estado oficial e aplica as regras.
 */
class HostSession(
    private val transport: NearbyTransport,
    private val scope: CoroutineScope,
    override val myId: String,
    myName: String,
    config: GameConfig,
) : GameSession {
    override val isHost = true
    private val tableCode = (100000..999999).random().toString()
    private val _state = MutableStateFlow<GameState?>(GameEngine.newGame(UUID.randomUUID().toString(), tableCode, config))
    override val state: StateFlow<GameState?> = _state
    private val _errors = MutableSharedFlow<String>(extraBufferCapacity = 8)
    override val errors: SharedFlow<String> = _errors

    private val job = SupervisorJob(scope.coroutineContext[Job])
    private val endpointToPlayer = mutableMapOf<String, String>()
    private val history = ArrayDeque<GameState>()

    init {
        apply(myId, Action.Join(myName))
        transport.host(tableCode, myName)
        CoroutineScope(scope.coroutineContext + job).launch { transport.events.collect { onEvent(it) } }
    }

    private fun onEvent(e: TransportEvent) {
        when (e) {
            is TransportEvent.Connected -> Unit
            is TransportEvent.Disconnected -> {
                val pid = endpointToPlayer.remove(e.endpointId) ?: return
                _state.value = _state.value?.let { s -> s.copy(players = s.players.map { if (it.id == pid) it.copy(connected = false) else it }) }
                broadcast()
            }
            is TransportEvent.Message -> {
                val msg = runCatching { WireCodec.decode(e.bytes) }.getOrNull() ?: return
                when (msg) {
                    is Wire.Hello -> {
                        endpointToPlayer[e.endpointId] = msg.playerId
                        val err = apply(msg.playerId, Action.Join(msg.name))
                        if (err != null) transport.send(e.endpointId, WireCodec.encode(Wire.Err("hello", err)))
                        else transport.send(e.endpointId, WireCodec.encode(Wire.StateMsg(_state.value!!)))
                    }
                    is Wire.Act -> {
                        // Um celular só age em nome do jogador que se apresentou por ele.
                        if (endpointToPlayer[e.endpointId] != msg.playerId) return
                        apply(msg.playerId, msg.action)?.let {
                            transport.send(e.endpointId, WireCodec.encode(Wire.Err(msg.requestId, it)))
                        }
                    }
                    else -> Unit
                }
            }
        }
    }

    /** @return mensagem de erro, ou null se a ação valeu. */
    @Synchronized
    private fun apply(playerId: String, action: Action): String? {
        val current = _state.value ?: return "Partida encerrada"
        return try {
            val next = GameEngine.reduce(current, playerId, action, System.currentTimeMillis())
            history.addLast(current)
            while (history.size > 20) history.removeFirst()
            _state.value = next
            broadcast()
            null
        } catch (e: GameError) {
            e.message ?: "Ação inválida"
        }
    }

    private fun broadcast() {
        val s = _state.value ?: return
        transport.broadcast(WireCodec.encode(Wire.StateMsg(s)))
    }

    override fun dispatch(action: Action) {
        apply(myId, action)?.let { _errors.tryEmit(it) }
    }

    @Synchronized
    override fun undo(): Boolean {
        val prev = history.removeLastOrNull() ?: return false
        val cur = _state.value ?: return false
        // Mantém quem está conectado; volta só o jogo.
        _state.value = prev.copy(players = prev.players.map { p -> p.copy(connected = cur.playerOrNull(p.id)?.connected ?: p.connected) }, version = cur.version + 1)
        broadcast()
        return true
    }

    override fun close() {
        job.cancel()
        transport.shutdown()
        _state.value = null
    }
}

/** Um celular de jogador conectado ao cofre central. */
class ClientSession(
    private val transport: NearbyTransport,
    private val scope: CoroutineScope,
    override val myId: String,
    private val myName: String,
    private val table: FoundTable,
) : GameSession {
    override val isHost = false
    private val _state = MutableStateFlow<GameState?>(null)
    override val state: StateFlow<GameState?> = _state
    private val _errors = MutableSharedFlow<String>(extraBufferCapacity = 8)
    override val errors: SharedFlow<String> = _errors
    private var hostEndpoint: String? = null
    private val job = SupervisorJob(scope.coroutineContext[Job])

    init {
        CoroutineScope(scope.coroutineContext + job).launch { transport.events.collect { onEvent(it) } }
        transport.connect(table.endpointId, myName)
    }

    private fun onEvent(e: TransportEvent) {
        when (e) {
            is TransportEvent.Connected -> {
                hostEndpoint = e.endpointId
                transport.stopDiscovery()
                transport.send(e.endpointId, WireCodec.encode(Wire.Hello(myId, myName)))
            }
            is TransportEvent.Disconnected -> {
                if (e.endpointId == hostEndpoint) {
                    hostEndpoint = null
                    _errors.tryEmit("Conexão com a mesa perdida. Tentando de novo…")
                    transport.connect(table.endpointId, myName)
                }
            }
            is TransportEvent.Message -> {
                when (val msg = runCatching { WireCodec.decode(e.bytes) }.getOrNull()) {
                    is Wire.StateMsg -> {
                        val cur = _state.value
                        if (cur == null || msg.state.version >= cur.version || msg.state.id != cur.id) _state.value = msg.state
                    }
                    is Wire.Err -> _errors.tryEmit(msg.message)
                    else -> Unit
                }
            }
        }
    }

    override fun dispatch(action: Action) {
        val ep = hostEndpoint ?: run { _errors.tryEmit("Sem conexão com a mesa"); return }
        transport.send(ep, WireCodec.encode(Wire.Act(UUID.randomUUID().toString(), myId, action)))
    }

    override fun close() {
        job.cancel()
        transport.shutdown()
        _state.value = null
    }
}
