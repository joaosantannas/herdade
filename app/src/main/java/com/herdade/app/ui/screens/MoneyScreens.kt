package com.herdade.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.herdade.app.game.engine.Action
import com.herdade.app.game.engine.Rules
import com.herdade.app.game.model.*
import com.herdade.app.ui.Biometric
import com.herdade.app.ui.GameScope
import com.herdade.app.ui.LocalActivity
import com.herdade.app.ui.Screen
import com.herdade.app.ui.components.*
import com.herdade.app.ui.theme.H
import com.herdade.app.ui.theme.money

private enum class ChargeReason(val label: String) { RENT("Aluguel"), COMPANY("Companhia"), OTHER("Outro valor") }

@Composable
fun ChargeScreen(g: GameScope) {
    val s = g.s
    val vm = g.vm
    val board = Rules.board(s)
    val mine = s.ownedBy(g.myId).map { board.deed(it.deedId) }
    var reason by remember { mutableStateOf(ChargeReason.RENT) }
    var deedId by remember { mutableStateOf<String?>(null) }
    var dice by remember { mutableIntStateOf(0) }
    var manual by remember { mutableLongStateOf(0L) }
    var editing by remember { mutableStateOf(false) }
    var before by remember { mutableStateOf<Set<String>?>(null) }

    val choices = mine.filter { if (reason == ChargeReason.COMPANY) it.kind == DeedKind.COMPANY else it.kind != DeedKind.COMPANY }
    val selected = deedId?.takeIf { id -> choices.any { it.id == id } } ?: choices.firstOrNull()?.id
    val suggested = when (reason) {
        ChargeReason.OTHER -> 0L
        else -> selected?.let { Rules.rent(s, it, dice) } ?: 0L
    }
    val amount = if (editing || reason == ChargeReason.OTHER) manual else suggested

    // A cobrança que esta tela abriu, se houver.
    val active = before?.let { known -> s.charges.lastOrNull { it.receiverId == g.myId && it.id !in known } }
    LaunchedEffect(active?.id, active?.status) {
        val a = active
        if (a == null) { vm.armReader(null); return@LaunchedEffect }
        when (a.status) {
            ChargeStatus.OPEN -> vm.armReader(a.id)
            ChargeStatus.PAID -> {
                vm.armReader(null)
                val txn = s.txns.lastOrNull { it.toId == g.myId && it.fromId == a.payerId && it.at >= a.createdAt }
                vm.back()
                txn?.let { vm.navigate(Screen.Receipt(it.id)) }
            }
            ChargeStatus.REJECTED -> { vm.armReader(null); vm.toast("${s.nameOf(a.payerId)} recusou a cobrança"); before = null }
            ChargeStatus.CANCELLED -> { vm.armReader(null); before = null }
        }
    }
    DisposableEffect(Unit) { onDispose { vm.armReader(null) } }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Cobrar", onBack = {
            active?.takeIf { it.status == ChargeStatus.OPEN }?.let { vm.dispatch(Action.CancelCharge(it.id)) }
            vm.back()
        })

        if (active == null || active.status != ChargeStatus.OPEN) {
            VSpace(24.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ChargeReason.entries.forEach { r -> ChoiceChip(r.label, reason == r, { reason = r; editing = false }) }
            }
            if (reason != ChargeReason.OTHER) {
                VSpace(16.dp)
                if (choices.isEmpty()) EmptyNote(if (reason == ChargeReason.COMPANY) "Você não tem companhias." else "Você ainda não tem propriedades.")
                else Panel {
                    choices.forEachIndexed { i, d ->
                        val o = s.ownership(d.id)!!
                        val group = board.group(d.groupId)
                        PanelRow(divider = i < choices.lastIndex, onClick = { deedId = d.id; editing = false }) {
                            ColorBar(Color(group.argb))
                            TwoLine(
                                d.name,
                                if (d.kind == DeedKind.PROPERTY) "${group.name} · ${d.levels[o.level].name}" + if (o.mortgaged) " · hipotecada" else "" else group.name,
                                Modifier.weight(1f),
                                titleColor = if (d.id == selected) H.Gold else H.Ink,
                            )
                            if (d.id == selected) Icon(Glyphs.Check, contentDescription = "Selecionada", tint = H.Gold)
                        }
                    }
                }
                if (reason == ChargeReason.COMPANY) {
                    VSpace(12.dp)
                    MoneyField("Soma dos dados", dice.toLong(), { dice = it.toInt().coerceIn(0, 12) })
                }
            }

            VSpace(32.dp)
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Overline("Valor a receber")
                if (editing || reason == ChargeReason.OTHER) {
                    VSpace(8.dp)
                    MoneyField("Valor", manual, { manual = it })
                } else {
                    Text(money(amount), style = H.DisplayXl, modifier = Modifier.padding(top = 6.dp))
                    LinkButton("Editar valor", onClick = { manual = suggested; editing = true })
                }
            }
            VSpace(24.dp)
            PrimaryButton("Abrir cobrança de ${money(amount)}", enabled = amount > 0, onClick = {
                before = s.charges.filter { it.receiverId == g.myId }.map { it.id }.toSet()
                vm.dispatch(
                    Action.CreateCharge(
                        amount = amount,
                        reason = if (reason == ChargeReason.OTHER) "Cobrança" else "Aluguel",
                        deedId = if (reason == ChargeReason.OTHER) null else selected,
                    ),
                )
            })
        } else {
            WaitingForPayer(g, active)
        }
        VSpace(24.dp)
    }
}

