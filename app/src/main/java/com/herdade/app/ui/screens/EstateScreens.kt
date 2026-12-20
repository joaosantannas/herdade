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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.herdade.app.game.engine.Action
import com.herdade.app.game.engine.Rules
import com.herdade.app.game.model.*
import com.herdade.app.ui.GameScope
import com.herdade.app.ui.Screen
import com.herdade.app.ui.components.*
import com.herdade.app.ui.theme.H
import com.herdade.app.ui.theme.money

@Composable
fun EstateScreen(g: GameScope) {
    val s = g.s
    val board = Rules.board(s)
    val mine = s.ownedBy(g.myId)
    val estate = mine.sumOf { board.deed(it.deedId).price + Rules.buildingValue(s, it) }
    val buildings = mine.sumOf { it.level }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Patrimônio", onBack = null)
        VSpace(20.dp)
        Overline("Imóveis e construções")
        Text(money(estate), style = H.BalanceStyle, modifier = Modifier.padding(top = 6.dp))
        Text(
            "${mine.size} títulos · $buildings construções" + (if (g.me.habeasCorpus > 0) " · ${g.me.habeasCorpus} Habeas Corpus" else "") +
                (if (g.me.compraLivre > 0) " · Compra livre" else ""),
            style = H.Caption, modifier = Modifier.padding(top = 4.dp),
        )
        VSpace(20.dp)
        GoldHairline()
        if (mine.isEmpty()) { VSpace(16.dp); EmptyNote("Você ainda não tem propriedades. Compre pelo Banco.") }
        mine.groupBy { board.deed(it.deedId).groupId }.toList().sortedBy { (gid, _) -> board.deedsInGroup(gid).minOf { it.position } }.forEach { (gid, owns) ->
            val group = board.group(gid)
            val total = board.deedsInGroup(gid).size
            val full = owns.size == total
            Row(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Overline(if (full) group.name else "${group.name} · ${owns.size} de $total", Modifier.weight(1f))
                if (full && gid != "companhias") Seal("Grupo completo")
            }
            Panel {
                owns.sortedBy { board.deed(it.deedId).position }.forEachIndexed { i, o ->
                    val d = board.deed(o.deedId)
                    val sub = when (d.kind) {
                        DeedKind.PROPERTY -> "${d.levels[o.level].name} · aluguel ${money(Rules.rent(s, d.id))}"
                        DeedKind.COMPANY -> "Companhia · dados × ${money(d.diceMultipliers.first())}"
                        DeedKind.RAILROAD -> "Ferrovia · aluguel ${money(Rules.rent(s, d.id))}"
                    } + if (o.mortgaged) " · hipotecada" else ""
                    PanelRow(
                        divider = i < owns.lastIndex,
                        onClick = if (d.kind == DeedKind.PROPERTY) ({ g.vm.navigate(Screen.Build(d.id)) }) else null,
                    ) {
                        ColorBar(Color(group.argb))
                        TwoLine(d.name, sub, Modifier.weight(1f))
                        Text(money(d.price), style = H.Caption)
                    }
                }
            }
        }
        VSpace(24.dp)
    }
}

