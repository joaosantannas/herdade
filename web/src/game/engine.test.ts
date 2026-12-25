import { describe, expect, it } from 'vitest'
import { type Action, GameError, newGame, reduce } from './engine'
import { defaultConfig, type GameConfig, type GameState, ownership, player, withStock } from './model'
import * as R from './rules'
import { blankSpec, decodeSpec, encodeSpec, refresh, templates, toPreset } from './custom'

let t = 0
/** Pedidos de iniciativa própria só valem na vez; nos testes antigos, a vez passa para quem pede. */
const act = (s: GameState, who: string, a: Action) => reduce(a.t === 'requestBank' && s.phase === 'PLAYING' && s.turnPlayerId !== who && !(s as { strictTurn?: boolean }).strictTurn ? { ...s, turnPlayerId: who } : s, who, a, ++t)

/** Marlon (banqueiro), Ana e Bruno, partida começada. */
function started(config: GameConfig = { ...defaultConfig(), approvals: 'banker' }): GameState {
  let s = newGame('g', '482719', config)
  s = act(s, 'm', { t: 'join', name: 'Marlon' })
  s = act(s, 'a', { t: 'join', name: 'Ana' })
  s = act(s, 'b', { t: 'join', name: 'Bruno' })
  return act(s, 'm', { t: 'start' })
}
const approveLast = (s: GameState, by = 'm') => act(s, by, { t: 'decideRequest', requestId: s.requests[s.requests.length - 1].id, approve: true })
const buy = (s: GameState, who: string, deedId: string) =>
  approveLast(act(s, who, { t: 'requestBank', op: { t: 'buy', deedId } }), who === 'm' ? 'a' : 'm')
const last = <T>(xs: T[]) => xs[xs.length - 1]

