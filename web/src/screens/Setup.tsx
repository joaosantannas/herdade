import { ThemePicker } from '../ui/ThemePicker'
import { TextSizePicker } from '../ui/TextSize'
import { SoundPicker } from '../ui/SoundPicker'
import { isTv } from './Tv'
import { useEffect, useRef, useState } from 'react'
import { useDesk } from '../app/media'
import { useStore } from '../app/store'
import type { ClientSession } from '../net/session'
import { enrollCard, nfcSupported } from '../device/nfc'
import { parseLink, qrSvg, scanQr, tableUrl } from '../device/qr'
import { boards } from '../game/data/boards'
import { type DiceConfig, type DieSpec, type GameConfig, type StockPreset, DIE_SIDES, MAX_DICE, defaultDice, diceSummable, withStock } from '../game/model'
import { boardById } from '../game/data/boards'
import { type CustomSpec, decodeSpec, templates } from '../game/custom'
import { baseBoard } from '../game/rules'
import { canRollOrder, orderByRolls, orderReady } from '../game/engine'
import { playDice } from '../app/sound'
import { deleteBoard, loadBoards, saveBoard } from '../app/boards'
import { applySpec } from './BoardEditor'
import { IChevron, IGear, IQr, ITv, NfcCardArt } from '../ui/icons'
import { Dot, MoneyInput, Monogram, Sheet, Switch, TextInput, TopBar, money, playerColor } from '../ui/kit'

/** Abertura: nome e escolha entre abrir ou entrar numa mesa. (Tela nova, não existe no design.) */
export function HomeScreen() {
  const app = useStore()
  const desk = useDesk()
  const [menu, setMenu] = useState(false)
  return (
    <div className="home-hero">
    <div className="screen home-panel">
      <div style={{ height: '2.25rem' }} />
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Monogram size={48} />
        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
          {(desk || isTv()) && <button className="iconbtn tv-icon" title="Abrir telão" aria-label="Abrir telão" onClick={() => app.go({ name: 'tvJoin' })}><ITv size={18} /></button>}
          <button className="iconbtn" title="Configurações" aria-label="Configurações" aria-haspopup="dialog" onClick={() => setMenu(true)}><IGear size={20} /></button>
        </div>
      </div>
      <div className="display-xl" style={{ marginTop: '1.25rem' }}>Herdade</div>
      <div className="caption">Private banking para quem joga grande.</div>
      <p className="body home-desc">Controle o dinheiro da partida pelo celular: cobranças, aluguéis, hipotecas, leilões e cartões por aproximação, sem notas de papel.</p>
      {!desk && !isTv() ? <div className="home-photo" role="img" aria-label="Homem sorrindo sentado numa poltrona, olhando o celular" style={{ ['--photo-dark' as string]: `url(${import.meta.env.BASE_URL}home-celular.webp)`, ['--photo-light' as string]: `url(${import.meta.env.BASE_URL}home-celular-claro.webp)` }} /> : <div className="grow" />}
      <button className="btn-primary" style={{ marginTop: '1.5rem' }} onClick={() => app.go({ name: 'start' })}>Começar a jogar</button>
      <button className="btn-quiet" onClick={() => app.go({ name: 'howto' })}>Como funciona?</button>
      <p className="caption center version">Versão {__APP_VERSION__} · <a href={`${import.meta.env.BASE_URL}funcionalidades/`} className="ig-link">Funcionalidades</a> · © 2026 João Santanna · <a href="https://www.instagram.com/jogueherdade/" target="_blank" rel="noopener noreferrer" className="ig-link">@jogueherdade</a></p>
      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <div className="title">Configurações</div>
          <p className="caption" style={{ marginTop: '0.25rem' }}>Valem para este aparelho.</p>
          <div className="panel" style={{ marginTop: '1rem' }}>
            <div className="row"><ThemePicker /></div>
            <div className="row"><TextSizePicker /></div>
            <div className="row"><SoundPicker /></div>
            <a className="row" href="https://www.instagram.com/jogueherdade/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}><span className="fill body">Siga no Instagram</span><span className="caption" style={{ marginRight: '0.375rem' }}>@jogueherdade</span><IChevron size={18} /></a>
            <button className="row" onClick={() => { setMenu(false); app.go({ name: 'privacy' }) }}><span className="fill body">Privacidade</span><IChevron size={18} /></button>
            <button className="row" onClick={() => { if (confirm('Apagar tudo o que o Herdade guardou neste aparelho? Seu apelido e as partidas salvas serão apagados.')) app.wipe() }}><span className="fill body neg">Apagar meus dados deste aparelho</span><IChevron size={18} /></button>
          </div>
          <p className="caption center version">Herdade · versão {__APP_VERSION__} · © 2026 João Santanna</p>
        </Sheet>
      )}
    </div>
    </div>
  )
}