@Composable
fun RecoveryScreen(g: GameScope) {
    val s = g.s
    val me = g.me
    val r = me.recovery
    val activeAsDebtor = s.promissories.filter { it.debtorId == g.myId && it.status == PromissoryStatus.ACTIVE }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("", onBack = { g.vm.back() }) { if (r != null) Seal("Em recuperação judicial", color = H.Negative, outlined = true) }
        VSpace(20.dp)
        if (r == null) {
            Text("Sem dívidas", style = H.Heading)
            Text("Você não está em recuperação judicial.", style = H.Caption)
        } else {
            Text("Plano de recuperação", style = H.Heading)
            Text(
                "Prazo: ${if (r.turnEndsLeft > 1) "até o fim da sua próxima vez" else "até o fim desta vez"}. Sem acordo, a falência é decretada e seus imóveis vão para o credor.",
                style = H.Caption,
            )
            VSpace(18.dp)
            Panel {
                Column(Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.Bottom) {
                        Overline("Falta cobrir", Modifier.weight(1f))
                        Text("saldo ${money(me.balance)}", style = H.Caption)
                    }
                    Text(money((r.total - me.balance).coerceAtLeast(0)), style = H.BalanceStyle.copy(color = H.Negative, fontSize = 40.sp), modifier = Modifier.padding(top = 4.dp))
                    val pct = (me.balance.toFloat() / r.total).coerceIn(0f, 1f)
                    Box(
                        Modifier.fillMaxWidth().padding(top = 10.dp).height(6.dp).clip(RadiusSm).background(H.Sunken)
                            .semantics { contentDescription = "${(pct * 100).toInt()}% da dívida coberta" },
                    ) { Box(Modifier.fillMaxWidth(pct).height(6.dp).background(H.Gold)) }
                    VSpace(12.dp)
                    r.debts.forEach { d -> KeyValue("${s.nameOf(d.creditorId)} · ${d.reason}", money(d.amount)) }
                }
            }
            VSpace(16.dp)
            PrimaryButton("Quitar o que der com o saldo", onClick = { g.vm.dispatch(Action.PayDebts) }, enabled = me.balance >= (r.debts.firstOrNull()?.amount ?: Long.MAX_VALUE))

            VSpace(22.dp)
            Overline("Como levantar o dinheiro")
            VSpace(8.dp)
            Panel {
                PanelRow(onClick = { g.vm.navigate(Screen.Bank) }) {
                    androidx.compose.material3.Icon(Glyphs.Bank, null, tint = H.Gold)
                    TwoLine("Hipotecar", "Recebe ${s.config.mortgageReceivePct}% do preço de um imóvel", Modifier.weight(1f))
                }
                PanelRow(onClick = { g.vm.navigate(Screen.Deals) }) {
                    androidx.compose.material3.Icon(Glyphs.Swap, null, tint = H.Gold)
                    TwoLine("Negociar com a mesa", "Venda propriedades ou cartões", Modifier.weight(1f))
                }
                PanelRow(divider = false, onClick = { g.vm.navigate(Screen.Bank) }) {
                    androidx.compose.material3.Icon(Glyphs.Build, null, tint = H.Gold)
                    TwoLine("Vender construções ao banco", "Pelo Banco › Vender construção", Modifier.weight(1f))
                }
            }
            val playerCreditors = r.debts.map { it.creditorId }.filter { it != BANK_ID }.distinct()
            if (playerCreditors.isNotEmpty()) {
                VSpace(22.dp)
                PromissoryForm(g, playerCreditors, r)
            }
        }
        if (activeAsDebtor.isNotEmpty()) {
            VSpace(22.dp)
            Overline("Promissórias a pagar")
            activeAsDebtor.forEach { p ->
                Panel(Modifier.padding(top = 8.dp)) {
                    PanelRow(divider = false) {
                        TwoLine("${money(p.amount)} para ${s.nameOf(p.creditorId)}", "Vence na rodada ${p.dueRound}", Modifier.weight(1f))
                        SecondaryButton("Pagar", { g.vm.dispatch(Action.PayPromissory(p.id)) }, enabled = me.balance >= p.amount, gold = true)
                    }
                }
            }
        }
        VSpace(24.dp)
    }
}

@Composable
private fun PromissoryForm(g: GameScope, creditors: List<String>, r: Recovery) {
    val s = g.s
    var creditor by remember { mutableStateOf(creditors.first()) }
    val owed = r.debts.filter { it.creditorId == creditor }.sumOf { it.amount }
    var amount by remember(creditor) { mutableLongStateOf(owed) }
    var rounds by remember { mutableIntStateOf(2) }
    Overline("Emitir promissória")
    Text("O credor precisa aceitar. Sem juros, com valor e prazo combinados entre vocês.", style = H.Caption)
    VSpace(8.dp)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        creditors.forEach { c -> ChoiceChip(s.nameOf(c), creditor == c, { creditor = c }) }
    }
    VSpace(8.dp)
    MoneyField("Valor (deve ${money(owed)})", amount, { amount = it.coerceAtMost(owed) })
    VSpace(8.dp)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(1, 2, 3, 5).forEach { n -> ChoiceChip("+$n rodada" + if (n > 1) "s" else "", rounds == n, { rounds = n }, sub = "até a ${s.round + n}ª") }
    }
    VSpace(12.dp)
    SecondaryButton(
        "Propor promissória a ${s.nameOf(creditor)}",
        { g.vm.dispatch(Action.ProposePromissory(creditor, amount, s.round + rounds)); g.vm.toast("Promissória enviada") },
        Modifier.fillMaxWidth(), enabled = amount > 0, gold = true,
    )
}

