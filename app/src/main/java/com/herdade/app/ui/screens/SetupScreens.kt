package com.herdade.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.herdade.app.game.data.Boards
import com.herdade.app.game.engine.Action
import com.herdade.app.game.model.GameConfig
import com.herdade.app.game.model.StockPreset
import com.herdade.app.ui.AppViewModel
import com.herdade.app.ui.GameScope
import com.herdade.app.ui.Screen
import com.herdade.app.ui.components.*
import com.herdade.app.ui.theme.H
import com.herdade.app.ui.theme.money

@Composable
fun Monogram(size: Int = 36) {
    Box(
        Modifier.size(size.dp).border(1.dp, H.HairlineGold, RadiusSm),
        contentAlignment = Alignment.Center,
    ) { Text("H", style = H.Heading.copy(color = H.Gold, fontSize = (size * 0.6).sp, lineHeight = (size * 0.7).sp)) }
}

@Composable
fun HomeScreen(vm: AppViewModel) {
    var name by remember { mutableStateOf(vm.myName) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        VSpace(56.dp)
        Monogram(48)
        VSpace(20.dp)
        Text("Herdade", style = H.DisplayXl)
        Text("Private banking para quem joga grande.", style = H.Caption)
        VSpace(40.dp)
        TextInput("Seu nome na mesa", name, { name = it.take(16) })
        VSpace(24.dp)
        PrimaryButton("Abrir uma mesa", onClick = {
            if (name.isBlank()) vm.toast("Digite seu nome") else { vm.myName = name; vm.navigate(Screen.Configure) }
        })
        VSpace(12.dp)
        SecondaryButton("Entrar numa mesa", onClick = {
            if (name.isBlank()) vm.toast("Digite seu nome") else { vm.myName = name; vm.navigate(Screen.Join) }
        }, modifier = Modifier.fillMaxWidth())
        VSpace(24.dp)
        Text(
            "Quem abre a mesa é o banqueiro: o celular dele guarda os saldos e aprova as operações com o banco.",
            style = H.Caption,
        )
    }
}

@Composable
fun ConfigureScreen(vm: AppViewModel) {
    var cfg by remember { mutableStateOf(GameConfig()) }
    fun pickBoard(id: String) {
        val b = Boards.byId(id)
        cfg = cfg.copy(boardId = id, startMoney = b.startMoney, salary = b.salary, bail = b.bail, maxJailRounds = b.maxJailRounds)
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Nova partida", onBack = { vm.back() })
        VSpace(20.dp)
        Text("Regras da mesa", style = H.Heading)
        VSpace(20.dp)
        Overline("Tabuleiro")
        VSpace(8.dp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Boards.all.forEach { b -> ChoiceChip(b.name, cfg.boardId == b.id, { pickBoard(b.id) }, Modifier.weight(1f)) }
        }
        VSpace(20.dp)
        Overline("Estoque de construções")
        VSpace(8.dp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceChip("Banco Imob.", cfg.stockPreset == StockPreset.UNLIMITED, { cfg = GameConfig.forStock(cfg, StockPreset.UNLIMITED) }, Modifier.weight(1f), "sem limite")
            ChoiceChip("Monopoly", cfg.stockPreset == StockPreset.MONOPOLY, { cfg = GameConfig.forStock(cfg, StockPreset.MONOPOLY) }, Modifier.weight(1f), "32 · 12")
            ChoiceChip("Personalizada", cfg.stockPreset == StockPreset.CUSTOM, {
                cfg = GameConfig.forStock(cfg, StockPreset.CUSTOM).copy(houseStock = cfg.houseStock ?: 32, hotelStock = cfg.hotelStock ?: 12)
            }, Modifier.weight(1f), "você define")
        }
        if (cfg.stockPreset == StockPreset.CUSTOM) {
            VSpace(8.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MoneyField("Casas", (cfg.houseStock ?: 0).toLong(), { cfg = cfg.copy(houseStock = it.toInt()) }, Modifier.weight(1f))
                MoneyField("Hotéis", (cfg.hotelStock ?: 0).toLong(), { cfg = cfg.copy(hotelStock = it.toInt()) }, Modifier.weight(1f))
            }
        }
        VSpace(20.dp)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            MoneyField("Saldo inicial", cfg.startMoney, { cfg = cfg.copy(startMoney = it) })
            MoneyField("Pró-labore no Início", cfg.salary, { cfg = cfg.copy(salary = it) })
            MoneyField("Fiança da Detenção", cfg.bail, { cfg = cfg.copy(bail = it) })
        }
        VSpace(12.dp)
        Panel {
            ToggleRow("Hipoteca", "Recebe ${cfg.mortgageReceivePct}% · quita com ${cfg.mortgagePayoffPct}%", cfg.mortgageEnabled, { cfg = cfg.copy(mortgageEnabled = it) })
            ToggleRow("Leilão", "Propriedade recusada vai a lance", cfg.auctionEnabled, { cfg = cfg.copy(auctionEnabled = it) })
            ToggleRow("Construir só com o grupo completo", null, cfg.requireFullGroupToBuild, { cfg = cfg.copy(requireFullGroupToBuild = it) }, divider = false)
        }
        VSpace(24.dp)
        PrimaryButton("Abrir a mesa", onClick = { vm.host(cfg) })
        VSpace(24.dp)
    }
}