/** Começar a jogar: apelido e as três formas de entrar. */
export function StartScreen() {
  const app = useStore()
  const [name, setName] = useState(app.myName)
  const go = (next: () => void) => { if (!name.trim()) return app.say('Digite seu apelido'); app.setName(name); next() }
  return (
    <div className="home-hero side-hero">
    <div className="screen home-panel config-panel">
      <TopBar title="Começar a jogar" />
      <h1 className="h1" style={{ marginTop: '1.25rem' }}>Quem vai jogar?</h1>
      <p className="lead">Escolha como os outros vão te ver e depois abra uma mesa ou entre na de alguém.</p>
      <div style={{ height: '1.25rem' }} />
      <TextInput label="Seu apelido na mesa" value={name} onChange={(v) => setName(v.slice(0, 16))} placeholder="Como os outros vão te ver" />
      <p className="caption" style={{ marginTop: '0.375rem' }}>Use um apelido, não seu nome completo. <a href="#" onClick={(e) => { e.preventDefault(); app.go({ name: 'privacy' }) }}>Privacidade</a></p>
      <div className="grow" style={{ minHeight: '2rem' }} />
      <button className="btn-primary" onClick={() => go(() => app.go({ name: 'configure' }))}>Abrir uma mesa</button>
      <button className="btn-secondary" style={{ marginTop: '0.75rem' }} onClick={() => go(() => app.go({ name: 'join' }))}>Entrar numa mesa</button>
      <button className="btn-quiet" onClick={() => { if (name.trim()) app.setName(name); app.experiment() }}>Experimentar</button>
      <p className="caption center" style={{ marginTop: '1rem' }}>Quem abre a mesa é o banqueiro: o aparelho dele guarda os saldos e aprova as operações com o banco.</p>
      <p className="caption center" style={{ marginTop: '0.5rem' }}>Para jogar em família: crianças devem usar com um adulto responsável.</p>
    </div>
    </div>
  )
}

/** Entrando numa mesa: enquanto o aparelho procura o banqueiro. */
export function ConnectingScreen() {
  const app = useStore()
  const ses = app.session as (ClientSession | null)
  const code = ses?.tableCode ?? ''
  const pretty = code.slice(0, 3) + ' ' + code.slice(3)
  const notFound = ses?.status === 'offline'
  const slow = notFound && (ses?.misses ?? 0) >= 3
  return (
    <div className="home-hero side-hero">
    <div className="screen home-panel config-panel">
      <TopBar title="Entrar numa mesa" onBack={() => app.leave()} />
      <div className="connecting" role="status" aria-live="polite">
        <span className="connecting-ring" aria-hidden="true" />
        <div className="overline" style={{ marginTop: '1.5rem' }}>Mesa</div>
        <div className="connecting-code">{pretty}</div>
        <p className="lead center" style={{ marginTop: '0.75rem' }}>{notFound ? 'Procurando o banqueiro…' : 'Conectando à mesa…'}</p>
        {notFound && (
          <div className="panel connecting-tips">
            <div className="body" style={{ fontWeight: 600 }}>{slow ? 'A mesa ainda não apareceu' : 'Ainda não achamos esta mesa'}</div>
            <ul className="caption">
              <li>Confira se o número é o mesmo da tela do banqueiro.</li>
              <li>O site precisa estar aberto e na tela no aparelho do banqueiro (não minimizado nem com a tela apagada).</li>
              <li>Os dois aparelhos precisam de internet.</li>
              {slow && <li>Se não aparecer, peça para o banqueiro fechar e abrir o site de novo: a mesa volta com o mesmo número.</li>}
            </ul>
            <p className="caption" style={{ margin: '0.5rem 0 0' }}>Continuamos tentando sozinhos.</p>
          </div>
        )}
      </div>
      <div className="grow" />
      <button className="btn-secondary" onClick={() => app.leave()}>Cancelar</button>
    </div>
    </div>
  )
}

