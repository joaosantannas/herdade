// Cálculos usados pelas telas e pelo motor: aluguel, estoque, patrimônio, grupo completo.
import { boardById } from './data/boards'
import {
  type BoardPreset, type Deed, type GameState, type Money, type Ownership,
  ownership, ownedBy, player, recoveryTotal,
} from './model'

/** Arredonda para 2 algarismos significativos (121.500 → 120.000; 2.380.000 → 2.400.000). */
const round2 = (v: number) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / k) * k }

/**
 * Com estoque limitado (Monopoly ou Personalizada), as cartas Casa → Hotel → Shopping viram
 * Terreno → 1 a 4 casas → Hotel, como no Monopoly: cada casa consome uma peça do estoque e o hotel
 * devolve as 4 casas. Aluguéis na proporção do Monopoly: 1 casa = Casa, 2 casas = antigo Hotel,
 * 3 casas = antigo Shopping, 4 casas ≈ 1,35 × e Hotel ≈ 1,7 × o de 3 casas. Cada obra custa o mesmo.
 */
function asFourHouses(b: BoardPreset): BoardPreset {
  return {
    ...b,
    deeds: b.deeds.map((d) => {
      const L = d.levels
      if (d.kind !== 'PROPERTY' || !L || !L.some((l) => l.kind === 'SHOPPING')) return d
      const cost = L[1].buildCost
      const r3 = L[3].rent
      const rents = [L[1].rent, L[2].rent, r3, round2(r3 * 1.35)]
      return {
        ...d,
        levels: [
          L[0],
          ...rents.map((rent, i) => ({ name: i === 0 ? '1 casa' : `${i + 1} casas`, rent, buildCost: cost, kind: 'HOUSE' as const })),
          { name: 'Hotel', rent: round2(r3 * 1.7), buildCost: cost, kind: 'HOTEL' as const },
        ],
      }
    }),
  }
}
const fourHouseCache = new WeakMap<BoardPreset, BoardPreset>()
export function boardFor(b: BoardPreset, stockPreset: string): BoardPreset {
  if (stockPreset === 'UNLIMITED') return b
  let c = fourHouseCache.get(b)
  if (!c) { c = asFourHouses(b); fourHouseCache.set(b, c) }
  return c
}
/** Tabuleiro da partida: o personalizado, se houver, ou um dos prontos. */
export const baseBoard = (c: GameState['config']): BoardPreset => (c.customBoard && c.customBoard.id === c.boardId ? c.customBoard : boardById(c.boardId))
export const board = (s: GameState): BoardPreset => boardFor(baseBoard(s.config), s.config.stockPreset)
export const deed = (s: GameState, id: string): Deed => {
  const d = board(s).deeds.find((x) => x.id === id)
  if (!d) throw new Error('Título não encontrado')
  return d
}
export const group = (s: GameState, id: string) => board(s).groups.find((g) => g.id === id)!
export const deedsInGroup = (s: GameState, groupId: string) => board(s).deeds.filter((d) => d.groupId === groupId)
export const card = (s: GameState, n: number) => board(s).cards.find((c) => c.number === n)

export function ownsFullGroup(s: GameState, playerId: string, groupId: string): boolean {
  const ds = deedsInGroup(s, groupId)
  return ds.length > 0 && ds.every((d) => ownership(s, d.id)?.ownerId === playerId)
}

/** Aluguel que o dono cobra. Companhias precisam da soma dos dados. Hipotecada não cobra. */
export function rent(s: GameState, deedId: string, diceSum = 0): Money {
  const b = board(s)
  const d = deed(s, deedId)
  const o = ownership(s, deedId)
  if (!o || o.mortgaged) return 0
  const count = deedsInGroup(s, d.groupId).filter((x) => ownership(s, x.id)?.ownerId === o.ownerId).length
  if (d.kind === 'PROPERTY') {
    const base = d.levels![o.level].rent
    return o.level === 0 && b.doubleRentOnFullGroup && ownsFullGroup(s, o.ownerId, d.groupId) ? base * 2 : base
  }
  if (d.kind === 'COMPANY') {
    const m = d.diceMultipliers!
    return diceSum * (m[count - 1] ?? m[m.length - 1])
  }
  const r = d.railroadRents!
  return r[count - 1] ?? r[r.length - 1]
}

export function housesIn(s: GameState, o: Ownership): number {
  const d = deed(s, o.deedId)
  if (d.kind !== 'PROPERTY' || o.level === 0) return 0
  if (d.levels![o.level].kind !== 'HOUSE') return 0
  return d.levels!.slice(0, o.level + 1).filter((l) => l.kind === 'HOUSE').length
}

export function hotelsIn(s: GameState, o: Ownership): number {
  const d = deed(s, o.deedId)
  if (d.kind !== 'PROPERTY' || o.level === 0) return 0
  const k = d.levels![o.level].kind
  return k === 'HOTEL' || k === 'SHOPPING' ? 1 : 0
}

export const housesLeft = (s: GameState): number | null =>
  s.config.houseStock == null ? null : s.config.houseStock - s.ownerships.reduce((a, o) => a + housesIn(s, o), 0)
