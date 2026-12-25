// Sons discretos, feitos no próprio navegador (Web Audio): nenhum arquivo para baixar.
import { useSyncExternalStore } from 'react'

export const CLICKS = [
  { value: 'suave', label: 'Suave' },
  { value: 'madeira', label: 'Madeira' },
  { value: 'cristal', label: 'Cristal' },
  { value: 'cofre', label: 'Cofre' },
  { value: 'carimbo', label: 'Carimbo' },
  { value: 'abaco', label: 'Ábaco' },
  { value: 'relogio', label: 'Relógio' },
  { value: 'caneta', label: 'Caneta' },
  { value: 'vidro', label: 'Toque de vidro' },
  { value: 'teclado', label: 'Teclado virtual' },
  { value: 'interruptor', label: 'Interruptor' },
  { value: 'pop', label: 'Pop de menu' },
  { value: 'confirmacao', label: 'Confirmação' },
  { value: 'mensagem', label: 'Mensagem' },
  { value: 'caixa', label: 'Caixa registradora' },
  { value: 'carta', label: 'Carta virando' },
  { value: 'fosco', label: 'Vidro fosco' },
  { value: 'gota', label: 'Gota de vidro' },
  { value: 'duplo', label: 'Duplo clique' },
] as const
export type ClickSound = (typeof CLICKS)[number]['value']
interface Prefs { on: boolean; click: ClickSound }
const KEY = 'herdade.sound'
const listeners = new Set<() => void>()
let prefs: Prefs = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Prefs> | null
    return { on: v?.on ?? true, click: CLICKS.some((c) => c.value === v?.click) ? v!.click! : 'suave' }
  } catch { return { on: true, click: 'suave' } }
})()

export function setSound(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* nada */ }
  listeners.forEach((l) => l())
}
export function useSound(): Prefs {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => prefs)
}

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null
function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

function env(g: GainNode, t: number, v: number, att: number, dec: number) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(v, t + att)
  g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec)
}
function tone(a: AudioContext, t: number, type: OscillatorType, f1: number, f2: number, v: number, dec: number, att = 0.002, lpf?: number) {
  const o = a.createOscillator(); const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f1, t)
  o.frequency.exponentialRampToValueAtTime(f2, t + dec)
  env(g, t, v, att, dec)
  let out: AudioNode = o.connect(g)
  if (lpf) { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpf; out = out.connect(lp) }
  out.connect(a.destination)
  o.start(t); o.stop(t + att + dec + 0.05)
  return o
}
function knock(a: AudioContext, t: number, f: number, q: number, v: number, dec: number, type: BiquadFilterType = 'bandpass', att = 0.001) {
  const s = a.createBufferSource(); const bp = a.createBiquadFilter(); const g = a.createGain()
  s.buffer = noise; bp.type = type; bp.frequency.value = f; bp.Q.value = q
  env(g, t, v, att, dec)
  s.connect(bp).connect(g).connect(a.destination)
  s.start(t, Math.random() * 0.5); s.stop(t + att + dec + 0.05)
}
const R = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

/** Som de um clique; `which` toca uma opção específica (prévia no menu). */
export function playClick(which?: ClickSound) {
  if (!prefs.on && !which) return
  const a = audio(); if (!a) return
  const t = a.currentTime
  switch (which ?? prefs.click) {
    case 'madeira': tone(a, t, 'triangle', 430, 300, 0.14, 0.05); knock(a, t, 1800, 2, 0.09, 0.025); return
    case 'cristal': tone(a, t, 'sine', 2600, 2600, 0.05, 0.14); tone(a, t, 'sine', 3900, 3900, 0.02, 0.09); return
    case 'cofre': knock(a, t, 2400, 10, 0.12, 0.015); knock(a, t + 0.004, 900, 6, 0.08, 0.03); tone(a, t, 'triangle', 220, 200, 0.03, 0.04); return
    case 'carimbo': knock(a, t, 260, 1.2, 0.22, 0.05, 'lowpass'); tone(a, t, 'sine', 140, 90, 0.07, 0.06); knock(a, t + 0.005, 1800, 1, 0.02, 0.02); return
    case 'abaco': knock(a, t, 1300, 9, 0.16, 0.035); tone(a, t, 'sine', 1300, 1250, 0.03, 0.04); return
    case 'relogio': knock(a, t, 5200, 12, 0.1, 0.008); tone(a, t, 'sine', 5200, 5200, 0.01, 0.02); return
    case 'caneta':
      knock(a, t, 3000, 6, 0.27, 0.02); knock(a, t + 0.045, 2600, 6, 0.21, 0.02)
      knock(a, t, 1500, 4, 0.12, 0.015); knock(a, t + 0.045, 1300, 4, 0.09, 0.015); return
    case 'vidro': tone(a, t, 'sine', 1800, 1700, 0.07, 0.03); knock(a, t, 6000, 1, 0.02, 0.006, 'highpass'); return
    case 'teclado': knock(a, t, 2200, 2.5, 0.14, 0.014); knock(a, t, 7000, 1, 0.02, 0.005, 'highpass'); return
    case 'interruptor': knock(a, t, 1600, 5, 0.12, 0.012); tone(a, t, 'triangle', 500, 480, 0.03, 0.02); knock(a, t + 0.06, 2200, 5, 0.09, 0.01); return
    case 'pop': tone(a, t, 'sine', 900, 300, 0.13, 0.05); return
    case 'confirmacao': tone(a, t, 'sine', 880, 880, 0.06, 0.07); tone(a, t + 0.07, 'sine', 1320, 1320, 0.06, 0.1); return
    case 'mensagem': {
      const o = tone(a, t, 'sine', 700, 1050, 0.1, 0.09, 0.004)
      const l = a.createOscillator(); const lg = a.createGain(); l.frequency.value = 30; lg.gain.value = 25
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + 0.15); return
    }
    case 'caixa':
      tone(a, t, 'sine', 2637, 2637, 0.035, 0.3); tone(a, t, 'sine', 3950, 3950, 0.012, 0.15)
      for (let i = 0; i < 4; i++) knock(a, t + 0.03 + i * 0.025, R(4500, 6000), 8, 0.03, 0.02)
      return
    case 'carta': knock(a, t, 2500, 0.8, 0.07, 0.04, 'bandpass', 0.015); knock(a, t + 0.05, 1200, 1.5, 0.06, 0.02); return
    case 'fosco': tone(a, t, 'sine', 2200, 2150, 0.06, 0.04, 0.002, 3000); knock(a, t, 1800, 3, 0.03, 0.01); return
    case 'gota': tone(a, t, 'sine', 1500, 1950, 0.06, 0.05); tone(a, t, 'sine', 3900, 3900, 0.006, 0.03); return
    case 'duplo':
      knock(a, t, 2000, 3, 0.08, 0.012); tone(a, t, 'sine', 500, 450, 0.02, 0.02)
      knock(a, t + 0.09, 2000, 3, 0.07, 0.012); tone(a, t + 0.09, 'sine', 500, 450, 0.018, 0.02); return
    default: tone(a, t, 'sine', 1100, 650, 0.12, 0.06)
  }
}

