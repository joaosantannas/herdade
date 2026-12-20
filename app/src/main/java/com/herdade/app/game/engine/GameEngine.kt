package com.herdade.app.game.engine

import com.herdade.app.game.model.*

/**
 * O motor de regras. Função pura: recebe o estado, quem age e a ação, devolve o novo estado
 * ou lança [GameError] com uma mensagem pronta para mostrar ao jogador.
 * Só o cofre central (celular do banqueiro) chama [reduce]; os outros celulares só exibem o estado.
 */
object GameEngine {

    fun newGame(id: String, tableCode: String, config: GameConfig): GameState =
        GameState(id = id, tableCode = tableCode, config = config)

    fun reduce(state: GameState, actorId: String, action: Action, now: Long): GameState {
        val s = when (action) {
            is Action.Join -> join(state, actorId, action.name)
            else -> {
                if (action !is Action.UpdateConfig && action !is Action.Start) requirePlaying(state)
                val actor = state.playerOrNull(actorId) ?: throw GameError("Jogador fora da mesa")
                if (actor.bankrupt) throw GameError("Você já saiu da partida")
                Ctx(state, actorId, now).apply(action)
            }
        }
        return s.copy(version = state.version + 1)
    }

    private fun requirePlaying(s: GameState) {
        if (s.phase != Phase.PLAYING) throw GameError("A partida não está em andamento")
    }

    private fun join(s: GameState, playerId: String, name: String): GameState {
        val existing = s.playerOrNull(playerId)
        if (existing != null) return s.copy(players = s.players.map { if (it.id == playerId) it.copy(connected = true) else it })
        if (s.phase != Phase.LOBBY) throw GameError("A partida já começou")
        if (s.players.size >= s.config.maxPlayers) throw GameError("A mesa está cheia")
        val clean = name.trim().ifEmpty { "Jogador ${s.players.size + 1}" }.take(16)
        val player = Player(id = playerId, name = clean, colorIndex = s.players.size, isBanker = s.players.isEmpty())
        return s.copy(players = s.players + player)
    }

    /** Contexto de uma ação: guarda o estado enquanto as regras o transformam. */
    private class Ctx(var s: GameState, val actorId: String, val now: Long) {
        val board get() = Rules.board(s)
        val actor get() = s.player(actorId)

        fun apply(a: Action): GameState {
            when (a) {
                is Action.Join -> Unit
                is Action.UpdateConfig -> updateConfig(a.config)
                Action.Start -> start()
                Action.EndTurn -> endTurn()
                Action.EndGame -> endGame()
                is Action.CreateCharge -> createCharge(a)
                is Action.AssignChargePayer -> assignPayer(a.chargeId, a.payerId)
                is Action.PayCharge -> payCharge(a.chargeId, a.viaNfc)
                is Action.RejectCharge -> closeCharge(a.chargeId, ChargeStatus.REJECTED, byPayer = true)
                is Action.CancelCharge -> closeCharge(a.chargeId, ChargeStatus.CANCELLED, byPayer = false)
                is Action.RequestBank -> requestBank(a.op)
                is Action.DecideRequest -> decide(a.requestId, a.approve)
                is Action.Propose -> propose(a)
                is Action.RespondProposal -> respond(a)
                is Action.CancelProposal -> cancelProposal(a.proposalId)
                is Action.UseCompraLivre -> useCompraLivre(a.deedId)
                is Action.GoToJail -> goToJail(actorId, a.reason)
                Action.LeaveJailByDoubles -> leaveJail("tirou uma dupla")
                Action.JailAttemptFailed -> jailAttemptFailed()
                Action.UseHabeasCorpus -> useHabeasCorpus()
                Action.PayDebts -> payDebts(actorId)
                is Action.ProposePromissory -> proposePromissory(a)
                is Action.RespondPromissory -> respondPromissory(a)
                is Action.PayPromissory -> payPromissory(a.promissoryId)
                is Action.StartAuction -> startAuction(a.deedId)
                is Action.Bid -> bid(a.amount)
                Action.CloseAuction -> closeAuction()
            }
            return s
        }

        // ---------- utilidades ----------

        fun newId(prefix: String): String {
            val n = s.idSeq + 1
            s = s.copy(idSeq = n)
            return "$prefix$n"
        }

