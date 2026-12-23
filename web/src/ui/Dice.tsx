import { useEffect, useRef, useState } from 'react'
import { type DiceRoll, type DieSpec, type GameState, dieFaces, nameOf } from '../game/model'
import { useStore } from '../app/store'
import { useDesk } from '../app/media'
import { playDice } from '../app/sound'

// Posição dos pontos (em terços do quadrado) para as faces de 1 a 6.
const PIPS: Record<string, [number, number][]> = {
  '1': [[1, 1]],
  '2': [[0, 0], [2, 2]],
  '3': [[0, 0], [1, 1], [2, 2]],
  '4': [[0, 0], [2, 0], [0, 2], [2, 2]],
  '5': [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  '6': [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
}

/** Uma face: pontos no dado de 6, número nos outros numéricos, texto nos personalizados. */
export function DieFace({ spec, face, small }: { spec: DieSpec; face: string; small?: boolean }) {
  const pips = spec.kind === 'num' && spec.sides === 6 ? PIPS[face] : undefined
  return (
    <span className={'die' + (small ? ' sm' : '') + (spec.kind === 'custom' ? ' txt' : '')} role="img" aria-label={face}>
      {pips ? pips.map(([x, y], i) => <i key={i} style={{ left: `${26 + x * 24}%`, top: `${26 + y * 24}%` }} />) : <b>{face}</b>}
    </span>
  )
}

const RESULT = (r: DiceRoll, showSum: boolean) => {
  const walk = showSum && r.sum != null ? `Ande ${r.sum} ${r.sum === 1 ? 'casa' : 'casas'}` : ''
  switch (r.outcome) {
    case 'DOUBLES_AGAIN': return `Dupla. ${walk ? walk + ' e jogue' : 'Jogue'} de novo.`
    case 'THIRD_DOUBLES_JAIL': return 'Terceira dupla seguida: vá para a Detenção.'
    case 'LEFT_JAIL': return `Dupla: você saiu da Detenção.${walk ? ' ' + walk + '.' : ''}`
    case 'STAYED_IN_JAIL': return 'Sem dupla: você continua na Detenção.'
    default: return walk ? walk + '.' : ''
  }
}

const summary = (r: DiceRoll, showSum: boolean) =>
  r.faces.join(showSum && r.sum != null ? ' + ' : ' · ') + (showSum && r.sum != null && r.faces.length > 1 ? ` = ${r.sum}` : '')

/** Faces sorteadas só para a animação; o resultado de verdade vem do banqueiro. */
function useTumble(seq: number | undefined, specs: DieSpec[]) {
  const first = useRef(seq)
  const [tumble, setTumble] = useState<string[] | null>(null)
  useEffect(() => {
    if (seq == null || seq === first.current) return
    first.current = seq
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let n = 0
    const spin = () => specs.map((d) => { const f = dieFaces(d); return f[Math.floor(Math.random() * f.length)] })
    setTumble(spin())
    const id = window.setInterval(() => { n += 1; if (n >= 12) { window.clearInterval(id); setTumble(null) } else setTumble(spin()) }, 70)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq])
  return tumble
}

/** Bloco do topo do Painel: os dados de quem está na vez. */
export function DiceBox({ s }: { s: GameState }) {
  const app = useStore()
  const desk = useDesk()
  const dc = s.config.dice
  const roll = s.lastRoll && s.turnDice?.playerId === s.turnPlayerId && s.lastRoll.playerId === s.turnPlayerId ? s.lastRoll : null
  const tumble = useTumble(roll?.seq, dc?.dice ?? [])
  if (!dc?.enabled || s.phase !== 'PLAYING' || !s.turnPlayerId) return null
  const mine = s.turnPlayerId === app.myId
  const me = s.players.find((p) => p.id === app.myId)
  if (me?.bankrupt && mine) return null
  const canRoll = mine && (s.turnDice?.playerId !== app.myId || s.turnDice.canRoll)
  const faces = tumble ?? roll?.faces ?? dc.dice.map((d) => dieFaces(d)[0])
  const settled = !tumble && !!roll

  if (!mine) {
    if (!roll) return null
    return (
      <div className="dice-strip" aria-live="polite">
        <span style={{ display: 'flex' }}>{dc.dice.map((d, i) => <DieFace key={i} spec={d} face={faces[i]} small />)}</span>
        <span className="caption" style={{ color: 'var(--ink)' }}>
          {nameOf(s, roll.playerId)} tirou {settled ? summary(roll, dc.showSum) : '…'}{settled && roll.doubles ? ' · dupla' : ''}
        </span>
      </div>
    )
  }
  return (
    <section className="dice-box" aria-label="Dados">
      <div className="overline">Seus dados</div>
      <div className={'dice-row' + (settled || !roll ? '' : ' rolling')} style={{ opacity: roll || tumble ? 1 : 0.45 }}>
        {dc.dice.map((d, i) => <DieFace key={i} spec={d} face={faces[i]} />)}
        {settled && dc.showSum && roll!.sum != null && roll!.faces.length > 1 && <span className="dice-sum">= {roll!.sum}</span>}
      </div>
      <p className="caption dice-msg" aria-live="polite">{settled ? RESULT(roll!, dc.showSum) : tumble ? 'Rolando…' : 'Jogue os dados para começar a sua vez.'}</p>
      {canRoll && <button data-sound="off" className={desk ? 'btn-gold soft' : 'btn-primary'} disabled={!!tumble} onClick={() => { playDice(); app.dispatch({ t: 'rollDice' }) }}>{roll ? 'Jogar de novo' : 'Jogar dados'}</button>}
    </section>
  )
}
