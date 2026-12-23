import { TEXT_SCALES, setTextScale, useTextScale } from '../app/textScale'

/** Escolha do tamanho do texto: três "A" de tamanhos crescentes. */
export function TextSizePicker({ compact = false }: { compact?: boolean }) {
  const v = useTextScale()
  return (
    <div className={'text-size' + (compact ? ' compact' : '')} role="radiogroup" aria-label="Tamanho do texto">
      {!compact && <span className="body fill">Tamanho do texto</span>}
      {compact && <span className="caption">Tamanho do texto</span>}
      <span className="text-size-opts">
        {TEXT_SCALES.map((t, i) => (
          <button key={t.value} role="radio" aria-checked={v === t.value} aria-label={t.label} title={t.label}
            className={v === t.value ? 'sel' : ''} onClick={() => setTextScale(t.value)}>
            <span style={{ fontSize: `${0.8 + i * 0.22}em` }}>A</span>
          </button>
        ))}
      </span>
    </div>
  )
}
