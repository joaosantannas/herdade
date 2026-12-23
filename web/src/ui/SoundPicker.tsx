import { CLICKS, type ClickSound, playClick, setSound, useSound } from '../app/sound'
import { IPlay } from './icons'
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
        <div className="sound-pick-row">
          <label className="body fill" htmlFor="click-sound">Clique</label>
          <select id="click-sound" className="mini-input" value={click} onChange={(e) => { const v = e.target.value as ClickSound; setSound({ click: v }); playClick(v) }}>
            {CLICKS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <button className="iconbtn sm" aria-label="Ouvir o clique escolhido" onClick={() => playClick(click)}><IPlay size={16} /></button>
        </div>
      )}
    </div>
  )
}
