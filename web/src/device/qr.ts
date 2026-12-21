// QR codes: entrar na mesa e pagar uma cobrança sem NFC.
import QRCode from 'qrcode'
import jsQR from 'jsqr'

export const appUrl = () => `${location.origin}${import.meta.env.BASE_URL}`
export const tableUrl = (code: string) => `${appUrl()}?mesa=${code}`
export const chargeUrl = (code: string, chargeId: string) => `${appUrl()}?mesa=${code}&cobranca=${chargeId}`

/** SVG do QR em verde-noite sobre marfim, como no design. */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0E1512', light: '#F2EDE3' } })
}

export function parseLink(text: string): { mesa?: string; cobranca?: string } {
  try {
    const u = new URL(text)
    return { mesa: u.searchParams.get('mesa') ?? undefined, cobranca: u.searchParams.get('cobranca') ?? undefined }
  } catch { return {} }
}

/** Abre a câmera traseira e lê QR codes até ser cancelado. */
export function scanQr(video: HTMLVideoElement, onText: (t: string) => void, onError: (m: string) => void): () => void {
  let stream: MediaStream | null = null
  let raf = 0
  let stopped = false
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const tick = () => {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth) {
      const w = Math.min(640, video.videoWidth)
      const h = Math.round((video.videoHeight / video.videoWidth) * w)
      canvas.width = w; canvas.height = h
      ctx.drawImage(video, 0, 0, w, h)
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
      if (code?.data) { onText(code.data); return }
    }
    raf = requestAnimationFrame(tick)
  }
  navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    .then((s) => {
      if (stopped) { s.getTracks().forEach((t) => t.stop()); return }
      stream = s
      video.srcObject = s
      video.setAttribute('playsinline', 'true')
      video.play().catch(() => {})
      raf = requestAnimationFrame(tick)
    })
    .catch(() => onError('Permita o uso da câmera para ler o QR code.'))
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
    stream?.getTracks().forEach((t) => t.stop())
  }
}
