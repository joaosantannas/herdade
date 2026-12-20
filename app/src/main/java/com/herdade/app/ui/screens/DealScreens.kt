package com.herdade.app.ui.screens

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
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
fun DealsScreen(g: GameScope) {
    val s = g.s
    val incoming = s.proposals.filter { it.status == ProposalStatus.OPEN && it.toId == g.myId }
    val outgoing = s.proposals.filter { it.status == ProposalStatus.OPEN && it.fromId == g.myId }
    val promissories = s.promissories.filter { it.status == PromissoryStatus.PROPOSED && it.creditorId == g.myId }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Mesa de negociação", onBack = { g.vm.back() })
        VSpace(24.dp)
        Text("Negócios", style = H.Heading)
        Text("Propriedades, dinheiro e cartões de Habeas Corpus, a qualquer momento da partida.", style = H.Caption)
        VSpace(20.dp)
        PrimaryButton("Nova proposta", onClick = { g.vm.navigate(Screen.NewDeal()) })

        if (incoming.isNotEmpty()) {
            VSpace(24.dp)
            Overline("Para você")
            incoming.forEach { IncomingProposal(g, it) }
        }
        if (promissories.isNotEmpty()) {
            VSpace(24.dp)
            Overline("Promissórias propostas a você")
            promissories.forEach { p ->
                Panel(Modifier.padding(top = 8.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Text("${s.nameOf(p.debtorId)} promete pagar ${money(p.amount)}", style = H.Body.copy(fontWeight = FontWeight.Medium))
                        Text("Até a rodada ${p.dueRound}, sem juros. Substitui a dívida com você.", style = H.Caption)
                        VSpace(12.dp)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SecondaryButton("Recusar", { g.vm.dispatch(Action.RespondPromissory(p.id, false)) }, Modifier.weight(1f))
                            SecondaryButton("Aceitar", { g.vm.dispatch(Action.RespondPromissory(p.id, true)) }, Modifier.weight(1f), gold = true)
                        }
                    }
                }
            }
        }
        if (outgoing.isNotEmpty()) {
            VSpace(24.dp)
            Overline("Suas propostas")
            outgoing.forEach { p ->
                Panel(Modifier.padding(top = 8.dp)) {
                    Column(Modifier.padding(16.dp)) {
                        Text("Para ${s.nameOf(p.toId)} · aguardando", style = H.Caption)
                        OfferSummary(g, "Você oferece", p.give)
                        OfferSummary(g, "Você recebe", p.take)
                        LinkButton("Cancelar proposta", onClick = { g.vm.dispatch(Action.CancelProposal(p.id)) })
                    }
                }
            }
        }
        if (incoming.isEmpty() && outgoing.isEmpty() && promissories.isEmpty()) {
            VSpace(16.dp)
            EmptyNote("Nenhuma proposta em aberto.")
        }
        VSpace(24.dp)
    }
}

@Composable
private fun OfferSummary(g: GameScope, title: String, o: Offer) {
    val board = Rules.board(g.s)
    val parts = buildList {
        addAll(o.deedIds.map { board.deed(it).name + if (g.s.ownership(it)?.mortgaged == true) " (hipotecada)" else "" })
        if (o.habeasCorpus > 0) add("${o.habeasCorpus} Habeas Corpus")
        if (o.cash > 0) add(money(o.cash))
    }
    Column(Modifier.padding(top = 8.dp)) {
        Overline(title)
        Text(if (parts.isEmpty()) "Nada" else parts.joinToString(" + "), style = H.Body)
    }
}

