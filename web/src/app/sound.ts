// Sons discretos, feitos no próprio navegador (Web Audio): nenhum arquivo para baixar.
import { useSyncExternalStore } from 'react'

export type ClickSound = 'suave' | 'madeira' | 'cristal'
export const CLICKS: { value: ClickSound; label: string }[] = [
  { value: 'suave', label: 'Suave' },
  { value: 'madeira', label: 'Madeira' },
  { value: 'cristal', label: 'Cristal' },
]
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
function tone(a: AudioContext, t: number, type: OscillatorType, f1: number, f2: number, v: number, dec: number) {
  const o = a.createOscillator(); const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f1, t)
  o.frequency.exponentialRampToValueAtTime(f2, t + dec)
  env(g, t, v, 0.002, dec)
  o.connect(g).connect(a.destination)
  o.start(t); o.stop(t + dec + 0.05)
}
function knock(a: AudioContext, t: number, f: number, q: number, v: number, dec: number) {
  const s = a.createBufferSource(); const bp = a.createBiquadFilter(); const g = a.createGain()
  s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q
  env(g, t, v, 0.001, dec)
  s.connect(bp).connect(g).connect(a.destination)
  s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.05)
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

// Botões de ação tocam o clique; campos, links pequenos e o botão dos dados (que tem som próprio) não.
const CLICKABLE = '.btn-primary, .btn-secondary, .btn-gold, .btn-bankrupt, .quick button, .tabs button, button.desk-nav, .choice, .switch, .text-size-opts button, button.row, .iconbtn'
export function installClickSounds() {
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.(CLICKABLE) as HTMLButtonElement | null
    if (!el || el.disabled || el.closest('[data-sound="off"]')) return
    playClick()
  }, true)
}
