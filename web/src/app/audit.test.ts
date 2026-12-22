import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '../game/model'
import { newGame, reduce } from '../game/engine'
import type { GameState } from '../game/model'

const mem: Record<string, string> = {}
;(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v }, removeItem: (k: string) => { delete mem[k] } }

async function fresh() {
  for (const k of Object.keys(mem)) delete mem[k]
  const { vi } = await import('vitest'); vi.resetModules()
  return await import('./audit')
}
function game(): GameState {
  let s = newGame('g1', '123456', defaultConfig())
  s = reduce(s, 'm', { t: 'join', name: 'M' }, 0)
  s = reduce(s, 'a', { t: 'join', name: 'A' }, 0)
  return reduce(s, 'm', { t: 'start' }, 0)
}

describe('auditoria do cofre', () => {
  beforeEach(() => {})
  it('operações normais e Desfazer não geram alerta; saldo editado à mão gera', async () => {
    const { audit } = await fresh()
    let s = game()
    expect(audit(s)).toEqual([])
    const s1 = s
    s = reduce(s, 'a', { t: 'createCharge', amount: 1000, reason: 'x', payerId: 'm' }, 1)
    s = reduce(s, 'm', { t: 'payCharge', chargeId: s.charges[0].id }, 2)
    expect(audit(s)).toEqual([])
    // Desfazer: volta ao estado anterior
    expect(audit({ ...s1, version: s.version + 1 })).toEqual([])
    // Mesma numeração de linha depois do Desfazer, com conteúdo diferente
    let s2 = reduce(s1, 'm', { t: 'createCharge', amount: 5000, reason: 'y', payerId: 'a' }, 9)
    s2 = reduce(s2, 'a', { t: 'payCharge', chargeId: s2.charges[0].id }, 10)
    expect(audit(s2)).toEqual([])
    // Banqueiro edita o próprio saldo
    const hacked = { ...s2, version: s2.version + 1, players: s2.players.map((p) => (p.id === 'm' ? { ...p, balance: p.balance + 500_000 } : p)) }
    const alerts = audit(hacked)
    expect(alerts).toHaveLength(1)
    expect(alerts[0].changes).toEqual([{ playerId: 'm', name: 'M', diff: 500_000 }])
  })
})
