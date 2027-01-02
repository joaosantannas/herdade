// Só na versão de demonstração (VITE_DEMO=1): três jogadores simulados na mesa de teste,
// para ver cobrança, pagamento e negociação sem chamar ninguém. Não entra no site normal.
import { activePlayers, ownership } from '../game/model'
import * as R from '../game/rules'
import { type ClientSession, HostSession } from '../net/session'

const BOTS = [['demo-ana', 'Ana'], ['demo-bruno', 'Bruno'], ['demo-carla', 'Carla']] as const
const isBot = (id?: string | null) => !!id && id.startsWith('demo-')

export function startDemo(ses: HostSession | ClientSession): (() => void) | null {
  if (!(ses instanceof HostSession) || !ses.state?.config.sandbox) return null
  const buy = (who: string, deedId: string) => {
    if (ses.actAs(who, { t: 'requestBank', op: { t: 'buy', deedId, viaFreeBuySpace: false } })) return
    const r = ses.state!.requests.find((x) => x.status === 'PENDING' && x.playerId === who)
    if (r) ses.actAs(ses.myId, { t: 'decideRequest', requestId: r.id, approve: true })
  }
  if (ses.state.phase === 'LOBBY') {
    BOTS.forEach(([id, name]) => ses.actAs(id, { t: 'join', name }))
    ses.actAs(ses.myId, { t: 'start' })
    const d = R.board(ses.state).deeds.filter((x) => x.kind === 'PROPERTY').sort((a, b) => a.position - b.position)
    ;[2, 7, 12].forEach((i) => d[i] && buy(ses.myId, d[i].id))
    ;[[0, 4], [1, 9], [0, 15], [2, 6]].forEach(([b, i]) => d[i] && buy(BOTS[b][0], d[i].id))
  }
  let timer: ReturnType<typeof setTimeout> | null = null
  let charged = false
  const step = () => {
    timer = null
    const s = ses.state
    if (!s || s.phase !== 'PLAYING') return
    const due = s.charges.find((c) => c.status === 'OPEN' && isBot(c.payerId))
    if (due) { if (ses.actAs(due.payerId!, { t: 'payCharge', chargeId: due.id })) ses.actAs(due.payerId!, { t: 'rejectCharge', chargeId: due.id }); return }
    const offer = s.proposals.find((p) => p.status === 'OPEN' && isBot(p.toId))
    if (offer) { ses.actAs(offer.toId, { t: 'respondProposal', proposalId: offer.id, accept: true, mortgageChoices: {} }); return }
    if (s.auction && isBot(s.auction.turn)) {
      const a = s.auction
      const price = a.deedId ? R.deed(s, a.deedId).price : 0
      const bid = Math.max(a.highestBid + 10_000, a.minBid ?? 0)
      if (bid < price * 0.8 && !ses.actAs(a.turn!, { t: 'bid', amount: bid })) return
      ses.actAs(a.turn!, { t: 'passAuction' }); return
    }
    const turn = s.turnPlayerId
    if (!isBot(turn) || s.charges.some((c) => c.status === 'OPEN')) return
    if (!charged) {
      const mine = s.ownerships.find((o) => o.ownerId === turn && !o.mortgaged)
      charged = true
      if (mine && !ses.actAs(turn!, { t: 'createCharge', amount: R.rent(s, mine.deedId), reason: 'Aluguel', deedId: mine.deedId, payerId: ses.myId, via: 'mesa' })) return
    }
    charged = turn !== BOTS[BOTS.length - 1][0] && charged
    const free = R.board(s).deeds.find((d) => !ownership(s, d.id) && d.position % activePlayers(s).length === 1)
    if (free && Math.random() < 0.5) buy(turn!, free.id)
    ses.actAs(turn!, { t: 'endTurn' })
  }
  const plan = () => { if (!timer) timer = setTimeout(step, 1500) }
  const off = ses.subscribe(plan)
  plan()
  return () => { off(); if (timer) clearTimeout(timer) }
}