describe('motor de regras', () => {
  it('dá o saldo inicial a todos', () => {
    const s = started()
    expect(s.phase).toBe('PLAYING')
    s.players.forEach((p) => expect(p.balance).toBe(2_558_000))
    expect(player(s, 'm').isBanker).toBe(true)
  })

  it('pró-labore só vale depois da aprovação', () => {
    let s = act(started(), 'a', { t: 'requestBank', op: { t: 'salary' } })
    expect(player(s, 'a').balance).toBe(2_558_000)
    s = approveLast(s)
    expect(player(s, 'a').balance).toBe(2_758_000)
  })

  it('banqueiro não aprova o próprio pedido', () => {
    const s = act(started(), 'm', { t: 'requestBank', op: { t: 'salary' } })
    expect(() => approveLast(s, 'm')).toThrow(GameError)
  })

  it('cobrança paga pelo cartão NFC move o dinheiro', () => {
    let s = buy(started(), 'm', 'praca-castro-alves')
    s = act(s, 'm', { t: 'createCharge', amount: 26_000, reason: 'Aluguel', deedId: 'praca-castro-alves' })
    const c = last(s.charges)
    s = act(s, 'm', { t: 'assignChargePayer', chargeId: c.id, payerId: 'a', via: 'nfc' })
    s = act(s, 'a', { t: 'payCharge', chargeId: c.id })
    expect(player(s, 'a').balance).toBe(2_558_000 - 26_000)
    expect(last(s.charges).status).toBe('PAID')
    expect(last(s.txns).via).toBe('nfc')
  })

  it('quem paga pode se identificar pelo QR', () => {
    let s = act(started(), 'm', { t: 'createCharge', amount: 10_000, reason: 'Cobrança' })
    const c = last(s.charges)
    s = act(s, 'b', { t: 'assignChargePayer', chargeId: c.id, payerId: 'b', via: 'qr' })
    s = act(s, 'b', { t: 'payCharge', chargeId: c.id })
    expect(last(s.txns).via).toBe('qr')
  })

  it('cartão gravado de novo troca de dono', () => {
    let s = newGame('g', '1', defaultConfig())
    s = act(s, 'm', { t: 'join', name: 'Marlon' })
    s = act(s, 'a', { t: 'join', name: 'Ana' })
    s = act(s, 'm', { t: 'registerCard', cardId: 'X', playerId: 'a' })
    s = act(s, 'm', { t: 'registerCard', cardId: 'X', playerId: 'm' })
    expect(s.cards).toEqual({ X: 'm' })
  })

  it('construção exige grupo completo e segue os níveis', () => {
    let s = buy(started(), 'a', 'av-sao-joao')
    expect(R.whyCannotBuild(s, 'a', 'av-sao-joao')).toBe('É preciso ter o grupo de cor completo')
    s = buy(s, 'a', 'av-ipiranga')
    expect(R.whyCannotBuild(s, 'a', 'av-ipiranga')).toBeNull()
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'build', deedId: 'av-ipiranga' } }))
    expect(ownership(s, 'av-ipiranga')!.level).toBe(1)
    expect(R.rent(s, 'av-ipiranga')).toBe(40_000)
  })

  it('hipoteca recebe 90% e quita com 110%', () => {
    let s = buy(started(), 'a', 'jardins') // 400.000
    const before = player(s, 'a').balance
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'mortgage', deedId: 'jardins' } }))
    expect(player(s, 'a').balance).toBe(before + 360_000)
    expect(R.rent(s, 'jardins')).toBe(0)
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'unmortgage', deedId: 'jardins' } }))
    expect(player(s, 'a').balance).toBe(before + 360_000 - 440_000)
  })

  it('negócio só fecha com o cartão de quem aceitou', () => {
    let s = buy(started(), 'm', 'av-beira-mar')
    s = approveLast(act(s, 'm', { t: 'requestBank', op: { t: 'card', number: 5 } }), 'a') // Habeas Corpus
    s = buy(s, 'a', 'av-do-contorno')
    s = act(s, 'm', { t: 'propose', toId: 'a', give: { cash: 50_000, deedIds: ['av-beira-mar'], habeasCorpus: 1 }, take: { cash: 0, deedIds: ['av-do-contorno'], habeasCorpus: 0 } })
    const id = last(s.proposals).id
    s = act(s, 'a', { t: 'respondProposal', proposalId: id, accept: true })
    expect(last(s.proposals).status).toBe('AWAITING_TAP')
    expect(ownership(s, 'av-beira-mar')!.ownerId).toBe('m')
    expect(() => act(s, 'm', { t: 'closeDeal', proposalId: id, cardPlayerId: 'b' })).toThrow(GameError)
    s = act(s, 'm', { t: 'closeDeal', proposalId: id, cardPlayerId: 'a' })
    expect(ownership(s, 'av-beira-mar')!.ownerId).toBe('a')
    expect(ownership(s, 'av-do-contorno')!.ownerId).toBe('m')
    expect(player(s, 'a').habeasCorpus).toBe(1)
  })

  it('carta que cobra de cada jogador', () => {
    const s = approveLast(act(started(), 'a', { t: 'requestBank', op: { t: 'card', number: 2 } }))
    expect(player(s, 'a').balance).toBe(2_558_000 + 100_000)
    expect(player(s, 'b').balance).toBe(2_558_000 - 50_000)
  })

  it('fiança só depois da 3ª tentativa', () => {
    let s = act(started(), 'b', { t: 'goToJail', reason: 'Camburão' })
    expect(() => act(s, 'b', { t: 'requestBank', op: { t: 'bail' } })).toThrow(GameError)
    for (let i = 0; i < 3; i++) s = act(s, 'b', { t: 'jailAttemptFailed' })
    s = approveLast(act(s, 'b', { t: 'requestBank', op: { t: 'bail' } }))
    expect(player(s, 'b').jail).toBeNull()
    expect(player(s, 'b').balance).toBe(2_558_000 - 50_000)
  })

  it('estoque do Monopoly limita casas', () => {
    const cfg = { ...withStock({ ...defaultConfig(), boardId: 'monopoly', startMoney: 100_000 }, 'MONOPOLY'), houseStock: 1 }
    let s = buy(buy(started(cfg), 'a', 'mediterranean-avenue'), 'a', 'baltic-avenue')
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'build', deedId: 'baltic-avenue' } }))
    expect(R.whyCannotBuild(s, 'a', 'mediterranean-avenue')).toBe('Estoque de casas esgotado')
    expect(R.rent(s, 'mediterranean-avenue')).toBe(4)
  })

  it('Júnior com estoque Monopoly: 4 casas por terreno e o hotel devolve as casas', () => {
    const cfg = withStock({ ...defaultConfig(), startMoney: 5_000_000 }, 'MONOPOLY')
    let s = buy(buy(started(cfg), 'a', 'av-niemeyer'), 'a', 'av-beira-mar')
    expect(R.deed(s, 'av-niemeyer').levels!.map((l) => l.rent)).toEqual([2000, 10000, 30000, 90000, 120000, 150000])
    const build = (st: GameState, id: string) => approveLast(act(st, 'a', { t: 'requestBank', op: { t: 'build', deedId: id } }))
    for (let i = 0; i < 4; i++) s = build(s, 'av-niemeyer')
    expect(R.housesLeft(s)).toBe(28)
    expect(R.rent(s, 'av-niemeyer')).toBe(120000)
    expect(last(s.txns).description).toBe('4ª casa em Av. Niemeyer')
    s = build(s, 'av-niemeyer')
    expect(R.housesLeft(s)).toBe(32)
    expect(R.hotelsLeft(s)).toBe(11)
    expect(R.rent(s, 'av-niemeyer')).toBe(150000)
    expect(R.whyCannotBuild(s, 'a', 'av-niemeyer')).toBe('Já está no nível máximo')
    // Sem casas no estoque, o hotel não pode ser desfeito.
    s = { ...s, config: { ...s.config, houseStock: 3 } }
    expect(() => approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'sellBuilding', deedId: 'av-niemeyer' } }))).toThrow(GameError)
  })

  it('Júnior sem limite de estoque mantém Casa, Hotel e Shopping', () => {
    const s = started()
    expect(R.deed(s, 'av-niemeyer').levels!.map((l) => l.name)).toEqual(['Terreno', 'Casa', 'Hotel', 'Shopping'])
  })

  it('banqueiro encerra e vence o maior patrimônio', () => {
    let s = approveLast(act(started(), 'a', { t: 'requestBank', op: { t: 'salary' } }))
    s = act(s, 'm', { t: 'endGame' })
    expect(s.phase).toBe('ENDED')
    expect(s.winnerId).toBe('a')
  })
})