/** Dados chacoalhando no copo e caindo na mesa. */
export function playDice() {
  if (!prefs.on) return
  const a = audio(); if (!a) return
  const t = a.currentTime
  let x = 0
  for (let i = 0; i < 14; i++) { x += R(0.03, 0.06); knock(a, t + x, R(2500, 3800), 5, R(0.05, 0.1), 0.025) }
  knock(a, t + x + 0.12, 900, 4, 0.3, 0.06); tone(a, t + x + 0.12, 'sine', 260, 200, 0.06, 0.05)
  knock(a, t + x + 0.2, 1000, 4, 0.22, 0.06); tone(a, t + x + 0.2, 'sine', 280, 220, 0.05, 0.05)
}

let room: ConvolverNode | null = null
/** Sino de duas notas com um pouco de eco (opção B3): toca no celular de quem comprou quando a compra é aprovada. */
export function playApproved() {
  if (!prefs.on) return
  const a = audio(); if (!a) return
  if (!room) {
    const n = Math.floor(a.sampleRate * 1.2); const b = a.createBuffer(2, n, a.sampleRate)
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3) }
    room = a.createConvolver(); room.buffer = b
    const wet = a.createGain(); wet.gain.value = 0.22; room.connect(wet).connect(a.destination)
  }
  const bellNote = (t: number, f: number, v: number, d: number) => {
    const out = a.createGain(); out.connect(a.destination); out.connect(room!)
    for (const [m, k] of [[1, 1], [2, 0.28], [3, 0.1], [4.2, 0.05]]) {
      const o = a.createOscillator(); const g = a.createGain()
      o.type = 'sine'; o.frequency.value = f * m
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * k, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d / (m * 0.6 + 0.4))
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.1)
    }
  }
  const t = a.currentTime + 0.02
  bellNote(t, 1318.5, 0.16, 0.35)
  bellNote(t + 0.11, 1760, 0.17, 0.7)
}

// Botões de ação tocam o clique; campos, links pequenos e o botão dos dados (que tem som próprio) não.
const CLICKABLE = '.btn-primary, .btn-secondary, .btn-gold, .btn-bankrupt, .quick button, .tabs button, button.desk-nav, .choice, .switch, .text-size-opts button, button.row, .iconbtn'
export function installClickSounds() {
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.(CLICKABLE) as HTMLButtonElement | null
    if (!el || el.disabled || el.closest('[data-sound="off"]')) return
    playClick()
  }, true)
}

/** Aviso de algo novo na mesa (proposta recebida, leilão aberto, sua vez no leilão). */
export function playNotice(kind: 'proposal' | 'auction' | 'turn' = 'proposal') {
  if (!prefs.on) return
  const a = audio(); if (!a) return
  const t = a.currentTime + 0.02
  const bell = (at: number, f: number, v: number, d: number) => { tone(a, at, 'sine', f, f, v, d); tone(a, at, 'sine', f * 2, f * 2, v * 0.28, d * 0.6) }
  if (kind === 'turn') { bell(t, 1318.5, 0.12, 0.3); return }
  if (kind === 'auction') { [880, 1108.7, 1318.5].forEach((f, i) => bell(t + i * 0.1, f, 0.11, 0.4)); return }
  bell(t, 1174.7, 0.12, 0.3); bell(t + 0.16, 1568, 0.12, 0.4)
}
/** Fim do segurar para confirmar (compra e pagamento). */
export function playConfirm() {
  if (!prefs.on) return
  const a = audio(); if (!a) return
  const t = a.currentTime + 0.01
  tone(a, t, 'sine', 1760, 1760, 0.13, 0.18); tone(a, t, 'sine', 2637, 2637, 0.05, 0.14)
}
