package com.herdade.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.herdade.app.game.model.GameState
import com.herdade.app.game.model.Phase
import com.herdade.app.ui.components.Glyphs
import com.herdade.app.ui.screens.*
import com.herdade.app.ui.theme.H

val LocalActivity = staticCompositionLocalOf<FragmentActivity> { error("sem activity") }

/** Tudo o que uma tela de partida precisa. */
class GameScope(val vm: AppViewModel, val s: GameState, val nfcAvailable: Boolean) {
    val me get() = s.player(vm.myId)
    val myId get() = vm.myId
}

@Composable
fun HerdadeApp(vm: AppViewModel, activity: FragmentActivity, nfcAvailable: Boolean) {
    val stack by vm.stack.collectAsStateWithLifecycle()
    val state by vm.state.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    val screen = stack.last()

    LaunchedEffect(Unit) { vm.messages.collect { snackbar.showSnackbar(it) } }
    // A partida começou: todos saem do lobby para o painel.
    LaunchedEffect(state?.phase, screen) {
        if (state?.phase != Phase.LOBBY && screen == Screen.Lobby && state != null) vm.replaceAll(Screen.Panel)
    }
    BackHandler(enabled = stack.size > 1) { vm.back() }

    CompositionLocalProvider(LocalActivity provides activity) {
        Scaffold(
            containerColor = H.Surface,
            snackbarHost = { SnackbarHost(snackbar) { Snackbar(it, containerColor = H.Raised, contentColor = H.Ink) } },
            bottomBar = {
                val s = state
                if (s != null && s.phase == Phase.PLAYING && screen in tabScreens) BottomTabs(screen) { vm.replaceAll(it) }
            },
        ) { pad ->
            Box(
                Modifier.fillMaxSize().padding(pad).padding(horizontal = 24.dp),
            ) {
                val s = state
                when {
                    screen == Screen.Home -> HomeScreen(vm)
                    screen == Screen.Configure -> ConfigureScreen(vm)
                    screen == Screen.Join -> JoinScreen(vm)
                    s == null -> ConnectingScreen(vm)
                    else -> {
                        val g = GameScope(vm, s, nfcAvailable)
                        if (s.phase == Phase.ENDED) EndScreen(g)
                        else if (s.playerOrNull(vm.myId) == null) ConnectingScreen(vm)
                        else GameRoute(g, screen)
                    }
                }
            }
        }
    }
}

@Composable
private fun GameRoute(g: GameScope, screen: Screen) {
    when (screen) {
        Screen.Lobby -> LobbyScreen(g)
        Screen.Panel -> PanelScreen(g)
        Screen.Charge -> ChargeScreen(g)
        is Screen.PayConfirm -> PayConfirmScreen(g, screen.chargeId, screen.viaNfc)
        is Screen.Receipt -> ReceiptScreen(g, screen.txnId)
        Screen.Bank -> BankScreen(g)
        Screen.Approvals -> ApprovalsScreen(g)
        is Screen.Build -> BuildScreen(g, screen.deedId)
        is Screen.NewDeal -> NewDealScreen(g, screen.toId, screen.counterOf)
        Screen.Deals -> DealsScreen(g)
        Screen.Statement -> StatementScreen(g)
        Screen.Estate -> EstateScreen(g)
        Screen.Recovery -> RecoveryScreen(g)
        Screen.Catalog -> CatalogScreen(g)
        else -> PanelScreen(g)
    }
}

private val tabScreens = setOf(Screen.Panel, Screen.Statement, Screen.Estate, Screen.Catalog)

@Composable
private fun BottomTabs(current: Screen, onSelect: (Screen) -> Unit) {
    Column(Modifier.fillMaxWidth().background(H.Sunken).navigationBarsPadding()) {
        HorizontalDivider(color = H.Line)
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp)) {
            Tab("Início", Glyphs.Home, current == Screen.Panel) { onSelect(Screen.Panel) }
            Tab("Extrato", Glyphs.Statement, current == Screen.Statement) { onSelect(Screen.Statement) }
            Tab("Patrimônio", Glyphs.Estate, current == Screen.Estate) { onSelect(Screen.Estate) }
            Tab("Tabuleiro", Glyphs.Build, current == Screen.Catalog) { onSelect(Screen.Catalog) }
        }
    }
}

@Composable
private fun androidx.compose.foundation.layout.RowScope.Tab(label: String, icon: ImageVector, selected: Boolean, onClick: () -> Unit) {
    val color = if (selected) H.Gold else H.Muted
    Column(
        Modifier.weight(1f).clickable(role = Role.Tab, onClick = onClick).padding(vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
        Text(label, style = H.Caption.copy(color = color, fontSize = 11.sp, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium))
    }
}
