// Tabuleiros personalizados: o jogador monta grupos de cor, propriedades, companhias e ferrovias.
// O que fica guardado é a "receita" (CustomSpec); a partida recebe o tabuleiro já montado (BoardPreset).
import { biJunior } from './data/biJunior'
import { monopoly } from './data/monopoly'
import type { BoardPreset, Deed, Money, RentLevel } from './model'

/** BI = Casa → Hotel → Shopping. MONO = 1 a 4 casas → Hotel. */
export type BuildMode = 'BI' | 'MONO'

export interface CustomProp {
  name: string
  price: Money
  /** Aluguel por nível: terreno, depois cada construção (BI: 4 valores; MONO: 6). */
  rents: Money[]
  buildCost: Money
  /** true enquanto ninguém mexeu nos valores: eles se recalculam pela posição no tabuleiro. */
  auto: boolean
}
export interface CustomGroup { id: string; name: string; color: string; props: CustomProp[] }
export interface CustomCompany { name: string; price: Money; mult: Money }
export interface CustomRail { name: string; price: Money }

export interface CustomSpec {
  v: 1
  id: string
  name: string
  mode: BuildMode
  doubleRent: boolean
  startMoney: Money
  salary: Money
  bail: Money
  groups: CustomGroup[]
  companies: CustomCompany[]
  /** null: cada companhia usa o próprio multiplicador (Banco Imobiliário). Lista: multiplicador pela quantidade que o dono tem (Monopoly). */
  companyScale: Money[] | null
  railroads: CustomRail[]
  /** Aluguel da ferrovia pela quantidade que o dono tem. */
  railRents: Money[]
  updatedAt: number
}

export const GROUP_COLORS = ['#8B5A3C', '#8EC9E8', '#D0609E', '#E3A35A', '#C8574B', '#E2C54B', '#5FA36F', '#3E5FB0', '#8A6BC4', '#4FA3A0', '#E8E4DA', '#A3A89F']
const COLOR_NAMES = ['Marrom', 'Azul-claro', 'Rosa', 'Laranja', 'Vermelho', 'Amarelo', 'Verde', 'Azul-escuro', 'Roxo', 'Turquesa', 'Branco', 'Cinza']

/** Arredonda para 2 algarismos significativos. */
export const round2 = (v: number) => { if (v <= 0) return 0; const k = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / k) * k }

export const levelNames = (mode: BuildMode) => (mode === 'BI' ? ['Terreno', 'Casa', 'Hotel', 'Shopping'] : ['Terreno', '1 casa', '2 casas', '3 casas', '4 casas', 'Hotel'])

/** Valores na escala do Banco Imobiliário, pela posição t (0 = primeira propriedade, 1 = última). */
export function autoValues(t: number, mode: BuildMode): Pick<CustomProp, 'price' | 'rents' | 'buildCost'> {
  const price = Math.round((60_000 + t * 340_000) / 5_000) * 5_000
  const land = round2(price * (0.033 + 0.09 * t))
  const c1 = land * 5
  const c2 = round2(c1 * 3)
  const c3 = round2(c2 * (3 - 0.7 * t))
  const rents = mode === 'BI' ? [land, c1, c2, c3] : [land, c1, c2, c3, round2(c3 * 1.35), round2(c3 * 1.7)]
  return { price, rents, buildCost: [50_000, 100_000, 150_000, 200_000][Math.min(3, Math.floor(t * 4))] }
}

