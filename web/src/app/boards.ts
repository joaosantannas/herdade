// Tabuleiros personalizados guardados neste aparelho (apagados junto com os outros dados do Herdade).
import type { CustomSpec } from '../game/custom'

const KEY = 'herdade.boards'

export function loadBoards(): CustomSpec[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
export function saveBoard(spec: CustomSpec) {
  const all = loadBoards().filter((b) => b.id !== spec.id)
  try { localStorage.setItem(KEY, JSON.stringify([{ ...spec, updatedAt: Date.now() }, ...all])) } catch { /* sem espaço */ }
}
export function deleteBoard(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify(loadBoards().filter((b) => b.id !== id))) } catch { /* nada */ }
}