@Composable
private fun WaitingForPayer(g: GameScope, c: Charge) {
    val s = g.s
    var pickFromList by remember { mutableStateOf(!g.nfcAvailable) }
    VSpace(32.dp)
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Overline("Valor a receber")
        Text(money(c.amount), style = H.DisplayXl, modifier = Modifier.padding(top = 6.dp))
        Text(c.reason + (c.deedId?.let { " · " + Rules.board(s).deed(it).name } ?: ""), style = H.Caption)
    }
    VSpace(28.dp)
    if (c.payerId != null) {
        Column(
            Modifier.fillMaxWidth().background(H.Sunken, RadiusLg).border(1.dp, H.Line, RadiusLg).padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("${s.nameOf(c.payerId)} está confirmando", style = H.Title, textAlign = TextAlign.Center)
            Text("O pagamento cai assim que a digital for confirmada.", style = H.Caption, textAlign = TextAlign.Center)
        }
    } else if (!pickFromList) {
        Column(
            Modifier.fillMaxWidth().background(H.Sunken, RadiusLg).border(1.dp, H.Line, RadiusLg).padding(vertical = 40.dp, horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(Modifier.size(112.dp).border(1.dp, H.HairlineGold, CircleShape), contentAlignment = Alignment.Center) {
                Box(Modifier.size(76.dp).border(1.dp, H.HairlineGold, CircleShape), contentAlignment = Alignment.Center) {
                    Icon(Glyphs.Nfc, contentDescription = null, tint = H.Gold, modifier = Modifier.size(40.dp))
                }
            }
            VSpace(18.dp)
            Text("Aproxime o celular de quem vai pagar", style = H.Title, textAlign = TextAlign.Center)
            Text("Encoste as costas dos aparelhos.\nO pagador confirma com a digital.", style = H.Caption, textAlign = TextAlign.Center)
        }
        VSpace(12.dp)
        LinkButton("Sem NFC? Escolher quem paga na lista", onClick = { pickFromList = true }, modifier = Modifier.fillMaxWidth())
    } else {
        Overline("Quem vai pagar?")
        VSpace(8.dp)
        val others = s.activePlayers.filter { it.id != g.myId }
        Panel {
            others.forEachIndexed { i, p ->
                PanelRow(divider = i < others.lastIndex, onClick = { g.vm.dispatch(Action.AssignChargePayer(c.id, p.id)) }) {
                    ColorDot(H.PlayerColors[p.colorIndex % H.PlayerColors.size])
                    Text(p.name, style = H.Body, modifier = Modifier.weight(1f))
                    Icon(Glyphs.Chevron, null, tint = H.Muted)
                }
            }
        }
        if (g.nfcAvailable) LinkButton("Voltar para a aproximação", onClick = { pickFromList = false }, modifier = Modifier.fillMaxWidth())
    }
    VSpace(16.dp)
    SecondaryButton("Cancelar cobrança", onClick = { g.vm.dispatch(Action.CancelCharge(c.id)); g.vm.back() }, modifier = Modifier.fillMaxWidth())
}

