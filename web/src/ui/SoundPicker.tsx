import { CLICKS, playClick, setSound, useSound } from '../app/sound'
import { Switch } from './kit'

/** Sons: ligar ou desligar e escolher o clique dos botões (cada opção toca ao ser escolhida). */
export function SoundPicker() {
  const { on, click } = useSound()
  return (
    <div className="sound-picker" data-sound="off">
      <div className="sound-picker-top">
        <div className="fill"><div className="body">Sons</div><div className="caption">Cliques discretos nos botões e o som dos dados</div></div>
        <Switch label="Sons" checked={on} onChange={(v) => { setSound({ on: v }); if (v) playClick() }} />
      </div>
      {on && (
        <div className="text-size" role="radiogroup" aria-label="Clique dos botões" style={{ marginTop: '0.75rem' }}>
          <span className="body fill">Clique</span>
          <span className="text-size-opts theme-opts">
            {CLICKS.map((c) => (
              <button key={c.value} role="radio" aria-checked={click === c.value} className={click === c.value ? 'sel' : ''}
                onClick={() => { setSound({ click: c.value }); playClick(c.value) }}>{c.label}</button>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
