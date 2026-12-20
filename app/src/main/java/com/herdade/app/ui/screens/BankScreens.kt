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
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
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

/** Descrição curta de um pedido ao banco, com o valor que ele move para o jogador (+ recebe, − paga). */
fun describe(s: GameState, playerId: String, op: BankOp): Pair<String, Long?> {
    val b = Rules.board(s)
    val c = s.config
    return when (op) {
        BankOp.Salary -> "Pró-labore · passou pelo Início" to c.salary
        is BankOp.Card -> {
            val card = b.card(op.number)
            val kind = when (card.kind) { CardKind.SORTE -> "Sorte"; CardKind.REVES -> "Revés"; CardKind.SORTE_OU_REVES -> "Sorte ou Revés" }
            val v = when (val e = card.effect) {
                is CardEffect.Receive -> e.amount
                is CardEffect.Pay -> -e.amount
                is CardEffect.ReceiveFromEach -> e.amount * (s.activePlayers.size - 1)
                is CardEffect.GoToStartAndReceive -> e.amount
                is CardEffect.EvenOdd -> if (op.evenDice == true) e.amount else -e.amount
                else -> null
            }
            "$kind nº ${card.number} · ${card.text}" to v
        }
        is BankOp.BuyProperty -> "Comprar ${b.deed(op.deedId).name}" + (if (op.viaFreeBuySpace) " · Compra livre" else "") to -b.deed(op.deedId).price
        is BankOp.Build -> {
            val d = b.deed(op.deedId); val lvl = (s.ownership(d.id)?.level ?: 0) + 1
            val next = d.levels.getOrNull(lvl)
            "${next?.name ?: "Obra"} em ${d.name}" + (if (op.viaBuilderSpace) " · Construtora" else "") to -(next?.buildCost ?: 0L)
        }
        is BankOp.SellBuilding -> {
            val d = b.deed(op.deedId); val o = s.ownership(d.id)
            val cost = o?.let { d.levels[it.level].buildCost } ?: 0L
            "Vender construção de ${d.name}" to cost * c.buildingBuybackPct / 100
        }
        is BankOp.Mortgage -> "Hipoteca de ${b.deed(op.deedId).name}" to Rules.mortgageReceive(s, b.deed(op.deedId))
        is BankOp.Unmortgage -> "Quitar hipoteca de ${b.deed(op.deedId).name}" to -Rules.mortgagePayoff(s, b.deed(op.deedId))
        BankOp.Bail -> "Fiança da Detenção" to -c.bail
        is BankOp.PayBank -> op.reason to -op.amount
        is BankOp.ReceiveFromBank -> op.reason to op.amount
    }
}

