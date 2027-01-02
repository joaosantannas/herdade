// Ícones de traço fino (1,5 em 24), os mesmos das telas do design.
import type { CSSProperties } from 'react'

type P = { size?: number; color?: string; style?: CSSProperties; strokeWidth?: number }
const mk = (paths: string[]) => ({ size = 20, color = 'currentColor', style, strokeWidth = 1.5 }: P) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={{ color, ...style }}>
    {paths.map((d) => <path key={d} d={d} />)}
  </svg>
)

export const IBack = mk(['M15 5l-7 7 7 7'])
export const IArrowRight = mk(['M5 12h14M13 6l6 6-6 6'])
export const IBackspace = mk(['M9 5h11v14H9l-6-7z', 'M12 9.5l5 5M17 9.5l-5 5'])
export const ICards = mk(['M3 8h15v11H3z', 'M6 8V5h15v11h-3', 'M3 12h15'])
export const IChevron = mk(['M9 6l6 6-6 6'])
export const IClose = mk(['M6 6l12 12M18 6L6 18'])
export const IDown = mk(['M12 19V5M6 13l6 6 6-6'])
export const IUp = mk(['M12 5v14M6 11l6-6 6 6'])
export const IPlay = mk(['M8 5v14l11-7z'])
export const ISwap = mk(['M4 8h13l-3-3M20 16H7l3 3'])
export const IBank = mk(['M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18'])
export const IHome = mk(['M4 11l8-7 8 7v9H4z'])
export const IStatement = mk(['M5 4h14v16H5zM8 9h8M8 13h8M8 17h5'])
export const IEstate = mk(['M3 21V10l6-4 6 4v11M15 21V13h6v8M7 14h4M7 17h4'])
/** Imobiliária: placa de "vende-se" com uma casa. */
export const IRealty = mk(['M5 21V3', 'M5 5h14', 'M9 5v2.5M17 5v2.5', 'M7.5 7.5h11v8h-11z', 'M10.5 13.5v-2.2l2.5-2 2.5 2v2.2z'])
export const IBuild = mk(['M4 21V10l8-6 8 6v11M9 21v-6h6v6'])
export const IBell = mk(['M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8', 'M10 20a2 2 0 0 0 4 0'])
export const ICheck = mk(['M5 12.5l4.5 4.5L19 7.5'])
export const IDoc = mk(['M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5'])
export const IQr = mk(['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2'])
export const INfc = mk(['M3 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM6 11h3M17.5 4.5a6 6 0 0 1 0 5M20.5 3a9 9 0 0 1 0 8'])
export const IList = mk(['M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'])
/** Tela de TV, para o modo telão. */
export const ITv = mk(['M3 5h18v12H3zM8 21h8M12 17v4'])
export const IDice = mk(['M4 4h16v16H4z', 'M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01'])
export const IGavel = mk(['M14 4l6 6M12 6l6 6M13 5l-6 6 4 4 6-6M9 13l-6 6M3 21h10'])

export function IGear({ size = 22, color = 'currentColor' }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </svg>
  )
}

/** Círculos de espera da maquininha, com um cartão no centro (tela Gravar cartões / Cobrar). */
export function NfcCardArt({ size = 112 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 112 112" fill="none" strokeLinecap="round">
      <circle cx="56" cy="56" r="54" stroke="var(--line-strong)" strokeWidth="1" />
      <circle cx="56" cy="56" r="38" stroke="var(--line-strong)" strokeWidth="1" />
      <rect x="34" y="42" width="44" height="28" rx="4" stroke="var(--gold)" strokeWidth="1.5" />
      <path d="M41 52h10M41 58h6" stroke="var(--gold)" strokeWidth="1.5" />
      <path d="M68 50a7 7 0 0 1 0 12M72 46a12 12 0 0 1 0 20" stroke="var(--gold)" strokeWidth="1.5" />
    </svg>
  )
}

/** Círculos de espera da tela Cobrar, como no design (celular com ondas). */
export function NfcPhoneArt({ size = 112 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 112 112" fill="none" strokeLinecap="round">
      <circle cx="56" cy="56" r="54" stroke="var(--line-strong)" strokeWidth="1" />
      <circle cx="56" cy="56" r="38" stroke="var(--line-strong)" strokeWidth="1" />
      <rect x="44" y="36" width="24" height="40" rx="4" stroke="var(--gold)" strokeWidth="1.5" />
      <path d="M74 46a14 14 0 0 1 0 20M80 40a22 22 0 0 1 0 32" stroke="var(--gold)" strokeWidth="1.5" />
    </svg>
  )
}