@Composable
fun CatalogScreen(g: GameScope) {
    val s = g.s
    val board = Rules.board(s)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Tabuleiro · ${board.name}", onBack = null)
        VSpace(16.dp)
        Panel {
            board.spaces.forEachIndexed { i, sp ->
                val deed = sp.deedId?.let { board.deed(it) }
                val own = deed?.let { s.ownership(it.id) }
                PanelRow(divider = i < board.spaces.lastIndex) {
                    Text("${sp.position}", style = H.Caption, modifier = Modifier.width(24.dp))
                    if (deed != null) ColorBar(Color(board.group(deed.groupId).argb))
                    TwoLine(
                        sp.name,
                        when {
                            deed == null -> sp.note
                            own == null -> "Livre · ${money(deed.price)}"
                            else -> s.nameOf(own.ownerId) +
                                (if (deed.kind == DeedKind.PROPERTY) " · ${deed.levels[own.level].name}" else "") +
                                (if (own.mortgaged) " · hipotecada" else " · aluguel ${if (deed.kind == DeedKind.COMPANY) "dados × " + money(deed.diceMultipliers.first()) else money(Rules.rent(s, deed.id))}")
                        },
                        Modifier.weight(1f),
                    )
                    if (own != null) ColorDot(H.PlayerColors[s.player(own.ownerId).colorIndex % H.PlayerColors.size])
                }
            }
        }
        VSpace(24.dp)
    }
}

@Composable
fun EndScreen(g: GameScope) {
    val s = g.s
    val winner = s.playerOrNull(s.winnerId)
    val ranking = Rules.ranking(s)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        VSpace(32.dp)
        Text(
            (if (s.endedByBanker) "ENCERRADA PELO BANQUEIRO" else "SOBROU UM JOGADOR") + " · ${s.round} RODADAS",
            style = H.Overline, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth(),
        )
        VSpace(20.dp)
        Box(Modifier.fillMaxWidth().clip(RadiusLg).background(H.Emerald).border(1.dp, H.HairlineGold, RadiusLg).padding(12.dp)) {
            Column(
                Modifier.fillMaxWidth().border(1.dp, H.HairlineGold, RadiusMd).padding(vertical = 24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Monogram(44)
                VSpace(14.dp)
                Overline("Carta de herança", color = H.OnEmerald)
                Text(winner?.name ?: "—", style = H.DisplayXl.copy(color = H.Gold), modifier = Modifier.padding(top = 6.dp))
                Text("Patrimônio de", style = H.Caption.copy(color = H.OnEmerald))
                Text(money(winner?.let { Rules.patrimony(s, it.id) } ?: 0L), style = H.Heading.copy(color = H.OnEmerald))
            }
        }
        VSpace(24.dp)
        Overline("Classificação final")
        VSpace(8.dp)
        Panel {
            ranking.forEachIndexed { i, (p, value) ->
                PanelRow(divider = i < ranking.lastIndex) {
                    Text("${i + 1}", style = H.Heading.copy(fontSize = 20.sp, color = if (i == 0) H.Gold else H.Muted), modifier = Modifier.width(24.dp))
                    Column(Modifier.weight(1f)) {
                        Text(p.name + if (p.id == g.myId) " (você)" else "", style = H.Body.copy(fontWeight = if (i == 0) FontWeight.SemiBold else FontWeight.Normal))
                        if (p.bankrupt) Overline("Falência decretada" + (p.bankruptRound?.let { " · rodada $it" } ?: ""), color = H.Negative)
                    }
                    Text(if (p.bankrupt) "—" else money(value), style = H.Amount)
                }
            }
        }
        Text("Patrimônio = dinheiro + imóveis + construções − hipotecas e dívidas em aberto", style = H.Caption, modifier = Modifier.padding(top = 6.dp))
        VSpace(28.dp)
        PrimaryButton("Nova partida", onClick = { g.vm.leave() })
        VSpace(24.dp)
    }
}