@Composable
fun BankScreen(g: GameScope) {
    val s = g.s
    val vm = g.vm
    val me = g.me
    val board = Rules.board(s)
    var section by remember { mutableStateOf<String?>(null) }
    fun toggle(id: String) { section = if (section == id) null else id }
    fun request(op: BankOp) { vm.dispatch(Action.RequestBank(op)); section = null; vm.toast("Pedido enviado ao banqueiro") }

    val pendingForMe = s.requests.filter { r ->
        r.status == RequestStatus.PENDING && (if (s.player(r.playerId).isBanker) r.playerId != g.myId else me.isBanker)
    }
    val myPending = s.requests.filter { it.playerId == g.myId && it.status == RequestStatus.PENDING }
    val owned = s.ownedBy(g.myId)

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Banco", onBack = { vm.back() }) { if (me.isBanker) Seal("Você é o banqueiro") }
        VSpace(20.dp)
        Text("Operações com o banco", style = H.Heading)
        Text(
            if (me.isBanker) "Seus pedidos são aprovados por outro jogador." else "Cada pedido vai para o banqueiro aprovar.",
            style = H.Caption,
        )
        VSpace(16.dp)
        if (pendingForMe.isNotEmpty()) {
            Alert("${pendingForMe.size} pedido(s) aguardando sua aprovação", "Toque para conferir", H.Gold) { vm.navigate(Screen.Approvals) }
        }

        s.auction?.let { AuctionBox(g, it) }

        Panel {
            OpRow("Receber pró-labore", "Passou pela casa Início · ${money(s.config.salary)}", Glyphs.Down) { request(BankOp.Salary) }
            if (board.cards.isNotEmpty()) {
                OpRow("Carta de Sorte ou Revés", "Escolha a carta que você tirou", Glyphs.Doc, expanded = section == "card") { toggle("card") }
                if (section == "card") CardPicker(g) { op -> request(op) }
            }
            OpRow("Comprar propriedade", "Terrenos e companhias livres", Glyphs.Estate, expanded = section == "buy") { toggle("buy") }
            if (section == "buy") BuyPicker(g) { op -> request(op) }
            OpRow("Construir", "Casa, hotel ou shopping", Glyphs.Build) { vm.navigate(Screen.Build()) }
            if (owned.any { it.level > 0 }) {
                OpRow("Vender construção", "O banco paga ${s.config.buildingBuybackPct}% do custo", Glyphs.Up, expanded = section == "sell") { toggle("sell") }
                if (section == "sell") DeedPicker(g, owned.filter { it.level > 0 }) { request(BankOp.SellBuilding(it)) }
            }
            if (s.config.mortgageEnabled) {
                OpRow("Hipotecar", "Recebe ${s.config.mortgageReceivePct}% do preço", Glyphs.Bank, expanded = section == "mortgage") { toggle("mortgage") }
                if (section == "mortgage") DeedPicker(g, owned.filter { !it.mortgaged && it.level == 0 }) { request(BankOp.Mortgage(it)) }
                if (owned.any { it.mortgaged }) {
                    OpRow("Quitar hipoteca", "Paga ${s.config.mortgagePayoffPct}% do preço", Glyphs.Check, expanded = section == "unmortgage") { toggle("unmortgage") }
                    if (section == "unmortgage") DeedPicker(g, owned.filter { it.mortgaged }) { request(BankOp.Unmortgage(it)) }
                }
            }
            if (me.compraLivre > 0) {
                OpRow("Usar cartão Compra livre", "Compre uma propriedade sem construções de outro jogador", Glyphs.Swap, expanded = section == "cl") { toggle("cl") }
                if (section == "cl") DeedPicker(g, s.ownerships.filter { it.ownerId != g.myId && it.level == 0 }) {
                    vm.dispatch(Action.UseCompraLivre(it)); section = null
                }
            }
            OpRow("Pagar ou receber outro valor", "Impostos, taxas e cartas sem cadastro", Glyphs.Statement, expanded = section == "other", divider = me.isBanker && s.config.auctionEnabled) { toggle("other") }
            if (section == "other") OtherValue { pay, amount, reason ->
                request(if (pay) BankOp.PayBank(amount, reason) else BankOp.ReceiveFromBank(amount, reason))
            }
            if (me.isBanker && s.config.auctionEnabled && s.auction == null) {
                OpRow("Leiloar propriedade", "Para propriedade recusada na compra", Glyphs.Gavel, expanded = section == "auction", divider = false) { toggle("auction") }
                if (section == "auction") BuyPicker(g, auction = true) { op ->
                    if (op is BankOp.BuyProperty) { vm.dispatch(Action.StartAuction(op.deedId)); section = null }
                }
            }
        }

        if (myPending.isNotEmpty()) {
            VSpace(24.dp)
            Overline("Seus pedidos aguardando")
            VSpace(8.dp)
            Panel {
                myPending.forEachIndexed { i, r ->
                    val (label, v) = describe(s, r.playerId, r.op)
                    PanelRow(divider = i < myPending.lastIndex) {
                        TwoLine(label, "Aguardando aprovação", Modifier.weight(1f))
                        v?.let { Text(com.herdade.app.ui.theme.signedMoney(it), style = H.Amount.copy(color = if (it >= 0) H.Positive else H.Negative)) }
                    }
                }
            }
        }
        VSpace(24.dp)
    }
}

@Composable
private fun OpRow(title: String, subtitle: String, icon: ImageVector, expanded: Boolean = false, divider: Boolean = true, onClick: () -> Unit) {
    PanelRow(divider = divider, onClick = onClick) {
        Icon(icon, contentDescription = null, tint = H.Gold, modifier = Modifier.size(22.dp))
        TwoLine(title, subtitle, Modifier.weight(1f))
        Icon(if (expanded) Glyphs.Down else Glyphs.Chevron, contentDescription = null, tint = H.Muted, modifier = Modifier.size(18.dp))
    }
}