        fun requireBanker() {
            if (!actor.isBanker) throw GameError("Só o banqueiro pode fazer isso")
        }

        fun updatePlayer(id: String, f: (Player) -> Player) {
            s = s.copy(players = s.players.map { if (it.id == id) f(it) else it })
        }

        fun setOwnership(o: Ownership?, deedId: String) {
            val rest = s.ownerships.filter { it.deedId != deedId }
            s = s.copy(ownerships = if (o == null) rest else rest + o)
        }

        fun log(from: String?, to: String?, amount: Money, kind: TxnKind, desc: String, viaNfc: Boolean = false) {
            val t = Txn(newId("t"), s.round, now, from, to, amount, kind, desc, viaNfc)
            s = s.copy(txns = (s.txns + t).takeLast(400))
        }

        fun credit(id: String, amount: Money) {
            if (id != BANK_ID) updatePlayer(id) { it.copy(balance = it.balance + amount) }
        }

        /**
         * Move dinheiro. Se quem paga não tiver saldo, a dívida inteira vai para a Recuperação judicial
         * em vez de falhar, e nada é debitado agora.
         * @return true se pagou na hora.
         */
        fun pay(from: String, to: String, amount: Money, kind: TxnKind, desc: String, viaNfc: Boolean = false): Boolean {
            if (amount <= 0) return true
            if (from == BANK_ID) {
                credit(to, amount); log(from, to, amount, kind, desc, viaNfc); return true
            }
            val payer = s.player(from)
            if (payer.balance >= amount) {
                updatePlayer(from) { it.copy(balance = it.balance - amount) }
                credit(to, amount)
                log(from, to, amount, kind, desc, viaNfc)
                return true
            }
            addDebt(from, Debt(to, amount, desc))
            return false
        }

        /** Para operações que exigem dinheiro em mãos (comprar, construir): falha se não houver saldo. */
        fun payNow(from: String, to: String, amount: Money, kind: TxnKind, desc: String) {
            if (from != BANK_ID && s.player(from).balance < amount) throw GameError("Saldo insuficiente")
            pay(from, to, amount, kind, desc)
        }

        fun addDebt(playerId: String, debt: Debt) {
            updatePlayer(playerId) { p ->
                val r = p.recovery
                val turnEnds = if (s.turnPlayerId == playerId) 2 else 1
                p.copy(recovery = if (r == null) Recovery(listOf(debt), turnEnds) else r.copy(debts = r.debts + debt))
            }
        }

        // ---------- mesa e vez ----------

        fun updateConfig(c: GameConfig) {
            requireBanker()
            if (s.phase != Phase.LOBBY) throw GameError("As regras só mudam antes de começar")
            s = s.copy(config = c)
        }

        fun start() {
            requireBanker()
            if (s.phase != Phase.LOBBY) throw GameError("A partida já começou")
            if (s.players.size < 2) throw GameError("São precisos pelo menos 2 jogadores")
            val money = s.config.startMoney
            s = s.copy(
                phase = Phase.PLAYING,
                players = s.players.map { it.copy(balance = money) },
                turnPlayerId = s.players.first().id,
            )
            s.players.forEach { log(BANK_ID, it.id, money, TxnKind.OTHER, "Saldo inicial") }
        }

        fun endTurn() {
            val current = s.turnPlayerId
            if (current != actorId && !actor.isBanker) throw GameError("Não é a sua vez")
            val who = current ?: actorId
            // Prazo da Recuperação judicial conta em fins de vez do devedor.
            s.player(who).recovery?.let { r ->
                val left = r.turnEndsLeft - 1
                if (left <= 0) bankrupt(who) else updatePlayer(who) { it.copy(recovery = r.copy(turnEndsLeft = left)) }
            }
            if (s.phase != Phase.PLAYING) return
            val order = s.players
            val idx = order.indexOfFirst { it.id == who }
            var next = idx
            var wrapped = false
            do {
                next = (next + 1) % order.size
                if (next == 0) wrapped = true
            } while (order[next].bankrupt && next != idx)
            s = s.copy(turnPlayerId = order[next].id, round = if (wrapped) s.round + 1 else s.round)
            if (wrapped) duePromissories()
        }

