import { useState } from 'react'
import { saveBoard } from '../app/boards'
import { useDesk } from '../app/media'
import { useStore } from '../app/store'
import {
  type BuildMode, blankSpec, type CustomGroup, type CustomProp, type CustomSpec, GROUP_COLORS, defaultCompanyScale, defaultRailRents,
  encodeSpec, levelNames, newGroup, refresh, toPreset,
} from '../game/custom'
import { defaultConfig, type GameConfig } from '../game/model'
import { IClose } from '../ui/icons'
import { MoneyInput, Switch, TopBar, money } from '../ui/kit'
import { EditableRow } from './Setup'

/** Aplica um tabuleiro personalizado às regras da mesa. */
export function applySpec(cfg: GameConfig, spec: CustomSpec): GameConfig {
  return { ...cfg, moneyOnly: false, boardId: spec.id, customBoard: toPreset(spec), startMoney: spec.startMoney, salary: spec.salary, bail: spec.bail }
}

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button aria-label={`Menos ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span className="num">{value}</span>
      <button aria-label={`Mais ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </span>
  )
}

/** Editor de tabuleiro personalizado: grupos de cor, propriedades, companhias, ferrovias e modo das construções. */
export function BoardEditorScreen() {
  const app = useStore()
  const desk = useDesk()
  const [spec, setSpecRaw] = useState<CustomSpec>(() => app.editingSpec ?? blankSpec())
  const [open, setOpen] = useState<string | null>(null)
  const [palette, setPalette] = useState<string | null>(null)
  const set = (next: CustomSpec, recalc = false) => setSpecRaw(recalc ? refresh(next) : next)
  const setGroup = (gi: number, g: CustomGroup, recalc = false) => set({ ...spec, groups: spec.groups.map((x, i) => (i === gi ? g : x)) }, recalc)
  const setProp = (gi: number, pi: number, p: CustomProp) => setGroup(gi, { ...spec.groups[gi], props: spec.groups[gi].props.map((x, i) => (i === pi ? p : x)) })
  const levels = levelNames(spec.mode)
  const total = spec.groups.reduce((a, g) => a + g.props.length, 0)

  const save = () => {
    if (total === 0) { app.say('Coloque pelo menos uma propriedade'); return }
    saveBoard(spec)
    app.editingConfig = applySpec(app.editingConfig ?? app.draftConfig ?? defaultConfig(), spec)
    app.say('Tabuleiro salvo neste aparelho')
    app.back()
  }
  const share = async () => {
    const code = await encodeSpec(spec)
    try {
      if (navigator.share && !desk) await navigator.share({ title: spec.name, text: code })
      else { await navigator.clipboard.writeText(code); app.say('Código copiado. Cole em “Importar código” no outro aparelho.') }
    } catch { /* cancelou */ }
  }

  return (
    <div className={'screen editor' + (desk ? ' wide' : '')}>
      <TopBar title="Tabuleiro personalizado" />
      <div className="field" style={{ marginTop: '1.25rem' }}>
        <label>Nome do tabuleiro</label>
        <input value={spec.name} maxLength={40} onChange={(e) => set({ ...spec, name: e.target.value })} />
      </div>

      <div className="overline" style={{ marginTop: '1.25rem' }}>Construções</div>
      <div role="group" aria-label="Construções" style={{ marginTop: '0.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        {([['BI', 'Casa → Hotel → Shopping', 'como no Banco Imobiliário'], ['MONO', '1 a 4 casas → Hotel', 'como no Monopoly']] as [BuildMode, string, string][]).map(([m, t, sub]) => (
          <button key={m} aria-pressed={spec.mode === m} className={'choice' + (spec.mode === m ? ' sel' : '')} onClick={() => set({ ...spec, mode: m }, true)}>{t}<small>{sub}</small></button>
        ))}
      </div>
      <div className="panel" style={{ marginTop: '0.75rem' }}>
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Aluguel em dobro com grupo completo</div><div className="caption">Só no terreno sem construção</div></div>
          <Switch label="Aluguel em dobro" checked={spec.doubleRent} onChange={(v) => set({ ...spec, doubleRent: v })} />
        </div>
        <EditableRow label="Saldo inicial" value={spec.startMoney} onChange={(v) => set({ ...spec, startMoney: v })} />
        <EditableRow label="Pró-labore no Início" value={spec.salary} onChange={(v) => set({ ...spec, salary: v })} />
        <EditableRow label="Fiança da Detenção" value={spec.bail} onChange={(v) => set({ ...spec, bail: v })} />
      </div>

      <div className="overline" style={{ marginTop: '1.5rem' }}>Grupos de cor · {total} {total === 1 ? 'propriedade' : 'propriedades'}</div>
      <p className="caption" style={{ marginTop: '0.25rem' }}>Os valores são calculados pela posição no tabuleiro, do primeiro grupo (mais barato) ao último. Toque no valor para mudar.</p>
      {spec.groups.map((g, gi) => (
        <div key={g.id} className="panel ed-group" style={{ marginTop: '0.625rem', borderLeftColor: g.color }}>
          <div className="ed-head">
            <button className="swatch" style={{ background: g.color }} aria-label={`Cor do grupo ${g.name}`} onClick={() => setPalette(palette === g.id ? null : g.id)} />
            <input className="mini-input" value={g.name} maxLength={24} aria-label="Nome do grupo" onChange={(e) => setGroup(gi, { ...g, name: e.target.value })} />
            <Stepper label="propriedades" value={g.props.length} min={1} max={6} onChange={(n) => setGroup(gi, { ...g, props: n > g.props.length ? [...g.props, { name: '', price: 0, rents: [], buildCost: 0, auto: true }] : g.props.slice(0, n) }, true)} />
            <button className="iconbtn sm" aria-label={`Apagar grupo ${g.name}`} disabled={spec.groups.length <= 1} onClick={async () => { if (await app.ask(`Apagar o grupo ${g.name}?`)) set({ ...spec, groups: spec.groups.filter((_, i) => i !== gi) }, true) }}><IClose size={16} /></button>
          </div>
          {palette === g.id && (
            <div className="palette">
              {GROUP_COLORS.map((c) => <button key={c} className={'swatch' + (c === g.color ? ' on' : '')} style={{ background: c }} aria-label={`Cor ${c}`} onClick={() => { setGroup(gi, { ...g, color: c }); setPalette(null) }} />)}
              <label className="swatch other" aria-label="Outra cor">+<input type="color" value={g.color} onChange={(e) => setGroup(gi, { ...g, color: e.target.value })} /></label>
            </div>
          )}
          {g.props.map((p, pi) => {
            const key = `${g.id}-${pi}`
            return (
              <div key={pi}>
                <div className="ed-prop">
                  <input className="mini-input" placeholder={`${g.name} ${pi + 1}`} value={p.name} maxLength={32} aria-label={`Nome da propriedade ${pi + 1} do grupo ${g.name}`} onChange={(e) => setProp(gi, pi, { ...p, name: e.target.value })} />
                  <button className="link ed-val" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
                    {money(p.price)}<span className="caption"> · aluguel {money(p.rents[0] ?? 0)}</span>
                  </button>
                </div>
                {open === key && (
                  <div className="ed-values">
                    <MoneyInput label="Preço" value={p.price} selectOnFocus onChange={(v) => setProp(gi, pi, { ...p, price: v, auto: false })} />
                    <MoneyInput label="Custo de cada obra" value={p.buildCost} selectOnFocus onChange={(v) => setProp(gi, pi, { ...p, buildCost: v, auto: false })} />
                    {levels.map((l, li) => (
                      <MoneyInput key={l} label={`Aluguel · ${l}`} value={p.rents[li] ?? 0} selectOnFocus onChange={(v) => setProp(gi, pi, { ...p, rents: levels.map((_, j) => (j === li ? v : p.rents[j] ?? 0)), auto: false })} />
                    ))}
                    {!p.auto && <button className="link" style={{ gridColumn: '1 / -1', justifySelf: 'start' }} onClick={() => set({ ...spec, groups: spec.groups.map((x, i) => (i === gi ? { ...x, props: x.props.map((y, j) => (j === pi ? { ...y, auto: true } : y)) } : x)) }, true)}>Voltar aos valores automáticos</button>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
      <button className="btn-secondary" style={{ marginTop: '0.625rem' }} onClick={() => set({ ...spec, groups: [...spec.groups, newGroup(spec.groups.length)] }, true)}>Adicionar grupo de cor</button>

      <div className="overline" style={{ marginTop: '1.5rem' }}>Companhias</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        <div className="ed-head" style={{ padding: '0.625rem 1rem' }}>
          <span className="fill body">Quantidade</span>
          <Stepper label="companhias" value={spec.companies.length} min={0} max={6} onChange={(n) => set({
            ...spec,
            companies: n > spec.companies.length ? [...spec.companies, { name: '', price: 150_000, mult: 40_000 }] : spec.companies.slice(0, n),
            companyScale: spec.companyScale ? defaultCompanyScale(n).map((v, i) => spec.companyScale![i] ?? v) : null,
          })} />
        </div>
        {spec.companies.length > 0 && <>
          <div style={{ display: 'flex', gap: '0.5rem', padding: '0 1rem 0.625rem', flexWrap: 'wrap' }}>
            <button className={'chip' + (!spec.companyScale ? ' sel' : '')} onClick={() => set({ ...spec, companyScale: null })}>Multiplicador de cada uma</button>
            <button className={'chip' + (spec.companyScale ? ' sel' : '')} onClick={() => set({ ...spec, companyScale: defaultCompanyScale(spec.companies.length) })}>Cresce com quantas o dono tem</button>
          </div>
          <p className="caption" style={{ padding: '0 1rem 0.5rem', margin: 0 }}>Aluguel = soma dos dados × multiplicador.</p>
          {spec.companies.map((c, i) => (
            <div key={i} className="ed-line">
              <input className="mini-input" placeholder={`Companhia ${i + 1}`} value={c.name} maxLength={32} aria-label={`Nome da companhia ${i + 1}`} onChange={(e) => set({ ...spec, companies: spec.companies.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <div className="ed-pair">
                <MoneyInput label="Preço" value={c.price} selectOnFocus onChange={(v) => set({ ...spec, companies: spec.companies.map((x, j) => (j === i ? { ...x, price: v } : x)) })} />
                {!spec.companyScale && <MoneyInput label="Dados ×" value={c.mult} selectOnFocus onChange={(v) => set({ ...spec, companies: spec.companies.map((x, j) => (j === i ? { ...x, mult: v } : x)) })} />}
              </div>
            </div>
          ))}
          {spec.companyScale && (
            <div className="ed-values" style={{ borderTop: '1px solid var(--line)' }}>
              {spec.companyScale.map((v, i) => <MoneyInput key={i} label={`Dados × · com ${i + 1}`} value={v} selectOnFocus onChange={(nv) => set({ ...spec, companyScale: spec.companyScale!.map((x, j) => (j === i ? nv : x)) })} />)}
            </div>
          )}
        </>}
      </div>

      <div className="overline" style={{ marginTop: '1.5rem' }}>Ferrovias</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        <div className="ed-head" style={{ padding: '0.625rem 1rem' }}>
          <span className="fill body">Quantidade</span>
          <Stepper label="ferrovias" value={spec.railroads.length} min={0} max={6} onChange={(n) => set({
            ...spec,
            railroads: n > spec.railroads.length ? [...spec.railroads, { name: '', price: 200_000 }] : spec.railroads.slice(0, n),
            railRents: defaultRailRents(n).map((v, i) => spec.railRents[i] ?? v),
          })} />
        </div>
        {spec.railroads.map((r, i) => (
          <div key={i} className="ed-line">
            <input className="mini-input" placeholder={`Ferrovia ${i + 1}`} value={r.name} maxLength={32} aria-label={`Nome da ferrovia ${i + 1}`} onChange={(e) => set({ ...spec, railroads: spec.railroads.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
            <div className="ed-pair"><MoneyInput label="Preço" value={r.price} selectOnFocus onChange={(v) => set({ ...spec, railroads: spec.railroads.map((x, j) => (j === i ? { ...x, price: v } : x)) })} /></div>
          </div>
        ))}
        {spec.railroads.length > 0 && (
          <div className="ed-values" style={{ borderTop: '1px solid var(--line)' }}>
            {spec.railRents.slice(0, spec.railroads.length).map((v, i) => <MoneyInput key={i} label={`Aluguel · com ${i + 1}`} value={v} selectOnFocus onChange={(nv) => set({ ...spec, railRents: spec.railRents.map((x, j) => (j === i ? nv : x)) })} />)}
          </div>
        )}
      </div>

      <p className="caption" style={{ marginTop: '1rem' }}>Cartas de Sorte ou Revés não são cadastradas: use “Pagar ou receber outro valor” no Banco.</p>
      <div className="grow" style={{ minHeight: '1.25rem' }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.75rem' }}>
        <button className="btn-secondary" onClick={share}>Compartilhar código</button>
        <button className="btn-primary" onClick={save}>Salvar e usar</button>
      </div>
    </div>
  )
}
