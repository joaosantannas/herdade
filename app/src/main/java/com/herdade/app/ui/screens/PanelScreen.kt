package com.herdade.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.herdade.app.game.engine.Action
import com.herdade.app.game.engine.Rules
import com.herdade.app.game.model.*
import com.herdade.app.ui.GameScope
import com.herdade.app.ui.Screen
import com.herdade.app.ui.components.*
import com.herdade.app.ui.theme.H
import com.herdade.app.ui.theme.money

@Composable
fun PanelScreen(g: GameScope) {
    val s = g.s
    val me = g.me
    val vm = g.vm
    val board = Rules.board(s)
    val incomingCharges = s.charges.filter { it.status == ChargeStatus.OPEN && it.payerId == g.myId }
    val incomingDeals = s.proposals.count { it.status == ProposalStatus.OPEN && it.toId == g.myId }
    val pendingForMe = s.requests.count { r ->
        r.status == RequestStatus.PENDING && (if (s.player(r.playerId).isBanker) r.playerId != g.myId else me.isBanker)
    }
    var menu by remember { mutableStateOf(false) }
    var confirmEnd by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Monogram()
            Column(Modifier.weight(1f)) {
                Text("Partida de ${s.banker?.name ?: ""}", style = H.Caption.copy(color = H.Ink, fontWeight = FontWeight.SemiBold))
                Text("Rodada ${s.round} · ${board.name}", style = H.Caption.copy(fontSize = H.Caption.fontSize * 0.92f))
            }
            Box {
                IconButton(onClick = { menu = true }, modifier = Modifier.size(44.dp).border(1.dp, H.Line, RadiusMd)) {
                    Icon(Glyphs.Bell, contentDescription = "Opções da mesa", tint = H.Ink)
                }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    if (vm.session.value?.isHost == true) {
                        DropdownMenuItem(text = { Text("Desfazer última operação") }, onClick = { menu = false; vm.undo() })
                        DropdownMenuItem(text = { Text("Encerrar partida") }, onClick = { menu = false; confirmEnd = true })
                    }
                    DropdownMenuItem(text = { Text("Sair da mesa") }, onClick = { menu = false; vm.leave() })
                }
            }
        }

        VSpace(32.dp)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Overline("Saldo disponível", Modifier.weight(1f))
            when {
                me.jail != null -> Seal("Detido", color = H.Ink, outlined = true)
                s.turnPlayerId == g.myId -> Seal("Sua vez")
            }
        }
        Text(money(me.balance), style = H.BalanceStyle.copy(fontSize = H.BalanceStyle.fontSize * 1.08f), modifier = Modifier.padding(top = 8.dp))
        Text("Patrimônio total ${money(Rules.patrimony(s, g.myId))} · ${s.ownedBy(g.myId).size} títulos", style = H.Caption, modifier = Modifier.padding(top = 6.dp))
        VSpace(24.dp)
        GoldHairline()
        VSpace(20.dp)

        // Avisos que pedem ação.
        me.recovery?.let { r ->
            Alert("Em recuperação judicial", "Faltam ${money(r.total)} · prazo: ${if (r.turnEndsLeft > 1) "até o fim da sua próxima vez" else "até o fim desta vez"}", H.Negative) {
                vm.navigate(Screen.Recovery)
            }
        }
        incomingCharges.forEach { c ->
            Alert("Cobrança de ${s.nameOf(c.receiverId)}", "${money(c.amount)} · ${c.reason}", H.Gold) { vm.navigate(Screen.PayConfirm(c.id)) }
        }
        if (incomingDeals > 0) Alert("Propostas de negócio", "$incomingDeals aguardando sua resposta", H.Gold) { vm.navigate(Screen.Deals) }
        s.auction?.let { a ->
            Alert("Leilão aberto", "${board.deed(a.deedId).name} · lance atual ${money(a.highestBid)}", H.Gold) { vm.navigate(Screen.Bank) }
        }

        me.jail?.let { JailSection(g, it) }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            QuickAction("Cobrar", Glyphs.Down, { vm.navigate(Screen.Charge) }, Modifier.weight(1f))
            QuickAction("Pagar", Glyphs.Up, {
                val c = incomingCharges.firstOrNull()
                if (c != null) vm.navigate(Screen.PayConfirm(c.id))
                else vm.toast(if (g.nfcAvailable) "Encoste o celular na maquininha de quem está cobrando" else "Nenhuma cobrança para você agora")
            }, Modifier.weight(1f), badge = incomingCharges.size)
            QuickAction("Negociar", Glyphs.Swap, { vm.navigate(Screen.Deals) }, Modifier.weight(1f), badge = incomingDeals)
            QuickAction("Banco", Glyphs.Bank, { vm.navigate(Screen.Bank) }, Modifier.weight(1f), badge = pendingForMe)
        }

        VSpace(24.dp)
        Overline("Mesa")
        VSpace(8.dp)
        Panel {
            val others = s.players.filter { it.id != g.myId }
            others.forEachIndexed { i, p ->
                PanelRow(divider = i < others.lastIndex, onClick = if (!p.bankrupt) ({ vm.navigate(Screen.NewDeal(toId = p.id)) }) else null) {
                    ColorDot(H.PlayerColors[p.colorIndex % H.PlayerColors.size])
                    Column(Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(p.name, style = H.Body.copy(color = if (p.bankrupt) H.Muted else H.Ink))
                            if (p.jail != null) Seal("Detido", color = H.Muted, outlined = true)
                            if (s.turnPlayerId == p.id) Seal("Vez")
                            if (!p.connected) Text("offline", style = H.Caption)
                        }
                        when {
                            p.bankrupt -> Overline("Falência decretada", color = H.Negative)
                            p.recovery != null -> Overline("Em recuperação judicial", color = H.Negative)
                        }
                    }
                    Text(if (p.bankrupt) "—" else money(p.balance), style = H.Amount)
                }
            }
        }

        VSpace(20.dp)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Overline("Últimas operações", Modifier.weight(1f))
            LinkButton("Ver extrato", onClick = { vm.replaceAll(Screen.Statement) })
        }
        val mine = s.txns.filter { (it.fromId == g.myId || it.toId == g.myId) && it.amount > 0 }.takeLast(3).reversed()
        if (mine.isEmpty()) EmptyNote("Nenhuma operação ainda.")
        mine.forEach { TxnRow(g, it) }

        VSpace(20.dp)
        if (s.turnPlayerId == g.myId) {
            SecondaryButton("Encerrar minha vez", onClick = { vm.dispatch(Action.EndTurn) }, modifier = Modifier.fillMaxWidth(), gold = true)
        } else if (me.isBanker && s.turnPlayerId != null) {
            LinkButton("Encerrar a vez de ${s.nameOf(s.turnPlayerId)}", onClick = { vm.dispatch(Action.EndTurn) })
        }
        VSpace(24.dp)
    }

    if (confirmEnd) {
        AlertDialog(
            onDismissRequest = { confirmEnd = false },
            title = { Text("Encerrar a partida?") },
            text = { Text("Vence quem tiver o maior patrimônio agora. Isso não pode ser desfeito.") },
            confirmButton = { TextButton(onClick = { confirmEnd = false; vm.dispatch(Action.EndGame) }) { Text("Encerrar", color = H.Gold) } },
            dismissButton = { TextButton(onClick = { confirmEnd = false }) { Text("Cancelar", color = H.Ink) } },
            containerColor = H.Raised,
        )
    }
}

