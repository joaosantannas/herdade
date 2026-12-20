package com.herdade.app

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.herdade.app.nfc.NfcCharger
import com.herdade.app.ui.AppViewModel
import com.herdade.app.ui.HerdadeApp
import com.herdade.app.ui.theme.HerdadeTheme
import kotlinx.coroutines.launch

class MainActivity : FragmentActivity() {
    private val vm: AppViewModel by viewModels()
    private lateinit var charger: NfcCharger

    private val permissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { granted ->
        if (granted.values.any { !it }) vm.toast("Sem as permissões de dispositivos próximos, não dá para abrir ou entrar numa mesa")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        charger = NfcCharger(this)
        permissions.launch(nearbyPermissions())

        setContent {
            HerdadeTheme {
                HerdadeApp(vm = vm, activity = this, nfcAvailable = charger.available)
            }
        }

        // Liga o modo leitor (maquininha) só enquanto há uma cobrança aberta na tela.
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.RESUMED) {
                vm.readerChargeId.collect { chargeId ->
                    if (chargeId == null) charger.stop()
                    else charger.start(
                        chargeId = chargeId,
                        receiverId = vm.myId,
                        onPayer = { payer, table -> vm.onNfcPayer(chargeId, payer, table) },
                        onError = { vm.toast(it) },
                    )
                }
            }
        }
    }

    override fun onPause() {
        charger.stop()
        super.onPause()
    }

    private fun nearbyPermissions(): Array<String> = buildList {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            add(Manifest.permission.BLUETOOTH_ADVERTISE)
            add(Manifest.permission.BLUETOOTH_CONNECT)
            add(Manifest.permission.BLUETOOTH_SCAN)
        } else {
            add(Manifest.permission.ACCESS_FINE_LOCATION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.NEARBY_WIFI_DEVICES)
    }.toTypedArray()
}
