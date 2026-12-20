package com.herdade.app.net

import android.content.Context
import android.util.Log
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.AdvertisingOptions
import com.google.android.gms.nearby.connection.ConnectionInfo
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback
import com.google.android.gms.nearby.connection.ConnectionResolution
import com.google.android.gms.nearby.connection.ConnectionsClient
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo
import com.google.android.gms.nearby.connection.DiscoveryOptions
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback
import com.google.android.gms.nearby.connection.Payload
import com.google.android.gms.nearby.connection.PayloadCallback
import com.google.android.gms.nearby.connection.PayloadTransferUpdate
import com.google.android.gms.nearby.connection.Strategy
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.io.ByteArrayInputStream

/** Uma mesa encontrada por perto. */
data class FoundTable(val endpointId: String, val tableCode: String, val hostName: String)

sealed interface TransportEvent {
    data class Connected(val endpointId: String) : TransportEvent
    data class Disconnected(val endpointId: String) : TransportEvent
    data class Message(val endpointId: String, val bytes: ByteArray) : TransportEvent
}

/**
 * Rede local entre os celulares com Google Nearby Connections (Bluetooth e Wi-Fi direto, sem internet).
 * Topologia em estrela: o celular do banqueiro anuncia a mesa e os outros se conectam a ele.
 */
class NearbyTransport(context: Context) {
    private val client: ConnectionsClient = Nearby.getConnectionsClient(context.applicationContext)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _events = MutableSharedFlow<TransportEvent>(extraBufferCapacity = 64)
    val events: SharedFlow<TransportEvent> = _events

    private val _found = MutableStateFlow<List<FoundTable>>(emptyList())
    val found: StateFlow<List<FoundTable>> = _found

    private val connected = mutableSetOf<String>()

    private val payloadCallback = object : PayloadCallback() {
        override fun onPayloadReceived(endpointId: String, payload: Payload) {
            when (payload.type) {
                Payload.Type.BYTES -> payload.asBytes()?.let { _events.tryEmit(TransportEvent.Message(endpointId, it)) }
                Payload.Type.STREAM -> scope.launch {
                    val bytes = payload.asStream()?.asInputStream()?.use { it.readBytes() } ?: return@launch
                    _events.emit(TransportEvent.Message(endpointId, bytes))
                }
                else -> Unit
            }
        }
        override fun onPayloadTransferUpdate(endpointId: String, update: PayloadTransferUpdate) = Unit
    }

    private val lifecycle = object : ConnectionLifecycleCallback() {
        override fun onConnectionInitiated(endpointId: String, info: ConnectionInfo) {
            // A mesa é aberta a quem está fisicamente perto; o banqueiro vê quem entrou no lobby.
            client.acceptConnection(endpointId, payloadCallback)
        }
        override fun onConnectionResult(endpointId: String, resolution: ConnectionResolution) {
            if (resolution.status.statusCode == ConnectionsStatusCodes.STATUS_OK) {
                synchronized(connected) { connected += endpointId }
                _events.tryEmit(TransportEvent.Connected(endpointId))
            } else {
                Log.w(TAG, "Conexão recusada: ${resolution.status}")
            }
        }
        override fun onDisconnected(endpointId: String) {
            synchronized(connected) { connected -= endpointId }
            _events.tryEmit(TransportEvent.Disconnected(endpointId))
        }
    }

    private val discovery = object : EndpointDiscoveryCallback() {
        override fun onEndpointFound(endpointId: String, info: DiscoveredEndpointInfo) {
            val parts = info.endpointName.split('|')
            if (parts.size >= 3 && parts[0] == PREFIX) {
                _found.value = _found.value.filter { it.endpointId != endpointId } + FoundTable(endpointId, parts[1], parts[2])
            }
        }
        override fun onEndpointLost(endpointId: String) {
            _found.value = _found.value.filter { it.endpointId != endpointId }
        }
    }

    fun host(tableCode: String, hostName: String) {
        val name = "$PREFIX|$tableCode|$hostName"
        client.startAdvertising(name, SERVICE_ID, lifecycle, AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
            .addOnFailureListener { Log.e(TAG, "Falha ao abrir a mesa", it) }
    }

    fun stopHosting() = client.stopAdvertising()

    fun discover() {
        _found.value = emptyList()
        client.startDiscovery(SERVICE_ID, discovery, DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
            .addOnFailureListener { Log.e(TAG, "Falha ao procurar mesas", it) }
    }

    fun stopDiscovery() = client.stopDiscovery()

    fun connect(endpointId: String, myName: String) {
        client.requestConnection(myName, endpointId, lifecycle)
            .addOnFailureListener { Log.e(TAG, "Falha ao entrar na mesa", it) }
    }

    fun send(endpointId: String, bytes: ByteArray) = sendTo(listOf(endpointId), bytes)

    fun broadcast(bytes: ByteArray) = sendTo(synchronized(connected) { connected.toList() }, bytes)

    private fun sendTo(ids: List<String>, bytes: ByteArray) {
        if (ids.isEmpty()) return
        // Payloads de bytes têm limite de 32 KB; o estado de uma partida longa pode passar disso.
        if (bytes.size < ConnectionsClient.MAX_BYTES_DATA_SIZE) {
            client.sendPayload(ids, Payload.fromBytes(bytes))
        } else {
            ids.forEach { client.sendPayload(it, Payload.fromStream(ByteArrayInputStream(bytes))) }
        }
    }

    fun shutdown() {
        client.stopAllEndpoints()
        client.stopAdvertising()
        client.stopDiscovery()
        synchronized(connected) { connected.clear() }
    }

    companion object {
        private const val TAG = "HerdadeNet"
        private const val SERVICE_ID = "com.herdade.app.mesa"
        private const val PREFIX = "HERDADE"
    }
}
