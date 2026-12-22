// Auditoria do cofre: cada aparelho confere se toda mudança de saldo tem uma linha no extrato.
// O banqueiro guarda a partida no próprio navegador e poderia editá-la à mão; isto não impede,
// mas deixa à vista de todos quando um saldo muda sem registro.
import type { GameState, Txn } from '../game/model'

export interface AuditAlert {
  id: string
  at: number
  /** Jogadores cujo saldo mudou sem registro, com a diferença (positiva = ganhou). */
  changes: { playerId: string; name: string; diff: number }[]
}

interface Snapshot { gameId: string; balances: Record<string, number>; txns: string[]; alerts: AuditAlert[] }

const KEY = 'herdade.audit'
/** Uma linha do extrato é identificada pelo conteúdo, não só pelo número: depois de "Desfazer" o número pode se repetir. */
const txKey = (t: Txn) => `${t.id}|${t.at}|${t.amount}|${t.fromId}|${t.toId}`

let snap: Snapshot | null = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
})()
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(snap)) } catch { /* sem armazenamento */ } }

function take(s: GameState, alerts: AuditAlert[]): Snapshot {
  return { gameId: s.id, balances: Object.fromEntries(s.players.map((p) => [p.id, p.balance])), txns: s.txns.map(txKey), alerts }
}

/** Confere o estado novo contra o último visto. Devolve os alertas desta partida. */
export function audit(s: GameState | null): AuditAlert[] {
  if (!s || s.phase === 'LOBBY') return []
  if (!snap || snap.gameId !== s.id) { snap = take(s, []); save(); return [] }
  const prev = snap
  const nextKeys = s.txns.map(txKey)
  if (nextKeys.join() === prev.txns.join() && s.players.every((p) => prev.balances[p.id] === p.balance)) return prev.alerts

  const inNext = new Set(nextKeys)
  const inPrev = new Set(prev.txns)
  // Linhas antigas descartadas pelo limite do extrato não mexem em saldo. As que somem depois da
  // primeira linha que continua no extrato foram desfeitas pelo banqueiro ("Desfazer").
  const firstKept = prev.txns.findIndex((k) => inNext.has(k))
  const expected: Record<string, number> = { ...prev.balances }
  const move = (t: Txn, sign: number) => {
    if (t.fromId && t.fromId in expected) expected[t.fromId] -= sign * t.amount
    if (t.toId && t.toId in expected) expected[t.toId] += sign * t.amount
  }
  if (firstKept < 0 && prev.txns.length > 0) {
    // Nada em comum com o extrato anterior (aparelho ficou muito tempo fora): recomeça a conferência.
    snap = take(s, prev.alerts); save(); return snap.alerts
  }
  const undone = prev.txns.slice(firstKept).filter((k) => !inNext.has(k))
  if (undone.length) {
    // Não temos mais o conteúdo dessas linhas, só a chave: valor, de quem e para quem estão nela.
    for (const k of undone) {
      const [, , amount, fromId, toId] = k.split('|')
      move({ amount: Number(amount), fromId: fromId === 'null' ? null : fromId, toId: toId === 'null' ? null : toId } as Txn, -1)
    }
  }
  for (const t of s.txns) if (!inPrev.has(txKey(t))) move(t, 1)

  const changes = s.players
    .filter((p) => p.id in expected && expected[p.id] !== p.balance)
    .map((p) => ({ playerId: p.id, name: p.name, diff: p.balance - expected[p.id] }))
  const alerts = changes.length ? [...prev.alerts, { id: `${s.id}-${s.version}`, at: Date.now(), changes }] : prev.alerts
  snap = take(s, alerts)
  save()
  return alerts
}

/** Esconde os alertas já vistos neste aparelho. */
export function dismissAudit() {
  if (snap) { snap = { ...snap, alerts: [] }; save() }
}