/** 8 · Configurar partida */
export function ConfigureScreen() {
  const app = useStore()
  const inLobby = !!app.state && app.state.phase === 'LOBBY'
  const [cfg, setCfg] = useState<GameConfig>(() => { const c = app.editingConfig ?? (inLobby ? app.state!.config : app.draftConfig); app.editingConfig = null; return c })
  const [picker, setPicker] = useState(false)
  const custom = !cfg.moneyOnly && !!cfg.customBoard && cfg.customBoard.id === cfg.boardId
  const pickBoard = (id: string) => {
    const b = boardById(id)
    setCfg({ ...cfg, moneyOnly: false, customBoard: undefined, boardId: id, startMoney: b.startMoney, salary: b.salary, bail: b.bail, maxJailRounds: b.maxJailRounds })
  }
  const stock = (p: StockPreset) => setCfg(withStock(cfg, p))
  const confirm = () => {
    const bad = cfg.dice?.enabled && cfg.dice.dice.some((d) => d.kind === 'custom' && d.faces.filter((f) => f.trim()).length < 2)
    if (bad) return app.say('Cada dado personalizado precisa de pelo menos 2 faces')
    const c: GameConfig = cfg.dice ? { ...cfg, dice: { ...cfg.dice, dice: cfg.dice.dice.map((d): DieSpec => (d.kind === 'custom' ? { kind: 'custom', faces: d.faces.map((f) => f.trim()).filter(Boolean) } : d)) } } : cfg
    if (inLobby) { app.dispatch({ t: 'updateConfig', config: c }); app.back() }
    else { app.draftConfig = c; app.host(c) }
  }
  const boardLabel = (id: string, name: string) => (id === 'bi-junior' ? <>Banco<br />Imobiliário</> : name)

  return (
    <div className="home-hero side-hero">
    <div className="screen home-panel config-panel">
      <TopBar title="Nova partida" />
      <h1 className="h1" style={{ marginTop: '1.25rem' }}>Regras da mesa</h1>

      <div className="overline" style={{ marginTop: '1.25rem' }}>Tabuleiro</div>
      <div role="group" aria-label="Tabuleiro" style={{ marginTop: '0.5rem', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
        {boards.map((b) => (
          <button key={b.id} aria-pressed={!cfg.moneyOnly && !custom && cfg.boardId === b.id} className={'choice' + (!cfg.moneyOnly && !custom && cfg.boardId === b.id ? ' sel' : '')} onClick={() => pickBoard(b.id)}>
            {boardLabel(b.id, b.name)}
          </button>
        ))}
        <button aria-pressed={custom} className={'choice' + (custom ? ' sel' : '')} onClick={() => setPicker(true)}>Personalizado<small>{custom ? cfg.customBoard!.name : 'monte o seu'}</small></button>
        <button aria-pressed={!!cfg.moneyOnly} className={'choice' + (cfg.moneyOnly ? ' sel' : '')}
          onClick={() => !cfg.moneyOnly && setCfg({ ...cfg, moneyOnly: true, mortgageEnabled: false, auctionEnabled: false })}>Apenas transações<small>só dinheiro</small></button>
      </div>
      {custom && <p className="caption" style={{ marginTop: '0.5rem' }}>{cfg.customBoard!.deeds.length} títulos · <a href="#" onClick={(e) => { e.preventDefault(); const sp = loadBoards().find((b) => b.id === cfg.boardId); if (!sp) { app.say('Este tabuleiro não está guardado neste aparelho'); return } app.editingConfig = cfg; app.editingSpec = sp; app.go({ name: 'boardEditor' }) }}>Editar tabuleiro</a></p>}
      {picker && <CustomPicker cfg={cfg} onClose={() => setPicker(false)} onPick={(c) => { setCfg(c); setPicker(false) }} />}
      {cfg.moneyOnly && <p className="caption" style={{ marginTop: '0.5rem' }}>Só as transações de dinheiro entre jogadores e com o banco. Imobiliária, Construtora, Negociar, Detenção e falência ficam desligadas.</p>}

      {!cfg.moneyOnly && <>
      <div className="overline" style={{ marginTop: '1.25rem' }}>Estoque de construções</div>
      <div role="group" aria-label="Estoque de construções" className="choice-list" style={{ marginTop: '0.5rem' }}>
        <button aria-pressed={cfg.stockPreset === 'UNLIMITED'} className={'choice' + (cfg.stockPreset === 'UNLIMITED' ? ' sel' : '')}  onClick={() => stock('UNLIMITED')}>Banco Imobiliário<small>sem limite</small></button>
        <button aria-pressed={cfg.stockPreset === 'MONOPOLY'} className={'choice' + (cfg.stockPreset === 'MONOPOLY' ? ' sel' : '')}  onClick={() => stock('MONOPOLY')}>Monopoly<small>32 · 12</small></button>
        <button aria-pressed={cfg.stockPreset === 'CUSTOM'} className={'choice' + (cfg.stockPreset === 'CUSTOM' ? ' sel' : '')}  onClick={() => stock('CUSTOM')}>Personalizada<small>você define</small></button>
      </div>
      {cfg.stockPreset !== 'UNLIMITED' && baseBoard(cfg).deeds.some((d) => d.levels?.some((l) => l.kind === 'SHOPPING')) && <p className="caption" style={{ marginTop: '0.5rem' }}>Com estoque limitado, cada terreno recebe até 4 casas e depois 1 hotel no lugar delas, com aluguéis na proporção do Monopoly.</p>}
      {cfg.stockPreset === 'CUSTOM' && (
        <div style={{ marginTop: '0.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <TextInput label="Casas" inputMode="numeric" value={String(cfg.houseStock ?? '')} onChange={(v) => setCfg({ ...cfg, houseStock: Number(v.replace(/\D/g, '')) || 0 })} />
          <TextInput label="Hotéis" inputMode="numeric" value={String(cfg.hotelStock ?? '')} onChange={(v) => setCfg({ ...cfg, hotelStock: Number(v.replace(/\D/g, '')) || 0 })} />
        </div>
      )}
      </>}

      <div className="panel" style={{ marginTop: '1.25rem' }}>
        <EditableRow label="Saldo inicial" value={cfg.startMoney} onChange={(v) => setCfg({ ...cfg, startMoney: v })} />
        <EditableRow label="Pró-labore no Início" value={cfg.salary} onChange={(v) => setCfg({ ...cfg, salary: v })} />
        {!cfg.moneyOnly && <EditableRow label="Fiança da Detenção" value={cfg.bail} onChange={(v) => setCfg({ ...cfg, bail: v })} />}
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Hipoteca</div><div className="caption">{cfg.moneyOnly ? `Recebe ${cfg.mortgageReceivePct}% do valor digitado · quita com ${cfg.mortgagePayoffPct}%` : `Recebe ${cfg.mortgageReceivePct}% · quita com ${cfg.mortgagePayoffPct}%`}</div></div>
          <Switch label="Hipoteca" checked={cfg.mortgageEnabled} onChange={(v) => setCfg({ ...cfg, mortgageEnabled: v })} />
        </div>
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Leilão</div><div className="caption">{cfg.moneyOnly ? 'O banqueiro leiloa o que quiser' : 'Propriedade recusada vai a lance'}</div></div>
          <Switch label="Leilão" checked={cfg.auctionEnabled} onChange={(v) => setCfg({ ...cfg, auctionEnabled: v })} />
        </div>
      </div>

      <div className="overline" style={{ marginTop: '1.25rem' }}>Mesa</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Qualquer jogador aprova pedidos</div><div className="caption">{(cfg.approvals ?? 'banker') === 'anyone' ? 'Compras, cartas e demais pedidos: aprova quem estiver livre, menos quem pediu' : 'Só o banqueiro aprova; os pedidos dele, outro jogador'}</div></div>
          <Switch label="Qualquer jogador aprova pedidos" checked={(cfg.approvals ?? 'banker') === 'anyone'} onChange={(v) => setCfg({ ...cfg, approvals: v ? 'anyone' : 'banker' })} />
        </div>
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Ordem pelos dados</div><div className="caption">{cfg.orderByDice ? 'Antes de começar, cada um joga os dados: o maior resultado começa' : 'A ordem é a de entrada na mesa'}</div></div>
          <Switch label="Ordem pelos dados" checked={!!cfg.orderByDice} onChange={(v) => setCfg({ ...cfg, orderByDice: v })} />
        </div>
      </div>

      <DiceSettings cfg={cfg} setCfg={setCfg} />
      {!cfg.moneyOnly && baseBoard(cfg).cards.length > 0 && <>
        <div className="overline" style={{ marginTop: '1.25rem' }}>Cartas</div>
        <div className="panel" style={{ marginTop: '0.5rem' }}>
          <div className="row" style={{ padding: '0.625rem 1rem' }}>
            <div className="fill"><div className="body">Sorte ou Revés no app</div><div className="caption">{cfg.cardDeck ? 'O app sorteia a carta, sem repetir até todas saírem' : 'Cada um escolhe no app a carta física que tirou'}</div></div>
            <Switch label="Sorte ou Revés no app" checked={!!cfg.cardDeck} onChange={(v) => setCfg({ ...cfg, cardDeck: v })} />
          </div>
        </div>
      </>}

      <div className="grow" style={{ minHeight: '1.5rem' }} />
      <button className="btn-primary" onClick={confirm}>{inLobby ? 'Salvar regras' : 'Abrir a mesa'}</button>
      <p className="caption center version">Herdade · versão {__APP_VERSION__} · © 2026 João Santanna</p>
    </div>
    </div>
  )
}

/** Dados do app: ligar, quantos, quantas faces ou faces escritas, e se mostra a soma. */
function DiceSettings({ cfg, setCfg }: { cfg: GameConfig; setCfg: (c: GameConfig) => void }) {
  const dc = cfg.dice ?? { ...defaultDice(), enabled: false }
  const set = (d: Partial<DiceConfig>) => setCfg({ ...cfg, dice: { ...dc, ...d } })
  const setDie = (i: number, d: DieSpec) => set({ dice: dc.dice.map((x, j) => (j === i ? d : x)) })
  const pick = (i: number, v: string) => setDie(i, v === 'custom' ? { kind: 'custom', faces: ['Sim', 'Não'] } : { kind: 'num', sides: Number(v) })
  return (
    <>
      <div className="overline" style={{ marginTop: '1.25rem' }}>Dados</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        <div className="row" style={{ padding: '0.625rem 1rem' }}>
          <div className="fill"><div className="body">Dados do app</div><div className="caption">Aparecem para quem está na vez, e todos veem o resultado</div></div>
          <Switch label="Dados do app" checked={dc.enabled} onChange={(v) => set({ enabled: v })} />
        </div>
        {dc.enabled && <>
          {dc.dice.map((d, i) => (
            <div key={i} className="row dice-cfg">
              <div className="dice-cfg-top">
                <label className="body" htmlFor={`die-${i}`} style={{ flex: 1 }}>Dado {i + 1}</label>
                <select id={`die-${i}`} className="mini-input" value={d.kind === 'num' ? String(d.sides) : 'custom'} onChange={(e) => pick(i, e.target.value)}>
                  {DIE_SIDES.map((n) => <option key={n} value={n}>{n} faces</option>)}
                  <option value="custom">Faces escritas</option>
                </select>
                {dc.dice.length > 1 && <button className="iconbtn sm" aria-label={`Remover dado ${i + 1}`} onClick={() => set({ dice: dc.dice.filter((_, j) => j !== i) })}>×</button>}
              </div>
              {d.kind === 'custom' && (
                <input className="mini-input" aria-label={`Faces do dado ${i + 1}, separadas por vírgula`} placeholder="Faces separadas por vírgula" maxLength={200}
                  value={d.faces.join(', ')} onChange={(e) => setDie(i, { kind: 'custom', faces: e.target.value.split(',').map((f) => f.replace(/^\s+/, '').slice(0, 14)).slice(0, 20) })} />
              )}
            </div>
          ))}
          {dc.dice.length < MAX_DICE && (
            <button className="row" onClick={() => set({ dice: [...dc.dice, { kind: 'num', sides: 6 }] })}><span className="fill body gold">Adicionar dado</span><span className="gold" aria-hidden="true">+</span></button>
          )}
          {diceSummable(dc) && dc.dice.length > 1 && (
            <div className="row" style={{ padding: '0.625rem 1rem' }}>
              <div className="fill"><div className="body">Mostrar a soma</div><div className="caption">{dc.showSum ? 'Ex.: 3 + 5 = 8' : 'Cada dado separado: 3 · 5'}</div></div>
              <Switch label="Mostrar a soma" checked={dc.showSum} onChange={(v) => set({ showSum: v })} />
            </div>
          )}
        </>}
      </div>
      {dc.enabled && !cfg.moneyOnly && dc.dice.length > 1 && <p className="caption" style={{ marginTop: '0.5rem' }}>Dupla é quando todos os dados mostram a mesma face: joga de novo, a terceira seguida leva à Detenção, e na Detenção a dupla tira o jogador de lá.</p>}
    </>
  )
}

/** Lista de tabuleiros personalizados deste aparelho: escolher, criar, editar, importar ou apagar. */
function CustomPicker({ cfg, onClose, onPick }: { cfg: GameConfig; onClose: () => void; onPick: (c: GameConfig) => void }) {
  const app = useStore()
  const [list, setList] = useState(loadBoards)
  const [code, setCode] = useState('')
  const [importing, setImporting] = useState(false)
  const edit = (spec: CustomSpec) => { app.editingConfig = cfg; app.editingSpec = spec; app.go({ name: 'boardEditor' }) }
  const doImport = async () => {
    try { const sp = await decodeSpec(code); saveBoard(sp); setList(loadBoards()); onPick(applySpec(cfg, sp)); app.say(`“${sp.name}” importado`) }
    catch { app.say('Código inválido. Confira se copiou tudo.') }
  }
  return (
    <Sheet onClose={onClose}>
      <div className="title">Tabuleiros personalizados</div>
      <p className="caption" style={{ marginTop: '0.25rem' }}>Ficam guardados neste aparelho. Use “Compartilhar código” no editor para levar a outro.</p>
      {list.length > 0 && (
        <div className="panel" style={{ marginTop: '0.75rem' }}>
          {list.map((b) => (
            <div key={b.id} className="row" style={{ gap: '0.5rem' }}>
              <button className="fill" style={{ background: 'none', border: 0, color: 'var(--ink)', textAlign: 'left', padding: 0 }} onClick={() => onPick(applySpec(cfg, b))}>
                <span className="body" style={{ display: 'block', fontWeight: 500 }}>{b.name}</span>
                <span className="caption">{b.groups.reduce((a, g) => a + g.props.length, 0)} propriedades · {b.mode === 'BI' ? 'Casa, Hotel, Shopping' : '4 casas e Hotel'}</span>
              </button>
              <button className="link" onClick={() => edit(b)}>Editar</button>
              <button className="link" style={{ color: 'var(--ink-muted)' }} onClick={() => { if (confirm(`Apagar “${b.name}” deste aparelho?`)) { deleteBoard(b.id); setList(loadBoards()) } }}>Apagar</button>
            </div>
          ))}
        </div>
      )}
      <div className="overline" style={{ marginTop: '1rem' }}>Criar novo</div>
      <div style={{ marginTop: '0.5rem', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' }}>
        <button className="choice" onClick={() => edit(templates.bi())}>A partir do<br />Banco Imob.</button>
        <button className="choice" onClick={() => edit(templates.mono())}>A partir do<br />Monopoly</button>
        <button className="choice" onClick={() => edit(templates.blank())}>Do zero<small>8 grupos</small></button>
      </div>
      {importing ? (
        <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div className="field"><label>Código do tabuleiro</label><textarea rows={3} value={code} onChange={(e) => setCode(e.target.value)} placeholder="HERDADE1:…" /></div>
          <button className="btn-gold" disabled={!code.trim()} onClick={doImport}>Importar</button>
        </div>
      ) : <button className="link" style={{ marginTop: '0.75rem' }} onClick={() => setImporting(true)}>Importar código</button>}
    </Sheet>
  )
}

export function EditableRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [editing, setEditing] = useState(false)
  if (editing) return (
    <div className="row" style={{ display: 'block' }}>
      <MoneyInput label={label} value={value} onChange={onChange} autoFocus />
      <button className="link" onClick={() => setEditing(false)}>Pronto</button>
    </div>
  )
  return (
    <button className="row" onClick={() => setEditing(true)} aria-label={`${label}: ${money(value)}. Toque para editar`}>
      <span className="fill body">{label}</span>
      <span className="body num" style={{ fontWeight: 500 }}>{money(value)}</span>
    </button>
  )
}

/** Entrar numa mesa pelo número. (Tela nova, não existe no design; o QR da mesa já abre direto nela.) */
export function JoinScreen({ code: initial }: { code?: string }) {
  const app = useStore()
  const [code, setCode] = useState(initial ?? '')
  const [name, setName] = useState(app.myName)
  const digits = code.replace(/\D/g, '').slice(0, 6)
  const [scanning, setScanning] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!scanning || !video.current) return
    return scanQr(video.current, (text) => {
      const { mesa } = parseLink(text)
      const found = mesa ?? (/^\d{6}$/.test(text.replace(/\D/g, '')) ? text.replace(/\D/g, '') : null)
      if (!found) return app.say('Este QR code não é de uma mesa do Herdade')
      setCode(found); setScanning(false)
      if (name.trim()) { app.setName(name); app.join(found) } else app.say('Mesa encontrada. Agora digite seu nome.')
    }, (m) => { app.say(m); setScanning(false) })
  }, [scanning])
  const join = () => {
    if (!name.trim()) return app.say('Digite seu apelido')
    if (digits.length !== 6) return app.say('O número da mesa tem 6 dígitos')
    app.setName(name)
    app.join(digits)
  }
  return (
    <div className="home-hero side-hero">
    <div className="screen home-panel config-panel">
      <TopBar title="Entrar numa mesa" onBack={() => (app.stack.length > 1 ? app.back() : app.replace({ name: 'home' }))} />
      <h1 className="h1" style={{ marginTop: '1.75rem' }}>Qual é a mesa?</h1>
      <p className="lead">Confira o número na tela do banqueiro, ou aponte a câmera do celular para o QR code dele.</p>
      <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <TextInput label="Seu apelido na mesa" value={name} onChange={(v) => setName(v.slice(0, 16))} />
        <p className="caption" style={{ marginTop: '0.375rem' }}>Use um apelido, não seu nome completo. <a href="#" onClick={(e) => { e.preventDefault(); app.go({ name: 'privacy' }) }}>Privacidade</a></p>
        <TextInput label="Número da mesa" inputMode="numeric" value={digits.length > 3 ? digits.slice(0, 3) + ' ' + digits.slice(3) : digits} onChange={setCode} placeholder="000 000" maxLength={7} />
      </div>
      {scanning ? (
        <div style={{ marginTop: '1rem' }}>
          <div className="sunken-box" style={{ aspectRatio: '1 / 1', overflow: 'hidden', position: 'relative' }}>
            <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <div aria-hidden="true" style={{ position: 'absolute', inset: '15%', border: '1px solid var(--hairline-gold)', borderRadius: 6 }} />
          </div>
          <button className="link" style={{ marginTop: '0.625rem' }} onClick={() => setScanning(false)}>Cancelar leitura</button>
        </div>
      ) : (
        <button className="btn-secondary" style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.625rem' }} onClick={() => setScanning(true)}>
          <IQr size={20} color="var(--gold)" />Ler QR code da mesa
        </button>
      )}
      <div className="grow" />
      <button className="btn-primary" onClick={join}>Entrar na mesa</button>
    </div>
    </div>
  )
}

/** 1 · Entrar na partida (lobby) */
/** Ordem pelos dados: cada um joga no próprio aparelho; empate joga de novo só entre os empatados. */
function OrderDice() {
  const app = useStore()
  const s = app.state!
  const rolls = s.orderRolls ?? {}
  const ranked = orderByRolls(s)
  const canMe = canRollOrder(s, app.myId)
  const mine = rolls[app.myId] ?? []
  const ready = orderReady(s)
  return (
    <section className="order-dice">
      <div className="overline" style={{ marginTop: '1.5rem' }}>Ordem dos jogadores</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        {ranked.map((p, i) => {
          const r = rolls[p.id] ?? []
          const tie = r.length > 0 && canRollOrder(s, p.id)
          return (
            <div className="row" key={p.id} style={{ padding: '0.625rem 1rem' }}>
              <span className="num caption" style={{ width: '1.5rem', color: r.length && !tie ? 'var(--gold)' : undefined }}>{r.length && !tie ? `${i + 1}º` : '—'}</span>
              <Dot color={playerColor(p.colorIndex)} />
              <span className="fill body">{p.name}{p.id === app.myId ? ' (você)' : ''}</span>
              <span className="caption" style={{ marginRight: '0.5rem' }}>{r.length === 0 ? 'Falta jogar' : tie ? 'Empate: joga de novo' : ''}</span>
              <span className="body num" style={{ fontWeight: 600 }}>{r.length ? r.join(' · ') : ''}</span>
            </div>
          )
        })}
      </div>
      {canMe && s.players.some((p) => p.id === app.myId) && (
        <button className="btn-gold" style={{ marginTop: '0.75rem' }} data-sound="off" onClick={() => { playDice(); app.dispatch({ t: 'rollOrder' }) }}>{mine.length ? 'Desempatar: jogar dados' : 'Jogar dados para a ordem'}</button>
      )}
      <p className="caption" style={{ marginTop: '0.5rem' }}>{ready ? 'Ordem definida: começa quem tirou mais.' : 'Dois dados de seis lados. Quem tirar mais começa; empates jogam de novo.'}</p>
    </section>
  )
}

export function LobbyScreen() {
  const app = useStore()
  const s = app.state!
  const isHost = app.session?.isHost
  const [svg, setSvg] = useState('')
  useEffect(() => { qrSvg(tableUrl(s.tableCode)).then(setSvg) }, [s.tableCode])
  const code = s.tableCode.slice(0, 3) + ' ' + s.tableCode.slice(3)
  const board = baseBoard(s.config)
  const me = s.players.find((p) => p.id === app.myId)
  const desk = useDesk()

  const leave = () => { if (confirm(isHost ? 'Fechar a mesa? Os jogadores serão desconectados.' : 'Sair da mesa?')) app.leave() }
  const qrCard = (big: boolean) => (
    <div className="panel gold" style={{ marginTop: big ? 0 : 24, borderRadius: 'var(--radius-lg)', padding: big ? 32 : 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: big ? 20 : 16 }}>
      <div style={{ width: big ? 236 : 168, height: big ? 236 : 168, background: '#F2EDE3', borderRadius: 6, padding: '0.875rem' }} role="img" aria-label="QR code da mesa"
        dangerouslySetInnerHTML={{ __html: svg.replace('<svg', big ? '<svg width="208" height="208"' : '<svg width="140" height="140"') }} />
      <div className="center">
        <div className="overline">Número da mesa</div>
        <div style={{ marginTop: '0.25rem', fontFamily: 'var(--display)', fontSize: big ? 44 : 34, lineHeight: big ? '48px' : '38px', letterSpacing: '0.12em', color: 'var(--gold)' }}>{code}</div>
      </div>
      {big && <p className="caption" style={{ margin: 0, textAlign: 'center' }}>Aponte a câmera do celular para o código ou digite o número em “Entrar numa mesa”.</p>}
      {isHost && (app.session?.status === 'online'
        ? <span className="caption pos" role="status">● Pronta para receber jogadores</span>
        : <span className="caption gold" role="status">Conectando ao servidor… os outros só entram depois disso</span>)}
    </div>
  )
  const players = (
    <>
      <div style={{ marginTop: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div className="overline">À mesa · {s.players.length} de {s.config.maxPlayers}</div>
        <div className="caption">Saldo inicial {money(s.config.startMoney)}</div>
      </div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        {s.players.map((p) => (
          <div className="row" key={p.id}>
            <Dot color={playerColor(p.colorIndex)} />
            <span className="fill body">{p.name}{p.id === app.myId ? ' (você)' : ''}</span>
            {p.isBanker ? <span className="seal">Banqueiro</span>
              : p.connected ? <span className="caption pos">✓ {p.name.endsWith('a') ? 'conectada' : 'conectado'}</span>
              : <span className="caption">desconectado</span>}
          </div>
        ))}
      </div>
      <div className="caption" style={{ marginTop: '0.5rem' }}>{s.config.moneyOnly ? 'Apenas transações financeiras' : board.name}</div>
      {s.config.orderByDice && !s.config.sandbox && <OrderDice />}
    </>
  )
  const actions = me?.isBanker ? (
    <>
      <button className="btn-primary" disabled={s.players.length < 2 || (!!s.config.orderByDice && !s.config.sandbox && !orderReady(s))} onClick={() => app.dispatch({ t: 'start' })}>Começar partida</button>
      {s.config.orderByDice && !s.config.sandbox && s.players.length > 1 && !orderReady(s) && <p className={'caption' + (desk ? '' : ' center')} style={{ marginTop: '0.5rem' }}>Todos precisam jogar os dados antes de começar.</p>}
      <div style={{ marginTop: '0.875rem', display: 'flex', justifyContent: desk ? 'flex-start' : 'center', gap: '2rem', fontSize: '0.8125rem' }}>
        {!desk && <a href="#" onClick={(e) => { e.preventDefault(); app.go({ name: 'cards' }) }}>Gravar cartões</a>}
        <a href="#" onClick={(e) => { e.preventDefault(); app.go({ name: 'configure' }) }}>Regras</a>
      </div>
    </>
  ) : (
    <p className={'caption' + (desk ? '' : ' center')}>Aguardando o banqueiro começar a partida…</p>
  )

  if (desk) return (
    <div className="home-hero side-hero">
      <div className="screen home-panel lobby-panel">
        <TopBar title="Nova partida" onBack={leave} />
        <h1 className="h1" style={{ marginTop: '1.75rem' }}>{isHost ? 'A mesa está aberta' : 'Você está na mesa'}</h1>
        <p className="lead" style={{ maxWidth: '35rem' }}>Cada jogador entra pelo próprio celular ou computador. Quando todos estiverem na lista, {me?.isBanker ? 'comece a partida' : 'o banqueiro começa a partida'}.</p>
        <div className="lobby-grid">
          <div>
            {players}
            <div style={{ marginTop: '1.75rem' }}>{actions}</div>
          </div>
          <div style={{ paddingTop: '1.75rem' }}>{qrCard(true)}</div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="screen">
      <TopBar title="Nova partida" onBack={leave} />
      <h1 className="h1" style={{ marginTop: '1.75rem' }}>{isHost ? 'A mesa está aberta' : 'Você está na mesa'}</h1>
      <p className="lead">Cada jogador aponta a câmera para o código ou digita o número da mesa no próprio celular.</p>
      {qrCard(false)}
      {players}
      <div className="grow" style={{ minHeight: '1.5rem' }} />
      {actions}
    </div>
  )
}

/** 15 · Gravar cartões */
export function CardsScreen() {
  const app = useStore()
  const s = app.state!
  const [writing, setWriting] = useState<string | null>(null)
  const hasCard = (pid: string) => Object.values(s.cards).includes(pid)
  const recorded = s.players.filter((p) => hasCard(p.id)).length
  const supported = nfcSupported()

  useEffect(() => {
    if (!writing) return
    const pid = writing
    const stop = enrollCard(
      (cardId) => {
        app.dispatch({ t: 'registerCard', cardId, playerId: pid })
        const next = s.players.find((p) => p.id !== pid && !hasCard(p.id))
        setWriting(null)
        app.say(`Cartão de ${s.players.find((p) => p.id === pid)?.name} gravado` + (next ? `. Agora o de ${next.name}.` : ''))
      },
      (msg) => { app.say(msg); setWriting(null) },
    )
    return stop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writing])

  const current = s.players.find((p) => p.id === writing)
  return (
    <div className="screen">
      <TopBar title="Nova partida" />
      <h1 className="h1" style={{ marginTop: '1.5rem' }}>Cartões Herdade</h1>
      <p className="lead" style={{ marginTop: '0.375rem' }}>Grave um cartão ou adesivo NFC para cada jogador. Na partida, o cartão de quem paga é encostado no celular de quem cobra.</p>

      <div className="sunken-box" style={{ marginTop: '1.25rem', padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.875rem' }}>
        <NfcCardArt size={96} />
        <div className="center">
          {!supported ? (
            <>
              <div className="title">Este aparelho não grava NFC</div>
              <div className="caption" style={{ marginTop: '0.25rem' }}>Use o Chrome num Android com NFC para gravar os cartões.</div>
            </>
          ) : current ? (
            <>
              <div className="title">Encoste o cartão de {current.name}</div>
              <div className="caption" style={{ marginTop: '0.25rem' }}>Nas costas deste celular, até vibrar.</div>
            </>
          ) : (
            <>
              <div className="title">Escolha um jogador abaixo</div>
              <div className="caption" style={{ marginTop: '0.25rem' }}>Depois encoste o cartão nas costas deste celular.</div>
            </>
          )}
        </div>
      </div>

      <div className="overline" style={{ marginTop: '1.5rem' }}>Jogadores · {recorded} de {s.players.length} {recorded === 1 ? 'gravado' : 'gravados'}</div>
      <div className="panel" style={{ marginTop: '0.5rem' }}>
        {s.players.map((p) => {
          const isCurrent = p.id === writing
          return (
            <div className={'row' + (isCurrent ? ' selected' : '')} key={p.id} style={!isCurrent && !hasCard(p.id) ? { padding: '0.5rem 1rem' } : undefined}>
              <Dot color={playerColor(p.colorIndex)} />
              <span className="fill body" style={isCurrent ? { fontWeight: 600, color: 'var(--gold)' } : undefined}>{p.name}{p.id === app.myId ? ' (você)' : ''}</span>
              {isCurrent ? <span className="caption gold">Gravando…</span>
                : hasCard(p.id) ? <button className="link pos" style={{ color: 'var(--positive)' }} onClick={() => supported && setWriting(p.id)} aria-label={`Cartão de ${p.name} gravado. Toque para gravar de novo`}>✓ gravado</button>
                : <button className="btn-gold sm" disabled={!supported} onClick={() => setWriting(p.id)}>Gravar</button>}
            </div>
          )
        })}
      </div>

      <div className="grow" style={{ minHeight: '1.5rem' }} />
      <button className="btn-primary" onClick={() => app.back()}>Concluir</button>
      <p className="caption center" style={{ marginTop: '0.75rem' }}>Quem ficar sem cartão paga pelo QR code.<br />Um cartão gravado de novo troca de dono.</p>
    </div>
  )
}