@Composable
fun HerdadeCard(name: String, last4: String) {
    Box(
        Modifier.fillMaxWidth().height(200.dp).clip(RadiusLg).background(H.Emerald).border(1.dp, H.HairlineGold, RadiusLg),
    ) {
        Box(Modifier.align(Alignment.TopEnd).padding(top = 0.dp).size(160.dp).border(1.dp, H.HairlineGold, CircleShape))
        Column(Modifier.fillMaxSize().padding(22.dp), verticalArrangement = Arrangement.SpaceBetween) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Monogram(34)
                Text("Herdade", style = H.Heading.copy(color = H.Gold, fontSize = 24.sp))
            }
            Column {
                Overline("Titular", color = H.OnEmerald)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(name.uppercase(), style = H.Title.copy(color = H.OnEmerald))
                    Text("•••• $last4", style = H.Caption.copy(color = H.OnEmerald))
                }
            }
        }
    }
}

@Composable
fun PayConfirmScreen(g: GameScope, chargeId: String, viaNfc: Boolean) {
    val s = g.s
    val vm = g.vm
    val activity = LocalActivity.current
    val c = s.charges.firstOrNull { it.id == chargeId }

    LaunchedEffect(c?.status) {
        val ch = c
        if (ch == null) { vm.toast("Cobrança não encontrada"); vm.back(); return@LaunchedEffect }
        when (ch.status) {
            ChargeStatus.PAID -> {
                val txn = s.txns.lastOrNull { it.fromId == g.myId && it.toId == ch.receiverId && it.at >= ch.createdAt }
                vm.back()
                if (txn != null) vm.navigate(Screen.Receipt(txn.id))
                else vm.navigate(Screen.Recovery) // sem saldo: a dívida foi para a recuperação judicial
            }
            ChargeStatus.CANCELLED, ChargeStatus.REJECTED -> { vm.toast("Cobrança encerrada"); vm.back() }
            ChargeStatus.OPEN -> Unit
        }
    }
    if (c == null) return

    val after = g.me.balance - c.amount
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar(if (viaNfc) "Pagamento por aproximação" else "Pagamento", onBack = null) {
            IconButton(onClick = { vm.back() }, modifier = Modifier.size(44.dp).border(1.dp, H.Line, RadiusMd)) {
                Icon(Glyphs.Close, contentDescription = "Fechar", tint = H.Ink)
            }
        }
        VSpace(24.dp)
        HerdadeCard(g.me.name, s.tableCode.takeLast(4))
        VSpace(28.dp)
        Panel(Modifier) {
            Column(Modifier.padding(16.dp)) {
                Text("Cobrança de ${s.nameOf(c.receiverId)}", style = H.Caption)
                Text(money(c.amount), style = H.BalanceStyle, modifier = Modifier.padding(top = 4.dp))
                VSpace(12.dp)
                HorizontalDivider(color = H.Line)
                VSpace(12.dp)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    KeyValue("Motivo", c.reason + (c.deedId?.let { " · " + Rules.board(s).deed(it).name } ?: ""))
                    KeyValue("Saldo atual", money(g.me.balance))
                    KeyValue("Saldo após pagar", if (after >= 0) money(after) else "insuficiente", strong = true)
                }
            }
        }
        if (after < 0) {
            Text(
                "Seu saldo não cobre este valor. Se confirmar, a dívida entra em recuperação judicial e você terá até o fim da próxima vez para levantar o dinheiro.",
                style = H.Caption.copy(color = H.Negative), modifier = Modifier.padding(top = 12.dp),
            )
        }
        VSpace(32.dp)
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            IconButton(
                onClick = {
                    Biometric.confirm(activity, "Confirmar pagamento", "${money(c.amount)} para ${s.nameOf(c.receiverId)}") {
                        vm.dispatch(Action.PayCharge(c.id, viaNfc))
                    }
                },
                modifier = Modifier.size(84.dp).clip(CircleShape).background(H.GoldSoft).border(1.dp, H.Gold, CircleShape),
            ) { Icon(Glyphs.Fingerprint, contentDescription = "Confirmar com a digital", tint = H.Gold, modifier = Modifier.size(40.dp)) }
            VSpace(12.dp)
            Text("Toque para confirmar", style = H.Body.copy(fontWeight = FontWeight.Medium))
        }
        VSpace(32.dp)
        SecondaryButton("Recusar cobrança", onClick = { vm.dispatch(Action.RejectCharge(c.id)) }, modifier = Modifier.fillMaxWidth())
        VSpace(24.dp)
    }
}

