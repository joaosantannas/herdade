import { THEMES, setTheme, useTheme } from '../app/theme'

/** Escolha do tema: Automático, Claro ou Escuro. */
export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const v = useTheme()
  return (
    <div className={'text-size' + (compact ? ' compact' : '')} role="radiogroup" aria-label="Tema">
      {compact ? <span className="caption">Tema</span> : <span className="body fill">Tema</span>}
      <span className="text-size-opts theme-opts">
        {THEMES.map((t) => (
          <button key={t.value} role="radio" aria-checked={v === t.value} className={v === t.value ? 'sel' : ''} onClick={() => setTheme(t.value)}>{t.label}</button>
        ))}
      </span>
    </div>
  )
}