describe('mesa de teste', () => {
  it('começa com um jogador e o banqueiro aprova os próprios pedidos', () => {
    let s = newGame('g', '123456', { ...defaultConfig(), sandbox: true })
    s = reduce(s, 'me', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'me', { t: 'start' }, 2)
    expect(s.phase).toBe('PLAYING')
    s = reduce(s, 'me', { t: 'requestBank', op: { t: 'salary' } }, 3)
    const before = player(s, 'me').balance
    s = reduce(s, 'me', { t: 'decideRequest', requestId: s.requests[0].id, approve: true }, 4)
    expect(player(s, 'me').balance).toBe(before + s.config.salary)
  })
  it('numa mesa normal o banqueiro não aprova os próprios pedidos', () => {
    let s = newGame('g', '123456', defaultConfig())
    s = reduce(s, 'me', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'b', { t: 'join', name: 'Ana' }, 1)
    s = reduce(s, 'me', { t: 'start' }, 2)
    s = reduce(s, 'me', { t: 'requestBank', op: { t: 'salary' } }, 3)
    expect(() => reduce(s, 'me', { t: 'decideRequest', requestId: s.requests[0].id, approve: true }, 4)).toThrow(GameError)
  })
})

describe('detenção', () => {
  it('vai para a Detenção pela casa do tabuleiro', () => {
    let s = newGame('g', '123456', { ...defaultConfig(), sandbox: true })
    s = reduce(s, 'me', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'me', { t: 'start' }, 2)
    s = reduce(s, 'me', { t: 'goToJail', reason: 'caiu na casa Vá para a Detenção' }, 3)
    expect(player(s, 'me').jail).not.toBeNull()
  })
})

describe('sem recuperação judicial', () => {
  it('sem saldo, o pagamento é bloqueado e nada muda', () => {
    let s = newGame('g', '123456', defaultConfig())
    s = reduce(s, 'bk', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'a', { t: 'join', name: 'Ana' }, 1)
    s = reduce(s, 'bk', { t: 'start' }, 2)
    s = reduce(s, 'bk', { t: 'createCharge', amount: 3_000_000, reason: 'Teste', payerId: 'a' }, 3)
    expect(() => reduce(s, 'a', { t: 'payCharge', chargeId: s.charges[0].id }, 4)).toThrow(GameError)
    s = reduce(s, 'a', { t: 'requestBank', op: { t: 'payBank', amount: 3_000_000, reason: 'Imposto' } }, 5)
    expect(() => reduce(s, 'bk', { t: 'decideRequest', requestId: s.requests[0].id, approve: true }, 6)).toThrow(GameError)
    expect(player(s, 'a').recovery).toBeNull()
  })
})

