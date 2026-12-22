import { useStore } from '../app/store'
import { nameOf, ownership } from '../game/model'
import * as R from '../game/rules'
import { IClose } from '../ui/icons'
import { KeyValue, Sheet, money } from '../ui/kit'
import { inkOn } from './Bank'

/** Carta de propriedade: todas as informações do imóvel, como no título do jogo. */
export function DeedCard({ deedId, onClose }: { deedId: string; onClose: () => void }) {
  const app = useStore()
  const s = app.state!
  const d = R.deed(s, deedId)
  const g = R.group(s, d.groupId)
  const ink = inkOn(g.color)
  const o = ownership(s, deedId)
  const inGroup = R.deedsInGroup(s, g.id)
  const ownerCount = o ? inGroup.filter((x) => ownership(s, x.id)?.ownerId === o.ownerId).length : 0
  const mine = o?.ownerId === app.myId
  const row = (k: string, v: string, current = false, extra?: string) => (
    <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)', color: current ? 'var(--gold)' : undefined }}>
      <span className="body" style={{ flex: 1, fontWeight: current ? 600 : 400 }}>{k}{current && <span className="caption" style={{ color: 'var(--gold)' }}> · atual</span>}</span>
      {extra !== undefined && <span className="caption num" style={{ width: 96, textAlign: 'right' }}>{extra}</span>}
      <span className="body num" style={{ width: 96, textAlign: 'right', fontWeight: 500 }}>{v}</span>
    </div>
  )
  return (
    <Sheet onClose={onClose}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <button className="iconbtn" aria-label="Fechar" onClick={onClose}><IClose size={18} /></button>
      </div>
      <div style={{ background: g.color, color: ink, borderRadius: 14, border: '1px solid var(--hairline-gold)', overflow: 'hidden' }}>
        <div style={{ height: 8, background: 'var(--gold)' }} />
        <div style={{ padding: '14px 20px 18px', textAlign: 'center' }}>
          <div className="overline" style={{ color: ink }}>{d.kind === 'COMPANY' ? 'Companhia' : 'Título de propriedade'}</div>
          <div style={{ marginTop: 6, fontFamily: 'var(--display)', fontSize: 30, lineHeight: '34px' }}>{d.name}</div>
          <div style={{ marginTop: 4, fontSize: 13, fontWeight: 500 }}>{d.kind === 'COMPANY' ? `${inGroup.length} companhias no tabuleiro` : `Grupo ${g.name.toLowerCase()} · ${inGroup.length} propriedades`}</div>
        </div>
      </div>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <KeyValue k="Dono" v={o ? `${nameOf(s, o.ownerId)}${mine ? ' (você)' : ''}` : 'Livre, à venda no banco'} />
        {o && d.kind !== 'COMPANY' && <KeyValue k="Do grupo" v={`${ownerCount} de ${inGroup.length}${ownerCount === inGroup.length ? ' · completo' : ''}`} />}
        {o?.mortgaged && <KeyValue k="Situação" v="Hipotecada" />}
        {o && <KeyValue k="Aluguel agora" v={d.kind === 'COMPANY' ? `dados × ${money(d.diceMultipliers![Math.min(ownerCount, d.diceMultipliers!.length) - 1])}` : money(R.rent(s, d.id))} strong />}
      </div>

      {d.levels && (
        <section style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <span className="overline" style={{ flex: 1 }}>Nível</span>
            <span className="overline" style={{ width: 96, textAlign: 'right' }}>Custo da obra</span>
            <span className="overline" style={{ width: 96, textAlign: 'right' }}>Aluguel</span>
          </div>
          {d.levels.map((l, i) => row(i === 0 ? 'Terreno' : l.name === 'Casa' ? '1 casa' : l.name, money(l.rent), !!o && o.level === i, i === 0 ? '—' : money(l.buildCost)))}
          <p className="caption" style={{ marginTop: 8 }}>O custo da obra é o valor para subir de um nível ao seguinte.</p>
        </section>
      )}
      {d.diceMultipliers && (
        <section style={{ marginTop: 20 }}>
          <div className="overline">Aluguel = soma dos dados ×</div>
          {d.diceMultipliers.map((m, i) => row(`${i + 1} ${i === 0 ? 'companhia' : 'companhias'} do mesmo dono`, money(m), !!o && ownerCount === i + 1))}
        </section>
      )}
      {d.railroadRents && (
        <section style={{ marginTop: 20 }}>
          <div className="overline">Aluguel</div>
          {d.railroadRents.map((m, i) => row(`${i + 1} do mesmo dono`, money(m), !!o && ownerCount === i + 1))}
        </section>
      )}

      <section style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <KeyValue k="Preço" v={money(d.price)} />
        {s.config.mortgageEnabled && <KeyValue k={`Hipoteca (recebe ${s.config.mortgageReceivePct}%)`} v={money(R.mortgageReceive(s, d))} />}
        {s.config.mortgageEnabled && <KeyValue k={`Quitar hipoteca (${s.config.mortgagePayoffPct}%)`} v={money(R.mortgagePayoff(s, d))} />}
        {d.levels && <KeyValue k={`Banco recompra construções por`} v={`${s.config.buildingBuybackPct}% do custo`} />}
      </section>

      {mine && d.kind === 'PROPERTY' && !app.state!.players.find((p) => p.id === app.myId)?.bankrupt && (
        <button className="btn-gold" style={{ marginTop: 20 }} onClick={() => { onClose(); app.go({ name: 'build', deedId }) }}>Construir aqui</button>
      )}
    </Sheet>
  )
}