export const hotelsLeft = (s: GameState): number | null =>
  s.config.hotelStock == null ? null : s.config.hotelStock - s.ownerships.reduce((a, o) => a + hotelsIn(s, o), 0)

export function buildingValue(s: GameState, o: Ownership): Money {
  const d = deed(s, o.deedId)
  return (d.levels ?? []).slice(0, o.level + 1).reduce((a, l) => a + l.buildCost, 0)
}

export const mortgageReceive = (s: GameState, d: Deed) => Math.floor((d.price * s.config.mortgageReceivePct) / 100)
export const mortgagePayoff = (s: GameState, d: Deed) => Math.floor((d.price * s.config.mortgagePayoffPct) / 100)

/** Por que não dá para construir aqui agora; null = pode. */
export function whyCannotBuild(s: GameState, playerId: string, deedId: string): string | null {
  const d = deed(s, deedId)
  const o = ownership(s, deedId)
  if (!o) return 'Propriedade sem dono'
  if (o.ownerId !== playerId) return 'Esta propriedade não é sua'
  if (d.kind !== 'PROPERTY') return 'Só propriedades recebem construções'
  if (o.mortgaged) return 'Quite a hipoteca antes de construir'
  if (o.level >= d.levels!.length - 1) return 'Já está no nível máximo'
  if (s.config.requireFullGroupToBuild) {
    if (!ownsFullGroup(s, playerId, d.groupId)) return 'É preciso ter o grupo de cor completo'
    if (deedsInGroup(s, d.groupId).some((x) => ownership(s, x.id)?.mortgaged)) return 'Há imóvel hipotecado no grupo'
  }
  const next = d.levels![o.level + 1]
  if (next.kind === 'HOUSE') {
    const h = housesLeft(s)
    if (h != null && h <= 0) return 'Estoque de casas esgotado'
  } else if (next.kind === 'HOTEL' || next.kind === 'SHOPPING') {
    // Passar de casa para hotel usa uma peça de hotel; hotel e shopping ocupam a mesma peça.
    const h = hotelsLeft(s)
    if (hotelsIn(s, o) === 0 && h != null && h <= 0) return 'Estoque de hotéis esgotado'
  }
  if (player(s, playerId).balance < next.buildCost) return 'Saldo insuficiente'
  return null
}

/** Patrimônio: dinheiro + imóveis + construções − hipotecas em aberto ± promissórias − dívidas. */
export function patrimony(s: GameState, playerId: string): Money {
  const p = player(s, playerId)
  if (p.bankrupt) return 0
  const estate = ownedBy(s, playerId).reduce((a, o) => {
    const d = deed(s, o.deedId)
    const land = o.mortgaged ? d.price - mortgagePayoff(s, d) : d.price
    return a + land + buildingValue(s, o)
  }, 0)
  const active = s.promissories.filter((n) => n.status === 'ACTIVE')
  const credit = active.filter((n) => n.creditorId === playerId).reduce((a, n) => a + n.amount, 0)
  const debit = active.filter((n) => n.debtorId === playerId).reduce((a, n) => a + n.amount, 0)
  const debts = p.recovery ? recoveryTotal(p.recovery) : 0
  return p.balance + estate + credit - debit - debts
}

export function ranking(s: GameState) {
  return s.players
    .map((p) => ({ player: p, value: patrimony(s, p.id) }))
    .sort((a, b) => Number(a.player.bankrupt) - Number(b.player.bankrupt) || b.value - a.value)
}

/** Nome do que está em leilão. */
export function auctionName(s: GameState, a: { deedId?: string; label?: string }): string {
  return a.deedId ? deed(s, a.deedId).name : a.label || 'Leilão'
}
export const freeMortgageReceive = (s: GameState, value: Money) => Math.floor((value * s.config.mortgageReceivePct) / 100)
export const freeMortgagePayoff = (s: GameState, value: Money) => Math.ceil((value * s.config.mortgagePayoffPct) / 100)

/** Nome da obra de um nível: "2 casas" → "2ª casa"; Casa, Hotel e Shopping ficam como estão. */
export function workName(name: string): string {
  const m = /^(\d+) casas?$/.exec(name)
  return m ? `${m[1]}ª casa` : name
}

/** Por que não dá para vender a construção mais alta daqui; null = pode. */
export function whyCannotSell(s: GameState, playerId: string, deedId: string): string | null {
  const o = ownership(s, deedId)
  if (!o || o.ownerId !== playerId || o.level === 0) return 'Não há construção para vender'
  const d = deed(s, deedId)
  // Desfazer um hotel devolve as casas ao terreno: o banco precisa ter essas casas no estoque.
  const back = housesIn(s, { ...o, level: o.level - 1 })
  const left = housesLeft(s)
  if (hotelsIn(s, o) > 0 && d.levels![o.level - 1].kind === 'HOUSE' && left != null && left < back) return `Faltam casas no estoque para desfazer o hotel (precisa de ${back})`
  return null
}