describe('declarar falência', () => {
  const setup = () => {
    let s = newGame('g', '123456', defaultConfig())
    s = reduce(s, 'bk', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'a', { t: 'join', name: 'Ana' }, 1)
    s = reduce(s, 'c', { t: 'join', name: 'Caio' }, 1)
    s = reduce(s, 'bk', { t: 'start' }, 2)
    s = reduce({ ...s, turnPlayerId: 'a' }, 'a', { t: 'requestBank', op: { t: 'buy', deedId: R.board(s).deeds[0].id } }, 3)
    s = reduce(s, 'bk', { t: 'decideRequest', requestId: s.requests[0].id, approve: true }, 4)
    return s
  }
  it('sem dívida: saldo dividido entre os outros e imóveis a leilão', () => {
    let s = setup()
    const deedId = R.board(s).deeds[0].id
    const bal = player(s, 'a').balance
    const before = player(s, 'bk').balance
    s = reduce(s, 'a', { t: 'declareBankruptcy' }, 5)
    expect(player(s, 'a').bankrupt).toBe(true)
    expect(player(s, 'bk').balance).toBe(before + Math.floor(bal / 2))
    expect(s.auction?.deedId).toBe(deedId)
    expect(ownership(s, deedId)).toBeFalsy()
  })
  it('devendo: paga a dívida com dinheiro e imóveis', () => {
    let s = setup()
    const deedId = R.board(s).deeds[0].id
    const bal = player(s, 'a').balance
    s = reduce(s, 'bk', { t: 'createCharge', amount: bal + 10_000, reason: 'Aluguel', payerId: 'a' }, 5)
    const before = player(s, 'bk').balance
    s = reduce(s, 'a', { t: 'declareBankruptcy' }, 6)
    expect(player(s, 'bk').balance).toBe(before + bal)
    expect(ownership(s, deedId)?.ownerId).toBe('bk')
    expect(s.auction).toBeNull()
  })
})