@Composable
private fun IncomingProposal(g: GameScope, p: Proposal) {
    val s = g.s
    val choices = remember(p.id) { mutableStateMapOf<String, MortgageChoice>() }
    val mortgagedToMe = p.give.deedIds.filter { s.ownership(it)?.mortgaged == true }
    Panel(Modifier.padding(top = 8.dp), borderColor = H.Gold) {
        Column(Modifier.padding(16.dp)) {
            Text("De ${s.nameOf(p.fromId)}" + if (p.counterOf != null) " · contraproposta" else "", style = H.Caption)
            OfferSummary(g, "Você recebe", p.give)
            OfferSummary(g, "Você entrega", p.take)
            mortgagedToMe.forEach { id ->
                MortgageChoiceRow(g, id, choices[id] ?: MortgageChoice.KEEP, p.give.cash + p.take.cash) { choices[id] = it }
            }
            VSpace(14.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SecondaryButton("Recusar", { g.vm.dispatch(Action.RespondProposal(p.id, false)) }, Modifier.weight(1f))
                SecondaryButton("Contrapropor", { g.vm.navigate(Screen.NewDeal(toId = p.fromId, counterOf = p.id)) }, Modifier.weight(1f))
            }
            VSpace(8.dp)
            PrimaryButton("Aceitar negócio", onClick = { g.vm.dispatch(Action.RespondProposal(p.id, true, choices.toMap())) })
        }
    }
}

@Composable
private fun MortgageChoiceRow(g: GameScope, deedId: String, choice: MortgageChoice, dealCash: Long, onChange: (MortgageChoice) -> Unit) {
    val s = g.s
    val d = Rules.board(s).deed(deedId)
    val fee = (if (dealCash > 0) dealCash else d.price) * s.config.keepMortgageFeePermille / 1000
    Column(Modifier.padding(top = 10.dp)) {
        Text("${d.name} está hipotecada", style = H.Caption.copy(color = H.Ink))
        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceChip("Manter dívida", choice == MortgageChoice.KEEP, { onChange(MortgageChoice.KEEP) }, Modifier.weight(1f), "taxa ${money(fee)}")
            ChoiceChip("Quitar agora", choice == MortgageChoice.PAY_OFF, { onChange(MortgageChoice.PAY_OFF) }, Modifier.weight(1f), money(Rules.mortgagePayoff(s, d)))
        }
    }
}

