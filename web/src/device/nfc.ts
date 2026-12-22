// Cartões Herdade com Web NFC (Chrome no Android). O navegador só lê e grava etiquetas NFC:
// não existe NFC entre dois celulares num site. Cada jogador usa um cartão ou adesivo NFC.

/* Tipos mínimos do Web NFC, que ainda não vêm no TypeScript. */
interface NDEFRecord { recordType: string; data?: DataView; encoding?: string }
interface NDEFReadingEvent extends Event { serialNumber: string; message: { records: NDEFRecord[] } }
interface NDEFReaderLike extends EventTarget {
  scan(opts?: { signal?: AbortSignal }): Promise<void>
  write(msg: { records: { recordType: string; data: string }[] }, opts?: { signal?: AbortSignal; overwrite?: boolean }): Promise<void>
}
declare global { interface Window { NDEFReader?: { new (): NDEFReaderLike } } }

const PREFIX = 'herdade:'

export const nfcSupported = (): boolean => typeof window !== 'undefined' && 'NDEFReader' in window

function readCardId(e: NDEFReadingEvent): string | null {
  for (const r of e.message.records ?? []) {
    if (r.recordType === 'text' && r.data) {
      const text = new TextDecoder(r.encoding || 'utf-8').decode(r.data)
      if (text.startsWith(PREFIX)) return text.slice(PREFIX.length)
    }
  }
  return e.serialNumber ? 'sn:' + e.serialNumber : null
}

/** O número de série do cartão nunca é guardado: vira um código embaralhado (SHA-256), que só serve para reconhecer o cartão. */
async function protect(id: string): Promise<string> {
  if (!id.startsWith('sn:')) return id
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('herdade-cartao:' + id.slice(3)))
  return 'h-' + [...new Uint8Array(bytes)].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function vibrate() { try { navigator.vibrate?.(120) } catch { /* sem vibração */ } }

/**
 * Fica lendo cartões até ser cancelado. Chame a partir de um toque do usuário: na primeira vez
 * o Chrome pede permissão de NFC.
 */
export function scanCards(onCard: (cardId: string) => void, onError: (msg: string) => void): () => void {
  const ctrl = new AbortController()
  if (!nfcSupported()) { onError('Este navegador não lê NFC. Use o Chrome no Android, ou o QR code.'); return () => {} }
  const reader = new window.NDEFReader!()
  let last = ''
  let lastAt = 0
  reader.addEventListener('reading', async (ev) => {
    const raw = readCardId(ev as NDEFReadingEvent)
    const id = raw ? await protect(raw) : null
    const now = Date.now()
    if (!id || (id === last && now - lastAt < 2500)) return
    last = id; lastAt = now
    vibrate()
    onCard(id)
  })
  reader.addEventListener('readingerror', () => onError('Não deu para ler o cartão. Afaste e encoste de novo.'))
  reader.scan({ signal: ctrl.signal }).catch((e: Error) => {
    if (ctrl.signal.aborted) return
    onError(e.name === 'NotAllowedError' ? 'Permita o NFC para este site nas permissões do Chrome.' : 'Ligue o NFC nas configurações do celular.')
  })
  return () => ctrl.abort()
}

/**
 * Grava um cartão novo. Usa o número de série do cartão quando ele existe; senão grava um código
 * Herdade no cartão. Devolve o id do cartão.
 */
export function enrollCard(onDone: (cardId: string) => void, onError: (msg: string) => void): () => void {
  const ctrl = new AbortController()
  if (!nfcSupported()) { onError('Este navegador não grava NFC. Use o Chrome no Android.'); return () => {} }
  const reader = new window.NDEFReader!()
  reader.addEventListener('reading', async (ev) => {
    const e = ev as NDEFReadingEvent
    let id = readCardId(e)
    if (!id) {
      id = crypto.randomUUID().slice(0, 12)
      try { await reader.write({ records: [{ recordType: 'text', data: PREFIX + id }] }, { signal: ctrl.signal }) }
      catch { onError('Não deu para gravar este cartão. Tente outro.'); return }
    }
    vibrate()
    ctrl.abort()
    onDone(await protect(id))
  })
  reader.scan({ signal: ctrl.signal }).catch((err: Error) => {
    if (ctrl.signal.aborted) return
    onError(err.name === 'NotAllowedError' ? 'Permita o NFC para este site nas permissões do Chrome.' : 'Ligue o NFC nas configurações do celular.')
  })
  return () => ctrl.abort()
}