describe('depois da falência', () => {
  const setup = () => {
    let s = newGame('g', '123456', defaultConfig())
    s = reduce(s, 'bk', { t: 'join', name: 'Marlon' }, 1)
    s = reduce(s, 'a', { t: 'join', name: 'Ana' }, 1)
    s = reduce(s, 'c', { t: 'join', name: 'Caio' }, 1)
    return reduce(s, 'bk', { t: 'start' }, 2)
  }
  it('quem faliu não age e ninguém cobra ou negocia com ele', () => {
    let s = reduce(setup(), 'a', { t: 'declareBankruptcy' }, 3)
    expect(() => reduce(s, 'a', { t: 'createCharge', amount: 1000, reason: 'x', payerId: 'c' }, 4)).toThrow(GameError)
    expect(() => reduce(s, 'a', { t: 'requestBank', op: { t: 'salary' } }, 4)).toThrow(GameError)
    expect(() => reduce(s, 'c', { t: 'createCharge', amount: 1000, reason: 'x', payerId: 'a' }, 4)).toThrow(GameError)
    expect(() => reduce(s, 'c', { t: 'propose', toId: 'a', give: { cash: 1000, deedIds: [], habeasCorpus: 0 }, take: { cash: 0, deedIds: [], habeasCorpus: 0 } }, 4)).toThrow(GameError)
  })
  it('o banqueiro falido ainda aprova pedidos, mas não faz operações próprias', () => {
    let s = reduce(setup(), 'bk', { t: 'declareBankruptcy' }, 3)
    s = reduce({ ...s, turnPlayerId: 'a' }, 'a', { t: 'requestBank', op: { t: 'salary' } }, 4)
    s = reduce(s, 'bk', { t: 'decideRequest', requestId: s.requests[s.requests.length - 1].id, approve: true }, 5)
    expect(s.requests[s.requests.length - 1].status).toBe('APPROVED')
    expect(() => reduce(s, 'bk', { t: 'requestBank', op: { t: 'salary' } }, 6)).toThrow(GameError)
  })

  it('mesa só de transações: bloqueia imóveis, negócios, Detenção e falência', () => {
    let s = started({ ...defaultConfig(), moneyOnly: true, mortgageEnabled: true, auctionEnabled: true })
    const deedId = R.board(s).deeds[0].id
    expect(() => act(s, 'a', { t: 'requestBank', op: { t: 'buy', deedId } })).toThrow(GameError)
    expect(() => act(s, 'a', { t: 'goToJail', reason: 'casa' })).toThrow(GameError)
    expect(() => act(s, 'a', { t: 'declareBankruptcy' })).toThrow(GameError)
    expect(() => act(s, 'm', { t: 'startAuction', deedId })).toThrow(GameError)
    // Dinheiro entre jogadores e com o banco continua.
    s = act(s, 'a', { t: 'createCharge', amount: 50_000, reason: 'Cobrança', payerId: 'b' })
    s = act(s, 'b', { t: 'payCharge', chargeId: last(s.charges).id })
    expect(player(s, 'a').balance).toBe(2_608_000)
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'salary' } }))
    expect(player(s, 'a').balance).toBe(2_808_000)
  })

  it('mesa só de transações: hipoteca pelo valor digitado e leilão livre', () => {
    let s = started({ ...defaultConfig(), moneyOnly: true, mortgageEnabled: true, auctionEnabled: true })
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'mortgageValue', value: 200_000, label: 'Av. Paulista' } }))
    expect(player(s, 'a').balance).toBe(2_558_000 + 180_000)
    const h = last(s.freeMortgages!)
    expect(h).toMatchObject({ label: 'Av. Paulista', payoff: 220_000, open: true })
    s = approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'unmortgageValue', mortgageId: h.id } }))
    expect(player(s, 'a').balance).toBe(2_558_000 - 40_000)
    expect(last(s.freeMortgages!).open).toBe(false)

    s = act({ ...s, turnPlayerId: 'b' }, 'm', { t: 'startAuction', label: 'Lote da praia', minBid: 100_000 })
    expect(() => act(s, 'b', { t: 'bid', amount: 50_000 })).toThrow(GameError)
    s = act(s, 'b', { t: 'bid', amount: 120_000 })
    s = act(s, 'm', { t: 'closeAuction' })
    expect(player(s, 'b').balance).toBe(2_558_000 - 120_000)
    expect(s.ownerships).toHaveLength(0)
  })

  it('hipoteca pelo valor só existe na mesa só de transações', () => {
    const s = started()
    expect(() => approveLast(act(s, 'a', { t: 'requestBank', op: { t: 'mortgageValue', value: 1, label: 'x' } }))).toThrow(GameError)
  })
})

describe('tabuleiro personalizado', () => {
  it('valores automáticos começam como no Banco Imobiliário', () => {
    const sp = blankSpec()
    expect(sp.groups[0].props[0]).toMatchObject({ price: 60_000, rents: [2000, 10000, 30000, 90000], buildCost: 50_000 })
    const mono = refresh({ ...sp, mode: 'MONO' })
    expect(mono.groups[0].props[0].rents).toEqual([2000, 10000, 30000, 90000, 120000, 150000])
  })

  it('a partida usa o tabuleiro personalizado', () => {
    const sp = blankSpec()
    sp.groups[0].props[0].name = 'Rua Um'
    const b = toPreset(sp)
    let s = started({ ...defaultConfig(), boardId: b.id, customBoard: b })
    expect(R.board(s).name).toBe('Meu tabuleiro')
    s = buy(s, 'a', 'p0-0')
    expect(R.deed(s, 'p0-0').name).toBe('Rua Um')
    expect(R.rent(s, 'p0-0')).toBe(2000)
    s = buy(s, 'a', 'c0')
    expect(R.rent(s, 'c0', 7)).toBe(7 * 40_000)
  })

  it('cópia do Monopoly fica na escala do Banco Imobiliário e o código vai e volta', async () => {
    const sp = templates.mono()
    expect(sp.groups[0].props[0].price).toBe(60_000)
    expect(sp.railroads).toHaveLength(4)
    const back = await decodeSpec(await encodeSpec(sp))
    expect(back.groups).toEqual(sp.groups)
    expect(back.id).not.toBe(sp.id)
  })
})