@Composable
fun NewDealScreen(g: GameScope, initialToId: String?, counterOf: String?) {
    val s = g.s
    val board = Rules.board(s)
    val original = counterOf?.let { id -> s.proposals.firstOrNull { it.id == id } }
    var toId by remember { mutableStateOf(initialToId ?: original?.fromId) }
    // Numa contraproposta, os lados se invertem: o que me ofereceram vira o que eu peço.
    val giveDeeds = remember { mutableStateMapOf<String, Boolean>().apply { original?.take?.deedIds?.forEach { put(it, true) } } }
    val takeDeeds = remember { mutableStateMapOf<String, Boolean>().apply { original?.give?.deedIds?.forEach { put(it, true) } } }
    var giveCash by remember { mutableLongStateOf(original?.take?.cash ?: 0L) }
    var takeCash by remember { mutableLongStateOf(original?.give?.cash ?: 0L) }
    var giveHc by remember { mutableIntStateOf(original?.take?.habeasCorpus ?: 0) }
    var takeHc by remember { mutableIntStateOf(original?.give?.habeasCorpus ?: 0) }
    val choices = remember { mutableStateMapOf<String, MortgageChoice>() }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Mesa de negociação", onBack = { g.vm.back() })
        VSpace(24.dp)
        val target = toId
        if (target == null) {
            Text("Negociar com quem?", style = H.Heading)
            VSpace(16.dp)
            val others = s.activePlayers.filter { it.id != g.myId }
            Panel {
                others.forEachIndexed { i, p ->
                    PanelRow(divider = i < others.lastIndex, onClick = { toId = p.id }) {
                        ColorDot(H.PlayerColors[p.colorIndex % H.PlayerColors.size])
                        Text(p.name, style = H.Body, modifier = Modifier.weight(1f))
                        Icon(Glyphs.Chevron, null, tint = H.Muted)
                    }
                }
            }
            return@Column
        }
        val other = s.player(target)
        Text(if (original != null) "Contraproposta para ${other.name}" else "Proposta para ${other.name}", style = H.Heading)

        VSpace(20.dp)
        Overline("Você oferece")
        VSpace(8.dp)
        DeedChecklist(g, g.myId, giveDeeds)
        VSpace(8.dp)
        MoneyField("Dinheiro (saldo ${money(g.me.balance)})", giveCash, { giveCash = it.coerceAtMost(g.me.balance) })
        if (g.me.habeasCorpus > 0) HcToggle("Habeas Corpus (você tem ${g.me.habeasCorpus})", giveHc > 0) { giveHc = if (it) 1 else 0 }

        Box(Modifier.fillMaxWidth().padding(vertical = 12.dp), contentAlignment = Alignment.Center) {
            Icon(Glyphs.Swap, contentDescription = null, tint = H.Gold)
        }

        Overline("Você recebe")
        VSpace(8.dp)
        DeedChecklist(g, target, takeDeeds)
        VSpace(8.dp)
        MoneyField("Dinheiro de ${other.name}", takeCash, { takeCash = it })
        if (other.habeasCorpus > 0) HcToggle("Habeas Corpus de ${other.name}", takeHc > 0) { takeHc = if (it) 1 else 0 }
        takeDeeds.filterValues { it }.keys.filter { s.ownership(it)?.mortgaged == true }.forEach { id ->
            MortgageChoiceRow(g, id, choices[id] ?: MortgageChoice.KEEP, giveCash + takeCash) { choices[id] = it }
        }

        VSpace(16.dp)
        KeyValue("Seu saldo após o negócio", money(g.me.balance - giveCash + takeCash), strong = true)
        VSpace(24.dp)
        val give = Offer(giveCash, giveDeeds.filterValues { it }.keys.toList(), giveHc)
        val take = Offer(takeCash, takeDeeds.filterValues { it }.keys.toList(), takeHc)
        PrimaryButton(
            "Enviar proposta a ${other.name}",
            enabled = !(give.isEmpty && take.isEmpty),
            onClick = {
                g.vm.dispatch(Action.Propose(target, give, take, counterOf, choices.toMap()))
                g.vm.back()
                g.vm.toast("Proposta enviada a ${other.name}")
            },
        )
        Text("Se ${other.name} aceitar, o negócio vale na hora para a mesa toda.", style = H.Caption, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 10.dp))
        VSpace(24.dp)
    }
}

@Composable
private fun DeedChecklist(g: GameScope, ownerId: String, selected: MutableMap<String, Boolean>) {
    val board = Rules.board(g.s)
    val list = g.s.ownedBy(ownerId).sortedBy { board.deed(it.deedId).position }
    if (list.isEmpty()) { EmptyNote("Sem propriedades."); return }
    Panel {
        list.forEachIndexed { i, o ->
            val d = board.deed(o.deedId)
            val canTrade = o.level == 0
            PanelRow(divider = i < list.lastIndex, onClick = if (canTrade) ({ selected[d.id] = !(selected[d.id] ?: false) }) else null) {
                ColorBar(Color(board.group(d.groupId).argb))
                TwoLine(
                    d.name,
                    when {
                        !canTrade -> "Tem construções: venda antes de negociar"
                        o.mortgaged -> "Hipotecada · ${money(d.price)}"
                        else -> money(d.price)
                    },
                    Modifier.weight(1f),
                    titleColor = if (canTrade) H.Ink else H.Muted,
                )
                Checkbox(
                    checked = selected[d.id] == true, enabled = canTrade,
                    onCheckedChange = { selected[d.id] = it },
                    colors = CheckboxDefaults.colors(checkedColor = H.Gold, checkmarkColor = H.OnGold, uncheckedColor = H.LineStrong),
                )
            }
        }
    }
}

@Composable
private fun HcToggle(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = H.Body, modifier = Modifier.weight(1f))
        Checkbox(checked = checked, onCheckedChange = onChange, colors = CheckboxDefaults.colors(checkedColor = H.Gold, checkmarkColor = H.OnGold))
    }
}