        fun duePromissories() {
            s.promissories.filter { it.status == PromissoryStatus.ACTIVE && it.dueRound < s.round }.forEach { p ->
                s = s.copy(promissories = s.promissories.map { if (it.id == p.id) it.copy(status = PromissoryStatus.PAID) else it })
                if (!s.player(p.debtorId).bankrupt) {
                    pay(p.debtorId, p.creditorId, p.amount, TxnKind.PROMISSORY, "Promissória vencida")
                }
            }
        }

        fun endGame() {
            requireBanker()
            finish(byBanker = true)
        }

        fun finish(byBanker: Boolean) {
            val winner = Rules.ranking(s).firstOrNull { !it.first.bankrupt }?.first
            s = s.copy(phase = Phase.ENDED, winnerId = winner?.id, endedByBanker = byBanker)
        }

        fun bankrupt(playerId: String) {
            val p = s.player(playerId)
            val creditor = p.recovery?.debts?.firstOrNull()?.creditorId?.takeIf { it != BANK_ID && !s.player(it).bankrupt }
            // Imóveis vão para o credor (sem construções) ou voltam ao banco.
            s.ownedBy(playerId).forEach { o ->
                setOwnership(if (creditor != null) o.copy(ownerId = creditor, level = 0) else null, o.deedId)
            }
            if (p.balance > 0) {
                val to = creditor ?: BANK_ID
                credit(to, p.balance)
                log(playerId, to, p.balance, TxnKind.BANKRUPTCY, "Saldo transferido na falência")
            }
            updatePlayer(playerId) {
                it.copy(balance = 0, bankrupt = true, bankruptRound = s.round, recovery = null, jail = null, habeasCorpus = 0, compraLivre = 0)
            }
            s = s.copy(
                charges = s.charges.map { if (it.status == ChargeStatus.OPEN && (it.payerId == playerId || it.receiverId == playerId)) it.copy(status = ChargeStatus.CANCELLED) else it },
                proposals = s.proposals.map { if (it.status == ProposalStatus.OPEN && (it.fromId == playerId || it.toId == playerId)) it.copy(status = ProposalStatus.CANCELLED) else it },
            )
            log(playerId, null, 0, TxnKind.BANKRUPTCY, "Falência decretada")
            if (s.activePlayers.size <= 1) finish(byBanker = false)
        }

        // ---------- cobranças ----------

        fun createCharge(a: Action.CreateCharge) {
            if (a.amount <= 0) throw GameError("Informe um valor")
            if (a.payerId == actorId) throw GameError("Você não pode cobrar de si mesmo")
            a.payerId?.let { if (s.player(it).bankrupt) throw GameError("Jogador fora da partida") }
            val c = Charge(newId("c"), actorId, a.amount, a.reason, a.deedId, a.payerId, createdAt = now)
            s = s.copy(charges = (s.charges + c).takeLast(100))
        }

        fun charge(id: String): Charge = s.charges.firstOrNull { it.id == id } ?: throw GameError("Cobrança não encontrada")

        fun assignPayer(chargeId: String, payerId: String) {
            val c = charge(chargeId)
            if (c.receiverId != actorId && payerId != actorId) throw GameError("Cobrança de outro jogador")
            if (payerId == c.receiverId) throw GameError("Você não pode cobrar de si mesmo")
            if (c.status != ChargeStatus.OPEN) throw GameError("Cobrança encerrada")
            s = s.copy(charges = s.charges.map { if (it.id == chargeId) it.copy(payerId = payerId) else it })
        }

        fun payCharge(chargeId: String, viaNfc: Boolean) {
            val c = charge(chargeId)
            if (c.status != ChargeStatus.OPEN) throw GameError("Esta cobrança já foi encerrada")
            if (c.payerId != null && c.payerId != actorId) throw GameError("Esta cobrança é para outro jogador")
            if (c.receiverId == actorId) throw GameError("Você não pode pagar a si mesmo")
            s = s.copy(charges = s.charges.map { if (it.id == chargeId) it.copy(payerId = actorId, status = ChargeStatus.PAID) else it })
            val desc = c.reason + (c.deedId?.let { " · " + board.deed(it).name } ?: "")
            pay(actorId, c.receiverId, c.amount, if (c.deedId != null) TxnKind.RENT else TxnKind.TRANSFER, desc, viaNfc)
        }