describe('dados', () => {
  // r(i) escolhe a face i (0 = "1") num dado de 6 faces
  const r = (...faces: number[]) => faces.map((f) => (f + 0.5) / 6)
  const roll = (s: GameState, who: string, ...faces: number[]) => act(s, who, { t: 'rollDice', rand: r(...faces) })

  it('só joga quem está na vez, uma vez sem dupla', () => {
    let s = started()
    expect(() => roll(s, 'a', 0, 1)).toThrow(GameError)
    s = roll(s, 'm', 2, 4)
    expect(s.lastRoll).toMatchObject({ playerId: 'm', faces: ['3', '5'], sum: 8, doubles: false, outcome: 'NORMAL' })
    expect(() => roll(s, 'm', 1, 2)).toThrow('Você já jogou os dados nesta vez')
    s = act(s, 'm', { t: 'endTurn' })
    s = roll(s, 'a', 0, 1)
    expect(s.lastRoll?.playerId).toBe('a')
  })

  it('dupla joga de novo e a terceira dupla manda para a Detenção', () => {
    let s = started()
    s = roll(s, 'm', 2, 2)
    expect(s.lastRoll?.outcome).toBe('DOUBLES_AGAIN')
    s = roll(s, 'm', 5, 5)
    expect(s.lastRoll?.outcome).toBe('DOUBLES_AGAIN')
    s = roll(s, 'm', 0, 0)
    expect(s.lastRoll?.outcome).toBe('THIRD_DOUBLES_JAIL')
    expect(player(s, 'm').jail).not.toBeNull()
    expect(() => roll(s, 'm', 1, 2)).toThrow(GameError)
  })

  it('na Detenção, dupla tira e sem dupla conta uma tentativa', () => {
    let s = started()
    s = act(s, 'm', { t: 'goToJail', reason: 'teste' })
    s = roll(s, 'm', 1, 3)
    expect(s.lastRoll?.outcome).toBe('STAYED_IN_JAIL')
    expect(player(s, 'm').jail?.failedAttempts).toBe(1)
    expect(() => roll(s, 'm', 1, 1)).toThrow(GameError)
    s = act(s, 'm', { t: 'endTurn' }); s = act(s, 'a', { t: 'endTurn' }); s = act(s, 'b', { t: 'endTurn' })
    s = roll(s, 'm', 3, 3)
    expect(s.lastRoll?.outcome).toBe('LEFT_JAIL')
    expect(player(s, 'm').jail).toBeNull()
    expect(() => roll(s, 'm', 1, 2)).toThrow(GameError)
  })

  it('faces personalizadas não somam e dados desligados recusam', () => {
    let s = started({ ...defaultConfig(), dice: { enabled: true, showSum: true, dice: [{ kind: 'custom', faces: ['Sorte', 'Revés'] }, { kind: 'num', sides: 20 }] } })
    s = act(s, 'm', { t: 'rollDice', rand: [0.9, 0.999] })
    expect(s.lastRoll).toMatchObject({ faces: ['Revés', '20'], sum: null })
    const off = started({ ...defaultConfig(), dice: { enabled: false, showSum: true, dice: [{ kind: 'num', sides: 6 }] } })
    expect(() => roll(off, 'm', 1)).toThrow('Os dados do app estão desligados nesta mesa')
  })
})

describe('baralho de Sorte ou Revés', () => {
  const draw = (s: GameState, who: string, r = 0) => act(s, who, { t: 'drawCard', rand: [r, .1, .2] })
  it('tira cartas sem repetir, embaralha quando acaba e guarda Habeas Corpus até ser usado', () => {
    let s = started()
    const total = R.board(s).cards.length
    const who = s.turnPlayerId!
    const seen = new Set<number>()
    for (let i = 0; i < total; i++) { s = draw(s, who, .37); if (s.lastCard!.pending) { expect(() => draw(s, who)).toThrow('Jogue os dados'); const ef = R.card(s, s.lastCard!.number)!.effect.t; if (ef === 'evenOdd') { s = act(s, who, { t: 'rollCardDice', rand: [.1, .5] }); expect(s.lastCard!.dice).toEqual([1, 4]) } else s = act(s, who, { t: 'chooseCardPlayer', targetId: s.players.find((p) => p.id !== who)!.id }) } s = approveLast(s, s.players.find((p) => p.id !== who)!.id); const n = s.lastCard!.number; expect(seen.has(n)).toBe(false); seen.add(n); expect(s.lastCard!.reshuffled).toBe(false) }
    expect(seen.size).toBe(total)
    const kept = (s.deck!.held).length
    expect(kept).toBeGreaterThan(0)
    s = draw(s, who, .37)
    expect(s.lastCard!.reshuffled).toBe(true)
    expect(s.deck!.held).not.toContain(s.lastCard!.number)
  })
  it('só na vez de quem tira e desligado recusa', () => {
    const s = started()
    const other = s.players.find((p) => p.id !== s.turnPlayerId)!.id
    expect(() => draw(s, other)).toThrow('Não é a sua vez')
    const off = started({ ...defaultConfig(), cardDeck: false })
    expect(() => draw(off, off.turnPlayerId!)).toThrow('desligado')
  })
})