@Composable
fun Alert(title: String, subtitle: String, accent: Color, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(bottom = 12.dp)
            .clip(RadiusMd)
            .background(H.Raised)
            .border(1.dp, accent, RadiusMd)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = H.Body.copy(color = accent, fontWeight = FontWeight.SemiBold))
            Text(subtitle, style = H.Caption)
        }
        Icon(Glyphs.Chevron, contentDescription = null, tint = H.Muted)
    }
}

@Composable
private fun JailSection(g: GameScope, jail: JailState) {
    val cfg = g.s.config
    Column(
        Modifier.fillMaxWidth().padding(bottom = 20.dp).background(H.Sunken, RadiusLg).border(1.dp, H.Line, RadiusLg).padding(20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Na Detenção", style = H.Heading.copy(fontSize = H.Heading.fontSize * 0.85f), modifier = Modifier.weight(1f))
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.semantics { contentDescription = "Tentativa ${jail.failedAttempts} de ${cfg.maxJailRounds}" },
            ) {
                repeat(cfg.maxJailRounds) { i ->
                    Box(
                        Modifier.size(10.dp).clip(CircleShape)
                            .then(if (i < jail.failedAttempts) Modifier.background(H.Gold) else Modifier.border(1.dp, H.LineStrong, CircleShape)),
                    )
                }
            }
        }
        Text(
            "Tentativas sem dupla: ${jail.failedAttempts} de ${cfg.maxJailRounds}. Seu peão não anda, mas você continua negociando, cobrando aluguel e construindo.",
            style = H.Caption, modifier = Modifier.padding(top = 6.dp),
        )
        VSpace(16.dp)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SecondaryButton("Tirei uma dupla nos dados", { g.vm.dispatch(Action.LeaveJailByDoubles) }, Modifier.fillMaxWidth(), gold = true)
            if (jail.failedAttempts < cfg.maxJailRounds) {
                SecondaryButton("Não tirei dupla", { g.vm.dispatch(Action.JailAttemptFailed) }, Modifier.fillMaxWidth())
            }
            SecondaryButton(
                if (g.me.habeasCorpus > 0) "Usar Habeas Corpus" else "Usar Habeas Corpus · você não tem",
                { g.vm.dispatch(Action.UseHabeasCorpus) }, Modifier.fillMaxWidth(), enabled = g.me.habeasCorpus > 0,
            )
            val canBail = jail.failedAttempts >= cfg.maxJailRounds
            SecondaryButton(
                if (canBail) "Pagar fiança ${money(cfg.bail)}" else "Pagar fiança ${money(cfg.bail)} · na ${cfg.maxJailRounds}ª rodada",
                { g.vm.dispatch(Action.RequestBank(BankOp.Bail)) }, Modifier.fillMaxWidth(), enabled = canBail,
            )
        }
    }
}

@Composable
fun TxnRow(g: GameScope, t: Txn, divider: Boolean = true) {
    val incoming = t.toId == g.myId
    val other = if (incoming) t.fromId else t.toId
    val title = when {
        t.kind == TxnKind.RENT && incoming -> "Aluguel recebido de ${g.s.nameOf(other)}"
        t.kind == TxnKind.RENT -> "Aluguel pago a ${g.s.nameOf(other)}"
        else -> t.description
    }
    val sub = buildString {
        if (t.kind == TxnKind.RENT) append(t.description.substringAfter(" · ", t.description)) else append(g.s.nameOf(other))
        append(" · rodada ${t.round}")
        if (t.viaNfc) append(" · aproximação")
    }
    Column(Modifier.clickable(role = Role.Button) { g.vm.navigate(Screen.Receipt(t.id)) }) {
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            TwoLine(title, sub, Modifier.weight(1f))
            Text(
                (if (incoming) "↓ + " else "↑ − ") + money(t.amount),
                style = H.Amount.copy(color = if (incoming) H.Positive else H.Negative),
            )
        }
        if (divider) androidx.compose.material3.HorizontalDivider(color = H.Line)
    }
}