/** Recalcula os valores automáticos (e ajusta o número de níveis ao modo). */
export function refresh(spec: CustomSpec): CustomSpec {
  const all = spec.groups.flatMap((g) => g.props)
  const n = all.length
  let i = 0
  const want = levelNames(spec.mode).length
  const groups = spec.groups.map((g) => ({
    ...g,
    props: g.props.map((p) => {
      const t = n > 1 ? i++ / (n - 1) : (i++, 0)
      if (p.auto) return { ...p, ...autoValues(t, spec.mode) }
      if (p.rents.length === want) return p
      // Trocou o modo: mantém terreno e 1ª obra e completa o resto na proporção.
      const base = autoValues(t, spec.mode)
      const k = p.rents[1] && base.rents[1] ? p.rents[1] / base.rents[1] : 1
      return { ...p, rents: base.rents.map((r, j) => (j < 2 && p.rents[j] != null ? p.rents[j] : round2(r * k))) }
    }),
  }))
  return { ...spec, groups }
}

const rid = () => Math.random().toString(36).slice(2, 8)
export const newGroup = (index: number, count = 3): CustomGroup => ({
  id: 'g' + rid(),
  name: COLOR_NAMES[index % COLOR_NAMES.length],
  color: GROUP_COLORS[index % GROUP_COLORS.length],
  props: Array.from({ length: count }, () => ({ name: '', price: 0, rents: [], buildCost: 0, auto: true })),
})
export const defaultRailRents = (n: number) => [25_000, 50_000, 100_000, 200_000, 300_000, 400_000].slice(0, Math.max(n, 1))
export const defaultCompanyScale = (n: number) => [40_000, 100_000, 150_000, 200_000, 250_000, 300_000].slice(0, Math.max(n, 1))

/** Tabuleiro novo, vazio de nomes: 8 grupos, 2 companhias. */
export function blankSpec(): CustomSpec {
  return refresh({
    v: 1, id: 'custom-' + rid(), name: 'Meu tabuleiro', mode: 'BI', doubleRent: false,
    startMoney: biJunior.startMoney, salary: biJunior.salary, bail: biJunior.bail,
    groups: [2, 3, 3, 3, 3, 3, 3, 2].map((c, i) => newGroup(i, c)),
    companies: [{ name: '', price: 150_000, mult: 40_000 }, { name: '', price: 150_000, mult: 40_000 }],
    companyScale: null, railroads: [], railRents: defaultRailRents(4), updatedAt: Date.now(),
  })
}

/** Começa de um tabuleiro pronto, para só renomear e ajustar. Monopoly é convertido para a escala do Banco Imobiliário (× 1.000). */
export function specFromPreset(b: BoardPreset): CustomSpec {
  const k = b.id === 'monopoly' ? 1000 : 1
  const props = b.deeds.filter((d) => d.kind === 'PROPERTY').sort((a, c) => a.position - c.position)
  const groups: CustomGroup[] = []
  for (const g of b.groups) {
    const ds = props.filter((d) => d.groupId === g.id)
    if (!ds.length) continue
    groups.push({
      id: 'g' + rid(), name: g.name, color: g.color,
      props: ds.map((d) => ({ name: d.name, price: d.price * k, rents: d.levels!.map((l) => l.rent * k), buildCost: d.levels![1].buildCost * k, auto: false })),
    })
  }
  const comps = b.deeds.filter((d) => d.kind === 'COMPANY').sort((a, c) => a.position - c.position)
  const rails = b.deeds.filter((d) => d.kind === 'RAILROAD').sort((a, c) => a.position - c.position)
  const scaled = comps.some((d) => (d.diceMultipliers?.length ?? 0) > 1)
  return {
    v: 1, id: 'custom-' + rid(), name: `${b.name} (cópia)`, mode: b.id === 'monopoly' ? 'MONO' : 'BI', doubleRent: b.doubleRentOnFullGroup,
    startMoney: b.startMoney * k, salary: b.salary * k, bail: b.bail * k, groups,
    companies: comps.map((d) => ({ name: d.name, price: d.price * k, mult: d.diceMultipliers![0] * k })),
    companyScale: scaled ? Array.from({ length: comps.length }, (_, i) => (comps[0].diceMultipliers![i] ?? comps[0].diceMultipliers![comps[0].diceMultipliers!.length - 1]) * k) : null,
    railroads: rails.map((d) => ({ name: d.name, price: d.price * k })),
    railRents: rails.length ? rails[0].railroadRents!.map((r) => r * k) : defaultRailRents(4),
    updatedAt: Date.now(),
  }
}
export const templates = { bi: () => specFromPreset(biJunior), mono: () => specFromPreset(monopoly), blank: blankSpec }