@Composable
private fun CardPicker(g: GameScope, onPick: (BankOp) -> Unit) {
    val cards = Rules.board(g.s).cards
    var evenOddCard by remember { mutableStateOf<Int?>(null) }
    Column(Modifier.background(H.Sunken).padding(vertical = 4.dp)) {
        cards.forEach { c ->
            val (label, v) = describe(g.s, g.myId, BankOp.Card(c.number, evenDice = true))
            Row(
                Modifier.fillMaxWidth().clickable(role = Role.Button) {
                    if (c.effect is CardEffect.EvenOdd) evenOddCard = c.number else onPick(BankOp.Card(c.number))
                }.padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(label, style = H.Caption.copy(color = H.Ink), modifier = Modifier.weight(1f))
                if (c.effect !is CardEffect.EvenOdd) v?.let {
                    Text(com.herdade.app.ui.theme.signedMoney(it), style = H.Caption.copy(color = if (it >= 0) H.Positive else H.Negative, fontWeight = FontWeight.SemiBold))
                }
            }
            if (evenOddCard == c.number) {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SecondaryButton("Deu par", { onPick(BankOp.Card(c.number, evenDice = true)) }, Modifier.weight(1f), gold = true)
                    SecondaryButton("Deu ímpar", { onPick(BankOp.Card(c.number, evenDice = false)) }, Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun BuyPicker(g: GameScope, auction: Boolean = false, onPick: (BankOp) -> Unit) {
    val s = g.s
    val board = Rules.board(s)
    var viaFreeBuy by remember { mutableStateOf(false) }
    val free = board.deeds.filter { s.ownership(it.id) == null }.sortedBy { it.position }
    Column(Modifier.background(H.Sunken).padding(vertical = 4.dp)) {
        if (!auction) {
            Row(
                Modifier.fillMaxWidth().clickable(role = Role.Checkbox) { viaFreeBuy = !viaFreeBuy }.padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Caí na casa Compra livre", style = H.Caption.copy(color = H.Ink), modifier = Modifier.weight(1f))
                androidx.compose.material3.Checkbox(checked = viaFreeBuy, onCheckedChange = { viaFreeBuy = it })
            }
        }
        if (free.isEmpty()) EmptyNote("  Não há propriedades livres.")
        free.forEach { d ->
            Row(
                Modifier.fillMaxWidth().clickable(role = Role.Button) { onPick(BankOp.BuyProperty(d.id, viaFreeBuy)) }.padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                ColorDot(Color(board.group(d.groupId).argb))
                Text(d.name, style = H.Caption.copy(color = H.Ink), modifier = Modifier.weight(1f))
                Text(money(d.price), style = H.Caption.copy(color = H.Ink, fontWeight = FontWeight.SemiBold))
            }
        }
    }
}

@Composable
fun DeedPicker(g: GameScope, options: List<Ownership>, onPick: (String) -> Unit) {
    val board = Rules.board(g.s)
    Column(Modifier.background(H.Sunken).padding(vertical = 4.dp)) {
        if (options.isEmpty()) EmptyNote("  Nenhuma propriedade disponível para isso.")
        options.sortedBy { board.deed(it.deedId).position }.forEach { o ->
            val d = board.deed(o.deedId)
            Row(
                Modifier.fillMaxWidth().clickable(role = Role.Button) { onPick(d.id) }.padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                ColorDot(Color(board.group(d.groupId).argb))
                Text(
                    d.name + (if (o.ownerId != g.myId) " · ${g.s.nameOf(o.ownerId)}" else "") + (if (o.level > 0) " · ${d.levels[o.level].name}" else ""),
                    style = H.Caption.copy(color = H.Ink), modifier = Modifier.weight(1f),
                )
                Text(money(d.price), style = H.Caption)
            }
        }
    }
}

@Composable
private fun OtherValue(onSend: (pay: Boolean, amount: Long, reason: String) -> Unit) {
    var pay by remember { mutableStateOf(true) }
    var amount by remember { mutableLongStateOf(0L) }
    var reason by remember { mutableStateOf("") }
    Column(Modifier.background(H.Sunken).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceChip("Pagar ao banco", pay, { pay = true })
            ChoiceChip("Receber do banco", !pay, { pay = false })
        }
        MoneyField("Valor", amount, { amount = it })
        TextInput("Motivo", reason, { reason = it.take(60) })
        SecondaryButton("Enviar pedido", { onSend(pay, amount, reason.ifBlank { if (pay) "Pagamento ao banco" else "Recebimento do banco" }) }, Modifier.fillMaxWidth(), enabled = amount > 0, gold = true)
    }
}

@Composable
private fun AuctionBox(g: GameScope, a: Auction) {
    val s = g.s
    val d = Rules.board(s).deed(a.deedId)
    var bid by remember { mutableLongStateOf(a.highestBid + 10) }
    Column(Modifier.fillMaxWidth().padding(bottom = 16.dp).background(H.Raised, RadiusMd).border(1.dp, H.Gold, RadiusMd).padding(16.dp)) {
        Overline("Leilão aberto", color = H.Gold)
        Text(d.name, style = H.Title)
        Text("Preço de tabela ${money(d.price)} · lance atual ${money(a.highestBid)}" + (a.highestBidderId?.let { " de ${s.nameOf(it)}" } ?: ""), style = H.Caption)
        VSpace(10.dp)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MoneyField("Seu lance", bid, { bid = it }, Modifier.weight(1f))
            SecondaryButton("Dar lance", { g.vm.dispatch(Action.Bid(bid)) }, gold = true)
        }
        if (g.me.isBanker) LinkButton("Encerrar leilão", onClick = { g.vm.dispatch(Action.CloseAuction) })
    }
}

@Composable
fun ApprovalsScreen(g: GameScope) {
    val s = g.s
    val pending = s.requests.filter { r ->
        r.status == RequestStatus.PENDING && (if (s.player(r.playerId).isBanker) r.playerId != g.myId else g.me.isBanker)
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Banco", onBack = { g.vm.back() }) { if (g.me.isBanker) Seal("Você é o banqueiro") }
        VSpace(24.dp)
        Text("Pedidos aguardando", style = H.Heading)
        Text("Confira na mesa antes de aprovar. Cada pedido aprovado aparece no extrato de todos.", style = H.Caption)
        VSpace(20.dp)
        if (pending.isEmpty()) EmptyNote("Nenhum pedido agora.")
        pending.forEachIndexed { i, r ->
            val p = s.player(r.playerId)
            val (label, v) = describe(s, r.playerId, r.op)
            Panel(Modifier.padding(bottom = 12.dp)) {
                Column(Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        ColorDot(H.PlayerColors[p.colorIndex % H.PlayerColors.size])
                        Text("  ${p.name}", style = H.Caption, modifier = Modifier.weight(1f))
                        v?.let { Text(com.herdade.app.ui.theme.signedMoney(it), style = H.Title.copy(color = if (it >= 0) H.Positive else H.Negative)) }
                    }
                    Text(label, style = H.Body.copy(fontWeight = FontWeight.Medium), modifier = Modifier.padding(top = 6.dp))
                    VSpace(14.dp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton("Recusar", { g.vm.dispatch(Action.DecideRequest(r.id, false)) }, Modifier.weight(1f))
                        if (i == 0) PrimaryButton("Aprovar", { g.vm.dispatch(Action.DecideRequest(r.id, true)) }, Modifier.weight(1f))
                        else SecondaryButton("Aprovar", { g.vm.dispatch(Action.DecideRequest(r.id, true)) }, Modifier.weight(1f), gold = true)
                    }
                }
            }
        }
        VSpace(24.dp)
    }
}

@Composable
fun BuildScreen(g: GameScope, initialDeedId: String?) {
    val s = g.s
    val board = Rules.board(s)
    val buildable = s.ownedBy(g.myId).map { board.deed(it.deedId) }.filter { it.kind == DeedKind.PROPERTY }
    val groups = buildable.map { it.groupId }.distinct()
    var deedId by remember { mutableStateOf(initialDeedId ?: buildable.firstOrNull { Rules.whyCannotBuild(s, g.myId, it.id) == null }?.id ?: buildable.firstOrNull()?.id) }
    var viaBuilder by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        TopBar("Construir", onBack = { g.vm.back() }) {
            val h = Rules.housesLeft(s); val ht = Rules.hotelsLeft(s)
            Text(if (h == null) "Estoque: sem limite" else "Estoque: $h casas · $ht hotéis", style = H.Caption.copy(fontSize = H.Caption.fontSize * 0.92f))
        }
        if (buildable.isEmpty()) { VSpace(24.dp); EmptyNote("Você ainda não tem propriedades."); return@Column }
        VSpace(16.dp)
        groups.forEach { gid ->
            val group = board.group(gid)
            val full = Rules.ownsFullGroup(s, g.myId, gid)
            Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Overline(group.name, Modifier.weight(1f))
                if (full) Seal("Grupo completo")
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                buildable.filter { it.groupId == gid }.forEach { d ->
                    val o = s.ownership(d.id)!!
                    ChoiceChip(d.name, deedId == d.id, { deedId = d.id }, Modifier.weight(1f), d.levels[o.level].name)
                }
            }
        }
        val d = deedId?.let { board.deed(it) } ?: return@Column
        val o = s.ownership(d.id) ?: return@Column
        VSpace(24.dp)
        Overline("Níveis de ${d.name}")
        VSpace(8.dp)
        Panel {
            d.levels.forEachIndexed { i, lvl ->
                val current = i == o.level
                val next = i == o.level + 1
                PanelRow(divider = i < d.levels.lastIndex, modifier = if (next) Modifier.background(H.GoldSoft) else Modifier) {
                    Box(
                        Modifier.size(22.dp).clip(CircleShape)
                            .then(
                                when {
                                    i <= o.level -> Modifier.background(H.Muted)
                                    next -> Modifier.border(1.dp, H.Gold, CircleShape)
                                    else -> Modifier.border(1.dp, H.LineStrong, CircleShape)
                                },
                            ),
                        contentAlignment = Alignment.Center,
                    ) { Text(if (i <= o.level) "✓" else "$i", style = H.Caption.copy(color = if (i <= o.level) H.OnGold else if (next) H.Gold else H.Muted)) }
                    Text(
                        lvl.name + when { current -> " · atual"; next -> " · próxima"; else -> "" },
                        style = H.Body.copy(color = if (next) H.Gold else if (i < o.level || current) H.Ink else H.Muted, fontWeight = if (next) FontWeight.SemiBold else FontWeight.Normal),
                        modifier = Modifier.weight(1f),
                    )
                    Text(money(lvl.rent), style = H.Amount.copy(color = if (i > o.level + 1) H.Muted else H.Ink))
                }
            }
        }
        Text("Aluguel em cada nível", style = H.Caption.copy(fontSize = H.Caption.fontSize * 0.92f), modifier = Modifier.fillMaxWidth().padding(top = 6.dp))
        val why = Rules.whyCannotBuild(s, g.myId, d.id)
        val nextLevel = d.levels.getOrNull(o.level + 1)
        VSpace(16.dp)
        if (nextLevel != null) {
            KeyValue("Custo da obra", money(nextLevel.buildCost))
            VSpace(8.dp)
            KeyValue("Seu saldo depois", money(g.me.balance - nextLevel.buildCost), strong = true)
            VSpace(12.dp)
            Row(
                Modifier.fillMaxWidth().clickable(role = Role.Checkbox) { viaBuilder = !viaBuilder },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Caí na casa Construtora", style = H.Caption.copy(color = H.Ink), modifier = Modifier.weight(1f))
                androidx.compose.material3.Checkbox(checked = viaBuilder, onCheckedChange = { viaBuilder = it })
            }
        }
        VSpace(20.dp)
        if (why != null) Text(why, style = H.Caption.copy(color = H.Negative), modifier = Modifier.padding(bottom = 12.dp))
        PrimaryButton(
            nextLevel?.let { "Construir ${it.name.lowercase()} · ${money(it.buildCost)}" } ?: "Nível máximo",
            enabled = why == null,
            onClick = { g.vm.dispatch(Action.RequestBank(BankOp.Build(d.id, viaBuilder))); g.vm.toast("Pedido enviado ao banqueiro") },
        )
        Text("O banqueiro aprova antes de a obra valer.", style = H.Caption, modifier = Modifier.fillMaxWidth().padding(top = 10.dp))
        VSpace(24.dp)
    }
}