@Composable
fun JoinScreen(vm: AppViewModel) {
    val tables by vm.foundTables.collectAsStateWithLifecycle()
    DisposableEffect(Unit) {
        vm.startDiscovery()
        onDispose { }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Entrar numa mesa", onBack = { vm.stopDiscovery(); vm.back() })
        VSpace(20.dp)
        Text("Mesas por perto", style = H.Heading)
        Text("Peça ao banqueiro para abrir a mesa e confira o número na tela dele.", style = H.Caption)
        VSpace(20.dp)
        if (tables.isEmpty()) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircularProgressIndicator(color = H.Gold, strokeWidth = 1.5.dp, modifier = Modifier.size(20.dp))
                Text("Procurando…", style = H.Caption)
            }
        } else Panel {
            tables.forEachIndexed { i, t ->
                PanelRow(divider = i < tables.lastIndex, onClick = { vm.join(t) }) {
                    TwoLine("Mesa ${t.tableCode.chunked(3).joinToString(" ")}", "Banqueiro: ${t.hostName}", Modifier.weight(1f))
                    androidx.compose.material3.Icon(Glyphs.Chevron, null, tint = H.Muted)
                }
            }
        }
    }
}

@Composable
fun ConnectingScreen(vm: AppViewModel) {
    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        CircularProgressIndicator(color = H.Gold, strokeWidth = 1.5.dp)
        VSpace(16.dp)
        Text("Conectando à mesa…", style = H.Body)
        VSpace(24.dp)
        LinkButton("Cancelar", onClick = { vm.leave() })
    }
}

@Composable
fun LobbyScreen(g: GameScope) {
    val s = g.s
    val board = Boards.byId(s.config.boardId)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Nova partida", onBack = { g.vm.leave() })
        VSpace(24.dp)
        Text(if (g.vm.session.value?.isHost == true) "A mesa está aberta" else "Você está na mesa", style = H.Heading)
        Text("Os outros jogadores entram em \"Entrar numa mesa\", no próprio celular.", style = H.Caption)
        VSpace(20.dp)
        Column(
            Modifier.fillMaxWidth().background(H.Raised, RadiusLg).border(1.dp, H.HairlineGold, RadiusLg).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Overline("Número da mesa")
            VSpace(4.dp)
            Text(s.tableCode.chunked(3).joinToString(" "), style = H.Heading.copy(color = H.Gold, letterSpacing = 4.sp), textAlign = TextAlign.Center)
            VSpace(8.dp)
            Text("${board.name} · saldo inicial ${money(s.config.startMoney)}", style = H.Caption, textAlign = TextAlign.Center)
        }
        VSpace(24.dp)
        Overline("À mesa · ${s.players.size} de ${s.config.maxPlayers}")
        VSpace(8.dp)
        Panel {
            s.players.forEachIndexed { i, p ->
                PanelRow(divider = i < s.players.lastIndex) {
                    ColorDot(H.PlayerColors[p.colorIndex % H.PlayerColors.size])
                    Text(p.name + if (p.id == g.myId) " (você)" else "", style = H.Body, modifier = Modifier.weight(1f))
                    if (p.isBanker) Seal("Banqueiro") else Text("✓ conectado", style = H.Caption.copy(color = H.Positive))
                }
            }
        }
        VSpace(24.dp)
        if (g.me.isBanker) {
            PrimaryButton("Começar partida", onClick = { g.vm.dispatch(Action.Start) }, enabled = s.players.size >= 2)
        } else {
            Text("Aguardando o banqueiro começar a partida…", style = H.Caption, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
        }
        VSpace(24.dp)
    }
}