        fun closeCharge(chargeId: String, status: ChargeStatus, byPayer: Boolean) {
            val c = charge(chargeId)
            if (c.status != ChargeStatus.OPEN) throw GameError("Cobrança encerrada")
            val allowed = if (byPayer) c.payerId == actorId || c.payerId == null else c.receiverId == actorId
            if (!allowed) throw GameError("Cobrança de outro jogador")
            s = s.copy(charges = s.charges.map { if (it.id == chargeId) it.copy(status = status) else it })
        }

        // ---------- banco ----------

        fun requestBank(op: BankOp) {
            validateOp(actorId, op)
            val r = BankRequest(newId("r"), actorId, op, now)
            s = s.copy(requests = (s.requests + r).takeLast(200))
        }

        fun decide(requestId: String, approve: Boolean) {
            val r = s.requests.firstOrNull { it.id == requestId } ?: throw GameError("Pedido não encontrado")
            if (r.status != RequestStatus.PENDING) throw GameError("Este pedido já foi decidido")
            val requester = s.player(r.playerId)
            // Pedidos do banqueiro são aprovados por outro jogador; os demais, pelo banqueiro.
            val canDecide = if (requester.isBanker) actorId != requester.id else actor.isBanker
            if (!canDecide) throw GameError(if (requester.isBanker) "Outro jogador precisa aprovar" else "Só o banqueiro aprova pedidos")
            if (approve) {
                if (requester.bankrupt) throw GameError("Jogador fora da partida")
                validateOp(r.playerId, r.op)
                execute(r.playerId, r.op)
            }
            s = s.copy(requests = s.requests.map {
                if (it.id == requestId) it.copy(status = if (approve) RequestStatus.APPROVED else RequestStatus.REJECTED, decidedBy = actorId) else it
            })
        }

        fun owned(playerId: String, deedId: String): Ownership =
            s.ownership(deedId)?.takeIf { it.ownerId == playerId } ?: throw GameError("Esta propriedade não é sua")

        fun validateOp(playerId: String, op: BankOp) {
            val p = s.player(playerId)
            val cfg = s.config
            when (op) {
                BankOp.Salary -> Unit
                is BankOp.Card -> {
                    val card = board.cards.firstOrNull { it.number == op.number } ?: throw GameError("Carta não encontrada")
                    if (card.effect is CardEffect.EvenOdd && op.evenDice == null) throw GameError("Informe se a soma dos dados foi par ou ímpar")
                }
                is BankOp.BuyProperty -> {
                    if (s.ownership(op.deedId) != null) throw GameError("Esta propriedade já tem dono")
                    if (s.auction?.deedId == op.deedId) throw GameError("Esta propriedade está em leilão")
                    if (p.balance < board.deed(op.deedId).price) throw GameError("Saldo insuficiente")
                }
                is BankOp.Build -> Rules.whyCannotBuild(s, playerId, op.deedId)?.let { throw GameError(it) }
                is BankOp.SellBuilding -> {
                    val o = owned(playerId, op.deedId)
                    if (o.level == 0) throw GameError("Não há construção para vender")
                }
                is BankOp.Mortgage -> {
                    if (!cfg.mortgageEnabled) throw GameError("Hipoteca desligada nesta partida")
                    val o = owned(playerId, op.deedId)
                    if (o.mortgaged) throw GameError("Já está hipotecada")
                    if (o.level > 0) throw GameError("Venda as construções antes de hipotecar")
                }
                is BankOp.Unmortgage -> {
                    val o = owned(playerId, op.deedId)
                    if (!o.mortgaged) throw GameError("Não está hipotecada")
                    if (p.balance < Rules.mortgagePayoff(s, board.deed(op.deedId))) throw GameError("Saldo insuficiente")
                }
                BankOp.Bail -> {
                    val j = p.jail ?: throw GameError("Você não está na Detenção")
                    if (j.failedAttempts < cfg.maxJailRounds) throw GameError("A fiança só vale depois da ${cfg.maxJailRounds}ª tentativa")
                }
                is BankOp.PayBank -> if (op.amount <= 0) throw GameError("Informe um valor")
                is BankOp.ReceiveFromBank -> if (op.amount <= 0) throw GameError("Informe um valor")
            }
        }