/** Monta o tabuleiro que a partida usa. */
export function toPreset(spec: CustomSpec): BoardPreset {
  const names = levelNames(spec.mode)
  const kinds: RentLevel['kind'][] = spec.mode === 'BI' ? ['NONE', 'HOUSE', 'HOTEL', 'SHOPPING'] : ['NONE', 'HOUSE', 'HOUSE', 'HOUSE', 'HOUSE', 'HOTEL']
  const deeds: Deed[] = []
  let n = 0
  const next = () => ++n
  spec.groups.forEach((g, gi) => g.props.forEach((p, pi) => {
    const num = next()
    deeds.push({
      id: `p${gi}-${pi}`, number: num, name: p.name.trim() || `${g.name} ${pi + 1}`, kind: 'PROPERTY', price: p.price, groupId: g.id, position: num,
      levels: names.map((name, i) => ({ name, rent: p.rents[i] ?? 0, buildCost: i === 0 ? 0 : p.buildCost, kind: kinds[i] })),
    })
  }))
  spec.companies.forEach((c, i) => {
    const num = next()
    deeds.push({ id: `c${i}`, number: num, name: c.name.trim() || `Companhia ${i + 1}`, kind: 'COMPANY', price: c.price, groupId: 'companhias', position: num, diceMultipliers: spec.companyScale ?? [c.mult] })
  })
  spec.railroads.forEach((r, i) => {
    const num = next()
    deeds.push({ id: `r${i}`, number: num, name: r.name.trim() || `Ferrovia ${i + 1}`, kind: 'RAILROAD', price: r.price, groupId: 'ferrovias', position: num, railroadRents: spec.railRents })
  })
  return {
    id: spec.id, name: spec.name.trim() || 'Tabuleiro personalizado',
    groups: [...spec.groups.map((g) => ({ id: g.id, name: g.name.trim() || 'Grupo', color: g.color })), { id: 'companhias', name: 'Companhias', color: '#A3A89F' }, { id: 'ferrovias', name: 'Ferrovias', color: '#7F8A83' }],
    deeds,
    spaces: deeds.map((d) => ({ position: d.position, name: d.name, kind: 'PROPERTY' as const, deedId: d.id })),
    cards: [],
    startMoney: spec.startMoney, salary: spec.salary, bail: spec.bail, maxJailRounds: 3,
    doubleRentOnFullGroup: spec.doubleRent,
  }
}

// ---------- código para levar o tabuleiro a outro aparelho ----------

const PREFIX = 'HERDADE1:'
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([data]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}
export async function encodeSpec(spec: CustomSpec): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(spec))
  if (typeof CompressionStream === 'undefined') return PREFIX + 'r' + b64(raw)
  return PREFIX + 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw')))
}
export async function decodeSpec(code: string): Promise<CustomSpec> {
  const c = code.trim().replace(/\s+/g, '')
  if (!c.startsWith(PREFIX)) throw new Error('Código inválido')
  const body = c.slice(PREFIX.length)
  const bytes = body[0] === 'z' ? await pipe(unb64(body.slice(1)), new DecompressionStream('deflate-raw')) : unb64(body.slice(1))
  const spec = JSON.parse(new TextDecoder().decode(bytes)) as CustomSpec
  if (spec.v !== 1 || !Array.isArray(spec.groups)) throw new Error('Código inválido')
  // Um código importado vira um tabuleiro novo neste aparelho.
  return { ...spec, id: 'custom-' + rid(), updatedAt: Date.now() }
}