@Composable
fun ReceiptScreen(g: GameScope, txnId: String) {
    val s = g.s
    val t = s.txns.firstOrNull { it.id == txnId }
    if (t == null) { EmptyNote("Operação não encontrada"); return }
    val iPaid = t.fromId == g.myId
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
        VSpace(48.dp)
        Box(Modifier.size(72.dp).border(1.dp, H.Gold, CircleShape), contentAlignment = Alignment.Center) {
            Icon(Glyphs.Check, contentDescription = null, tint = H.Gold, modifier = Modifier.size(32.dp))
        }
        VSpace(20.dp)
        Overline(if (iPaid) "Pagamento concluído" else if (t.toId == g.myId) "Valor recebido" else "Operação registrada")
        Text(money(t.amount), style = H.DisplayXl, modifier = Modifier.padding(top = 8.dp))
        Text(if (iPaid) "para ${s.nameOf(t.toId)}" else "de ${s.nameOf(t.fromId)}", style = H.Body.copy(color = H.Muted))
        VSpace(32.dp)
        Column(Modifier.fillMaxWidth().background(H.Raised)) {
            GoldHairline()
            Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                ReceiptLine("De", s.nameOf(t.fromId))
                ReceiptLine("Para", s.nameOf(t.toId))
                ReceiptLine("Motivo", t.description)
                ReceiptLine("Forma", if (t.viaNfc) "Aproximação (NFC)" else "Pela mesa")
                ReceiptLine("Quando", "Rodada ${t.round} · " + java.text.SimpleDateFormat("HH:mm", java.util.Locale("pt", "BR")).format(java.util.Date(t.at)))
                ReceiptLine("Seu saldo agora", money(g.me.balance), last = true)
            }
            GoldHairline()
        }
        VSpace(14.dp)
        Text("AUTENTICAÇÃO " + authCode(s.id, t.id), style = H.Overline.copy(letterSpacing = 1.5.sp))
        VSpace(32.dp)
        PrimaryButton("Voltar ao painel", onClick = { g.vm.replaceAll(Screen.Panel) })
        if (g.vm.session.value?.isHost == true) {
            LinkButton("Desfazer operação", onClick = { g.vm.undo(); g.vm.replaceAll(Screen.Panel) })
        }
        VSpace(24.dp)
    }
}

@Composable
private fun ReceiptLine(k: String, v: String, last: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(k, style = H.Body.copy(color = H.Muted))
        Text(v, style = H.Body, textAlign = TextAlign.End, modifier = Modifier.padding(start = 16.dp))
    }
    if (!last) HorizontalDivider(color = H.Line)
}

private fun authCode(gameId: String, txnId: String): String {
    val h = (gameId + txnId).hashCode().toLong() and 0xFFFFFFFFL
    val hex = h.toString(16).uppercase().padStart(8, '0') + txnId.hashCode().toString(16).uppercase().takeLast(4).padStart(4, '0')
    return hex.chunked(4).joinToString(" · ")
}

@Composable
fun StatementScreen(g: GameScope) {
    val s = g.s
    var filter by remember { mutableIntStateOf(0) }
    val mine = s.txns.filter { (it.fromId == g.myId || it.toId == g.myId) && it.amount > 0 }
    val inSum = mine.filter { it.toId == g.myId }.sumOf { it.amount }
    val outSum = mine.filter { it.fromId == g.myId }.sumOf { it.amount }
    val shown = when (filter) {
        1 -> mine.filter { it.toId == g.myId }
        2 -> mine.filter { it.fromId == g.myId }
        3 -> mine.filter { it.kind == TxnKind.DEAL }
        else -> mine
    }.reversed()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Extrato", onBack = null)
        VSpace(20.dp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Panel(Modifier.weight(1f)) {
                Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
                    Overline("Entradas")
                    Text("↓ " + money(inSum), style = H.Title.copy(color = H.Positive))
                }
            }
            Panel(Modifier.weight(1f)) {
                Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
                    Overline("Saídas")
                    Text("↑ " + money(outSum), style = H.Title.copy(color = H.Negative))
                }
            }
        }
        VSpace(16.dp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Tudo", "Entradas", "Saídas", "Negócios").forEachIndexed { i, l -> ChoiceChip(l, filter == i, { filter = i }) }
        }
        if (shown.isEmpty()) EmptyNote("Nada por aqui ainda.")
        shown.groupBy { it.round }.forEach { (round, txns) ->
            VSpace(20.dp)
            Overline("Rodada $round")
            txns.forEachIndexed { i, t -> TxnRow(g, t, divider = i < txns.lastIndex) }
        }
        VSpace(24.dp)
    }
}