describe('cartas novas', () => {
  const card = (s: GameState, who: string, number: number, targetId?: string) => approveLast(act(s, who, { t: 'requestBank', op: { t: 'card', number, targetId } }), who === 'm' ? 'a' : 'm')
  it('paga a cada jogador, escolhe quem paga e perde a vez', () => {
    let s = started({ ...defaultConfig(), cardDeck: false })
    const a0 = player(s, 'a').balance, b0 = player(s, 'b').balance
    s = card(s, 'a', 64)
    expect(player(s, 'a').balance).toBe(a0 - 20000)
    expect(player(s, 'b').balance).toBe(b0 + 10000)
    s = card(s, 'a', 111, 'b')
    expect(player(s, 'b').balance).toBe(b0 + 10000 - 30000)
    expect(() => card(s, 'a', 112)).toThrow('Escolha outro jogador')
    s = card(s, 'a', 66)
    expect(player(s, 'a').skipTurns).toBe(1)
    const order = s.players.map((p) => p.id)
    let guard = 0
    while (s.turnPlayerId !== order[order.indexOf('a') - 1 < 0 ? order.length - 1 : order.indexOf('a') - 1] && guard++ < 10) s = act(s, 'm', { t: 'endTurn' })
    s = act(s, 'm', { t: 'endTurn' })
    expect(s.turnPlayerId).not.toBe('a')
    expect(player(s, 'a').skipTurns).toBe(0)
  })
})

describe('leilão em vez', () => {
  it('lances em ordem, desistências e fecha quando sobra um', () => {
    let s = started({ ...defaultConfig(), auctionEnabled: true })
    const deed = R.board(s).deeds[0].id
    s = act({ ...s, turnPlayerId: 'a' }, 'm', { t: 'startAuction', deedId: deed })
    expect(s.auction!.turn).toBe('a')
    expect(() => act(s, 'b', { t: 'bid', amount: 10_000 })).toThrow('vez de Ana')
    s = act(s, 'a', { t: 'bid', amount: 10_000 })
    expect(s.auction!.turn).toBe('b')
    s = act(s, 'b', { t: 'bid', amount: 20_000 })
    s = act(s, 'm', { t: 'passAuction' })
    expect(s.auction!.turn).toBe('a')
    s = act(s, 'a', { t: 'passAuction' })
    expect(s.auction).toBeNull()
    expect(s.ownerships.find((o) => o.deedId === deed)!.ownerId).toBe('b')
    expect(player(s, 'b').balance).toBe(2_558_000 - 20_000)
  })
})

describe('ordem pelos dados', () => {
  it('ordena do maior para o menor e pede desempate', () => {
    let s = newGame('g', '1', { ...defaultConfig(), orderByDice: true })
    s = act(s, 'm', { t: 'join', name: 'Marlon' }); s = act(s, 'a', { t: 'join', name: 'Ana' }); s = act(s, 'b', { t: 'join', name: 'Bruno' })
    s = act(s, 'm', { t: 'rollOrder', rand: [.1, .1] })   // 2
    s = act(s, 'a', { t: 'rollOrder', rand: [.9, .9] })   // 12
    s = act(s, 'b', { t: 'rollOrder', rand: [.1, .1] })   // 2, empate com Marlon
    expect(() => act(s, 'm', { t: 'start' })).toThrow('desempatar')
    expect(() => act(s, 'a', { t: 'rollOrder', rand: [.5, .5] })).toThrow('já jogou')
    s = act(s, 'b', { t: 'rollOrder', rand: [.5, .5] })   // 8
    s = act(s, 'm', { t: 'rollOrder', rand: [.2, .2] })   // 4
    s = act(s, 'm', { t: 'start' })
    expect(s.players.map((p) => p.id)).toEqual(['a', 'b', 'm'])
    expect(s.turnPlayerId).toBe('a')
  })
})
