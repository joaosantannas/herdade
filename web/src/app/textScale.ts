// Tamanho do texto: segue o tamanho de letra do aparelho (quando o navegador repassa) e a escolha feita no Herdade.
// Todo o site é medido em rem, então mudar a letra-base aumenta textos, botões e espaços juntos.
import { useSyncExternalStore } from 'react'

export const TEXT_SCALES = [
  { value: 0.75, label: 'Muito pequeno' },
  { value: 0.9, label: 'Pequeno' },
  { value: 1, label: 'Normal' },
  { value: 1.15, label: 'Grande' },
  { value: 1.3, label: 'Muito grande' },
] as const

const KEY = 'herdade.textScale'
const listeners = new Set<() => void>()
let current = (() => {
  try { const v = Number(localStorage.getItem(KEY)); return TEXT_SCALES.some((t) => t.value === v) ? v : 1 } catch { return 1 }
})()

const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** No iPhone, o Safari só revela o "Tamanho do Texto" do sistema por esta fonte especial (17 px no padrão). */
function iosScale(): number {
  if (!isIos()) return 1
  const probe = document.createElement('span')
  probe.style.cssText = 'font: -apple-system-body; position: absolute; visibility: hidden'
  probe.textContent = 'A'
  document.body.appendChild(probe)
  const px = parseFloat(getComputedStyle(probe).fontSize) || 17
  probe.remove()
  return Math.min(Math.max(px / 17, 0.85), 2.2)
}

export function applyTextScale() {
  const f = current * iosScale()
  // Em porcentagem, para somar com o aumento que o Chrome do Android já aplica à letra-base.
  if (Math.abs(f - 1) < 0.01) document.documentElement.style.removeProperty('font-size')
  else document.documentElement.style.fontSize = `${(f * 100).toFixed(1)}%`
  markBig()
}

/** Marca quando a letra ficou grande demais para a largura da tela, para o layout se reorganizar. */
function markBig() {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  document.documentElement.toggleAttribute('data-text-big', innerWidth / root < 21)
}
addEventListener('resize', markBig)

export function setTextScale(v: number) {
  current = v
  try { localStorage.setItem(KEY, String(v)) } catch { /* sem armazenamento */ }
  applyTextScale()
  listeners.forEach((l) => l())
}

export function useTextScale() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => current)
}

// O iPhone pode mudar o tamanho do texto com o site em segundo plano.
document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTextScale() })