        fun execute(playerId: String, op: BankOp) {
            val cfg = s.config
            when (op) {
                BankOp.Salary -> pay(BANK_ID, playerId, cfg.salary, TxnKind.SALARY, "Pró-labore")
                is BankOp.Card -> applyCard(playerId, board.card(op.number), op.evenDice)
                is BankOp.BuyProperty -> {
                    val d = board.deed(op.deedId)
                    payNow(playerId, BANK_ID, d.price, TxnKind.BUY, "Adquiriu ${d.name}" + if (op.viaFreeBuySpace) " · Compra livre" else "")
                    setOwnership(Ownership(d.id, playerId), d.id)
                }
                is BankOp.Build -> {
                    val d = board.deed(op.deedId)
                    val o = s.ownership(d.id)!!
                    val next = d.levels[o.level + 1]
                    payNow(playerId, BANK_ID, next.buildCost, TxnKind.BUILD, "${next.name} em ${d.name}" + if (op.viaBuilderSpace) " · Construtora" else "")
                    setOwnership(o.copy(level = o.level + 1), d.id)
                }
                is BankOp.SellBuilding -> {
                    val d = board.deed(op.deedId)
                    val o = s.ownership(d.id)!!
                    val refund = d.levels[o.level].buildCost * cfg.buildingBuybackPct / 100
                    setOwnership(o.copy(level = o.level - 1), d.id)
                    pay(BANK_ID, playerId, refund, TxnKind.SELL_BUILDING, "Vendeu ${d.levels[o.level].name} de ${d.name}")
                }
                is BankOp.Mortgage -> {
                    val d = board.deed(op.deedId)
                    setOwnership(s.ownership(d.id)!!.copy(mortgaged = true), d.id)
                    pay(BANK_ID, playerId, Rules.mortgageReceive(s, d), TxnKind.MORTGAGE, "Hipoteca de ${d.name}")
                }
                is BankOp.Unmortgage -> {
                    val d = board.deed(op.deedId)
                    payNow(playerId, BANK_ID, Rules.mortgagePayoff(s, d), TxnKind.UNMORTGAGE, "Quitou a hipoteca de ${d.name}")
                    setOwnership(s.ownership(d.id)!!.copy(mortgaged = false), d.id)
                }
                BankOp.Bail -> {
                    pay(playerId, BANK_ID, cfg.bail, TxnKind.BAIL, "Fiança da Detenção")
                    updatePlayer(playerId) { it.copy(jail = null) }
                }
                is BankOp.PayBank -> pay(playerId, BANK_ID, op.amount, TxnKind.OTHER, op.reason)
                is BankOp.ReceiveFromBank -> pay(BANK_ID, playerId, op.amount, TxnKind.OTHER, op.reason)
            }
        }

        fun applyCard(playerId: String, card: LuckCard, evenDice: Boolean?) {
            val label = when (card.kind) {
                CardKind.SORTE -> "Sorte"; CardKind.REVES -> "Revés"; CardKind.SORTE_OU_REVES -> "Sorte ou Revés"
            } + " nº ${card.number}"
            when (val e = card.effect) {
                is CardEffect.Receive -> pay(BANK_ID, playerId, e.amount, TxnKind.CARD, label)
                is CardEffect.Pay -> pay(playerId, BANK_ID, e.amount, TxnKind.CARD, label)
                is CardEffect.ReceiveFromEach -> s.activePlayers.filter { it.id != playerId }.forEach {
                    pay(it.id, playerId, e.amount, TxnKind.CARD, label)
                }
                is CardEffect.GoToStartAndReceive -> pay(BANK_ID, playerId, e.amount, TxnKind.CARD, "$label · foi ao Início")
                is CardEffect.EvenOdd ->
                    if (evenDice == true) pay(BANK_ID, playerId, e.amount, TxnKind.CARD, "$label · par")
                    else pay(playerId, BANK_ID, e.amount, TxnKind.CARD, "$label · ímpar")
                CardEffect.GoToJail -> goToJail(playerId, label)
                CardEffect.HabeasCorpus -> {
                    updatePlayer(playerId) { it.copy(habeasCorpus = it.habeasCorpus + 1) }
                    log(BANK_ID, playerId, 0, TxnKind.CARD, "$label · Habeas Corpus")
                }
                CardEffect.CompraLivre -> {
                    updatePlayer(playerId) { it.copy(compraLivre = it.compraLivre + 1) }
                    log(BANK_ID, playerId, 0, TxnKind.CARD, "$label · Compra livre")
                }
                CardEffect.RollAgain -> log(null, playerId, 0, TxnKind.CARD, "$label · jogue de novo")
            }
        }

        // ---------- negociação ----------

        fun checkOffer(ownerId: String, offer: Offer) {
            val p = s.player(ownerId)
            if (offer.cash < 0 || offer.habeasCorpus < 0) throw GameError("Valores inválidos")
            if (offer.cash > p.balance) throw GameError("${p.name} não tem esse saldo")
            if (offer.habeasCorpus > p.habeasCorpus) throw GameError("${p.name} não tem esse cartão")
            offer.deedIds.forEach { id ->
                val o = s.ownership(id)?.takeIf { it.ownerId == ownerId }
                    ?: throw GameError("${board.deed(id).name} não pertence a ${p.name}")
                if (o.level > 0) throw GameError("Venda as construções de ${board.deed(id).name} antes de negociar")
            }
        }

        fun propose(a: Action.Propose) {
            if (a.toId == actorId) throw GameError("Escolha outro jogador")
            if (s.player(a.toId).bankrupt) throw GameError("Jogador fora da partida")
            if (a.give.isEmpty && a.take.isEmpty) throw GameError("A proposta está vazia")
            checkOffer(actorId, a.give)
            checkOffer(a.toId, a.take)
            a.counterOf?.let { old ->
                val p = s.proposals.firstOrNull { it.id == old } ?: throw GameError("Proposta não encontrada")
                if (p.toId != actorId || p.status != ProposalStatus.OPEN) throw GameError("Não dá para contrapropor")
                s = s.copy(proposals = s.proposals.map { if (it.id == old) it.copy(status = ProposalStatus.REJECTED) else it })
            }
            val p = Proposal(
                newId("p"), actorId, a.toId, a.give, a.take, createdAt = now,
                counterOf = a.counterOf, proposerMortgageChoices = a.mortgageChoices,
            )
            s = s.copy(proposals = (s.proposals + p).takeLast(100))
        }

        fun respond(a: Action.RespondProposal) {
            val p = s.proposals.firstOrNull { it.id == a.proposalId } ?: throw GameError("Proposta não encontrada")
            if (p.toId != actorId) throw GameError("Esta proposta não é para você")
            if (p.status != ProposalStatus.OPEN) throw GameError("Esta proposta já foi encerrada")
            if (!a.accept) {
                s = s.copy(proposals = s.proposals.map { if (it.id == p.id) it.copy(status = ProposalStatus.REJECTED) else it })
                return
            }
            checkOffer(p.fromId, p.give)
            checkOffer(p.toId, p.take)
            val dealCash = p.give.cash + p.take.cash
            fun move(from: String, to: String, offer: Offer, choices: Map<String, MortgageChoice>) {
                if (offer.cash > 0) pay(from, to, offer.cash, TxnKind.DEAL, "Negócio com ${s.nameOf(if (from == p.fromId) p.toId else p.fromId)}")
                if (offer.habeasCorpus > 0) {
                    updatePlayer(from) { it.copy(habeasCorpus = it.habeasCorpus - offer.habeasCorpus) }
                    updatePlayer(to) { it.copy(habeasCorpus = it.habeasCorpus + offer.habeasCorpus) }
                }
                offer.deedIds.forEach { id ->
                    val o = s.ownership(id)!!
                    val d = board.deed(id)
                    setOwnership(o.copy(ownerId = to), id)
                    if (o.mortgaged) {
                        when (choices[id] ?: MortgageChoice.KEEP) {
                            MortgageChoice.KEEP -> {
                                val base = if (dealCash > 0) dealCash else d.price
                                val fee = base * s.config.keepMortgageFeePermille / 1000
                                pay(to, BANK_ID, fee, TxnKind.MORTGAGE, "Taxa para manter a hipoteca de ${d.name}")
                            }
                            MortgageChoice.PAY_OFF -> {
                                pay(to, BANK_ID, Rules.mortgagePayoff(s, d), TxnKind.UNMORTGAGE, "Quitou a hipoteca de ${d.name}")
                                setOwnership(s.ownership(id)!!.copy(mortgaged = false), id)
                            }
                        }
                    }
                }
            }
            // Quem propôs recebe "take" com as escolhas de hipoteca que fez; quem aceita recebe "give".
            move(p.fromId, p.toId, p.give, a.mortgageChoices)
            move(p.toId, p.fromId, p.take, p.proposerMortgageChoices)
            s = s.copy(proposals = s.proposals.map { if (it.id == p.id) it.copy(status = ProposalStatus.ACCEPTED) else it })
            log(p.fromId, p.toId, 0, TxnKind.DEAL, "${s.nameOf(p.fromId)} e ${s.nameOf(p.toId)} fecharam negócio")
        }

        fun cancelProposal(id: String) {
            val p = s.proposals.firstOrNull { it.id == id } ?: throw GameError("Proposta não encontrada")
            if (p.fromId != actorId) throw GameError("Só quem propôs pode cancelar")
            if (p.status != ProposalStatus.OPEN) throw GameError("Esta proposta já foi encerrada")
            s = s.copy(proposals = s.proposals.map { if (it.id == id) it.copy(status = ProposalStatus.CANCELLED) else it })
        }

        fun useCompraLivre(deedId: String) {
            if (actor.compraLivre <= 0) throw GameError("Você não tem o cartão Compra livre")
            val o = s.ownership(deedId) ?: throw GameError("Use em uma propriedade com dono; terreno livre se compra no banco")
            if (o.ownerId == actorId) throw GameError("Esta propriedade já é sua")
            if (o.level > 0) throw GameError("Só vale para propriedade sem construções")
            val d = board.deed(deedId)
            payNow(actorId, o.ownerId, d.price, TxnKind.BUY, "Compra livre de ${d.name}")
            setOwnership(o.copy(ownerId = actorId), deedId)
            updatePlayer(actorId) { it.copy(compraLivre = it.compraLivre - 1) }
        }

        // ---------- detenção ----------

        fun goToJail(playerId: String, reason: String) {
            if (s.player(playerId).jail != null) throw GameError("Já está na Detenção")
            updatePlayer(playerId) { it.copy(jail = JailState()) }
            log(null, playerId, 0, TxnKind.OTHER, "Foi para a Detenção · $reason")
        }

        fun leaveJail(reason: String) {
            if (actor.jail == null) throw GameError("Você não está na Detenção")
            updatePlayer(actorId) { it.copy(jail = null) }
            log(null, actorId, 0, TxnKind.OTHER, "Saiu da Detenção · $reason")
        }

        fun jailAttemptFailed() {
            val j = actor.jail ?: throw GameError("Você não está na Detenção")
            val n = (j.failedAttempts + 1).coerceAtMost(s.config.maxJailRounds)
            updatePlayer(actorId) { it.copy(jail = j.copy(failedAttempts = n)) }
        }

        fun useHabeasCorpus() {
            if (actor.habeasCorpus <= 0) throw GameError("Você não tem Habeas Corpus")
            if (actor.jail == null) throw GameError("Você não está na Detenção")
            updatePlayer(actorId) { it.copy(habeasCorpus = it.habeasCorpus - 1) }
            leaveJail("Habeas Corpus")
        }

        // ---------- recuperação judicial ----------

        fun payDebts(playerId: String) {
            val r = s.player(playerId).recovery ?: throw GameError("Não há dívidas")
            val remaining = mutableListOf<Debt>()
            for (d in r.debts) {
                if (remaining.isEmpty() && s.player(playerId).balance >= d.amount) {
                    updatePlayer(playerId) { it.copy(balance = it.balance - d.amount) }
                    credit(d.creditorId, d.amount)
                    log(playerId, d.creditorId, d.amount, TxnKind.TRANSFER, "Dívida quitada · ${d.reason}")
                } else remaining += d
            }
            if (remaining.size == r.debts.size) throw GameError("Saldo insuficiente para a próxima dívida")
            updatePlayer(playerId) { it.copy(recovery = if (remaining.isEmpty()) null else r.copy(debts = remaining)) }
            if (remaining.isEmpty()) log(null, playerId, 0, TxnKind.OTHER, "Recuperação concluída")
        }

        fun proposePromissory(a: Action.ProposePromissory) {
            val r = actor.recovery ?: throw GameError("Promissória só vale na Recuperação judicial")
            val owed = r.debts.filter { it.creditorId == a.creditorId }.sumOf { it.amount }
            if (a.creditorId == BANK_ID) throw GameError("O banco não aceita promissória")
            if (owed <= 0) throw GameError("Você não deve a este jogador")
            if (a.amount <= 0 || a.amount > owed) throw GameError("O valor deve ser de até ${owed}")
            if (a.dueRound <= s.round) throw GameError("O prazo deve ser uma rodada futura")
            val p = Promissory(newId("n"), actorId, a.creditorId, a.amount, a.dueRound)
            s = s.copy(promissories = s.promissories + p)
        }

        fun respondPromissory(a: Action.RespondPromissory) {
            val p = s.promissories.firstOrNull { it.id == a.promissoryId } ?: throw GameError("Promissória não encontrada")
            if (p.creditorId != actorId) throw GameError("Só o credor responde")
            if (p.status != PromissoryStatus.PROPOSED) throw GameError("Já respondida")
            if (!a.accept) {
                s = s.copy(promissories = s.promissories.map { if (it.id == p.id) it.copy(status = PromissoryStatus.REJECTED) else it })
                return
            }
            // A promissória substitui a parte da dívida com este credor.
            val r = s.player(p.debtorId).recovery
            if (r != null) {
                var left = p.amount
                val debts = r.debts.mapNotNull { d ->
                    if (d.creditorId != p.creditorId || left == 0L) d
                    else {
                        val cut = minOf(left, d.amount); left -= cut
                        if (d.amount - cut > 0) d.copy(amount = d.amount - cut) else null
                    }
                }
                updatePlayer(p.debtorId) { it.copy(recovery = if (debts.isEmpty()) null else r.copy(debts = debts)) }
            }
            s = s.copy(promissories = s.promissories.map { if (it.id == p.id) it.copy(status = PromissoryStatus.ACTIVE) else it })
            log(p.debtorId, p.creditorId, 0, TxnKind.PROMISSORY, "Promissória de ${p.amount} aceita, vence na rodada ${p.dueRound}")
        }

        fun payPromissory(id: String) {
            val p = s.promissories.firstOrNull { it.id == id } ?: throw GameError("Promissória não encontrada")
            if (p.debtorId != actorId || p.status != PromissoryStatus.ACTIVE) throw GameError("Promissória indisponível")
            payNow(actorId, p.creditorId, p.amount, TxnKind.PROMISSORY, "Promissória paga")
            s = s.copy(promissories = s.promissories.map { if (it.id == id) it.copy(status = PromissoryStatus.PAID) else it })
        }

        // ---------- leilão ----------

        fun startAuction(deedId: String) {
            requireBanker()
            if (!s.config.auctionEnabled) throw GameError("Leilão desligado nesta partida")
            if (s.auction != null) throw GameError("Já há um leilão aberto")
            if (s.ownership(deedId) != null) throw GameError("Esta propriedade já tem dono")
            s = s.copy(auction = Auction(deedId))
        }

        fun bid(amount: Money) {
            val a = s.auction ?: throw GameError("Não há leilão aberto")
            if (amount <= a.highestBid) throw GameError("O lance precisa superar ${a.highestBid}")
            if (amount > actor.balance) throw GameError("Saldo insuficiente")
            s = s.copy(auction = a.copy(highestBid = amount, highestBidderId = actorId))
        }

        fun closeAuction() {
            requireBanker()
            val a = s.auction ?: throw GameError("Não há leilão aberto")
            s = s.copy(auction = null)
            val winner = a.highestBidderId ?: return
            val d = board.deed(a.deedId)
            payNow(winner, BANK_ID, a.highestBid, TxnKind.BUY, "Arrematou ${d.name} em leilão")
            setOwnership(Ownership(d.id, winner), d.id)
        }
    }
}
