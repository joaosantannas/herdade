import { useEffect, useMemo, useRef, useState } from 'react'
import { useDesk } from '../app/media'
import { store, useStore } from '../app/store'
import { nfcSupported, scanCards } from '../device/nfc'
import { chargeUrl, parseLink, qrSvg, scanQr } from '../device/qr'
import { type Charge, type Txn, nameOf, ownedBy } from '../game/model'
import * as R from '../game/rules'
import { ICheck, IClose, NfcCardArt } from '../ui/icons'
import { Bar, Chevron, Dot, HoldButton, KeyValue, MoneyInput, Monogram, Sheet, TopBar, TxnLine, money, playerColor } from '../ui/kit'
import { Tabs } from './Panel'

type Reason = 'rent' | 'company' | 'other'

/** 3 · Cobrar (maquininha) */
export function ChargeScreen() {
  const app = useStore()
  const desk = useDesk()
  const s = app.state!
  const mine = ownedBy(s, app.myId).map((o) => R.deed(s, o.deedId)).sort((a, b) => a.position - b.position)
  const [reason, setReason] = useState<Reason>(s.config.moneyOnly ? 'other' : 'rent')
  const [deedId, setDeedId] = useState<string | null>(null)
  const [dice, setDice] = useState(0)
  const [manual, setManual] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)
  const [mode, setMode] = useState<'nfc' | 'qr' | 'list'>(nfcSupported() ? 'nfc' : 'qr')
  const [nfcNeedsTap, setNfcNeedsTap] = useState(false)
  const [nfcTick, setNfcTick] = useState(0)
  /** Cobranças que esta tela abriu (para acompanhar até o pagamento). */
  const [chargeId, setChargeId] = useState<string | null>(null)
  const known = useRef<Set<string> | null>(null)

  const choices = mine.filter((d) => (reason === 'company' ? d.kind === 'COMPANY' : d.kind !== 'COMPANY'))
  const selected = choices.find((d) => d.id === deedId) ?? choices[0] ?? null
  const suggested = reason === 'other' || !selected ? 0 : R.rent(s, selected.id, dice)
  const amount = reason === 'other' ? manual ?? 0 : manual ?? suggested
  const charge = chargeId ? s.charges.find((c) => c.id === chargeId) ?? null : null

  // Cria a cobrança e devolve o id quando o estado chegar.
  const open = (payerId?: string, via?: 'nfc' | 'mesa') => {
    if (amount <= 0) { app.say('Informe um valor'); return }
    if (known.current) return // já há uma cobrança a caminho
    known.current = new Set(s.charges.map((c) => c.id))
    app.dispatch({ t: 'createCharge', amount, reason: reason === 'other' ? 'Cobrança' : 'Aluguel', deedId: reason === 'other' ? undefined : selected?.id, payerId, via })
  }
  useEffect(() => {
    const k = known.current
    if (chargeId || !k) return
    const c = [...s.charges].reverse().find((x) => x.receiverId === app.myId && !k.has(x.id))
    if (c) { setChargeId(c.id); known.current = null }
  }, [s.charges, chargeId, app.myId])

  // Mudou valor ou imóvel com a cobrança aberta e sem pagador: troca a cobrança.
  useEffect(() => {
    if (charge && charge.status === 'OPEN' && !charge.payerId && (charge.amount !== amount || charge.deedId !== (reason === 'other' ? undefined : selected?.id))) {
      app.dispatch({ t: 'cancelCharge', chargeId: charge.id }); setChargeId(null)
    }
  }, [amount, reason, selected?.id])

  // Acompanha a cobrança até o fim.
  useEffect(() => {
    if (!charge) return
    if (charge.status === 'PAID') {
      const t = [...s.txns].reverse().find((x) => x.toId === app.myId && x.fromId === charge.payerId && x.at >= charge.createdAt)
      app.back()
      if (t) app.go({ name: 'receipt', txnId: t.id })
    } else if (charge.status === 'REJECTED') {
      app.say(`${nameOf(s, charge.payerId)} recusou a cobrança`); setChargeId(null)
    } else if (charge.status === 'CANCELLED') setChargeId(null)
  }, [charge?.status])

  // Maquininha: lê o cartão de quem vai pagar.
  useEffect(() => {
    if (mode !== 'nfc' || charge?.payerId || amount <= 0) return
    let stop = () => {}
    stop = scanCards(
      (cardId) => {
        const payer = s.cards[cardId]
        if (!payer) return app.say('Este cartão não está cadastrado nesta mesa')
        if (payer === app.myId) return app.say('Este é o seu cartão')
        if (charge) app.dispatch({ t: 'assignChargePayer', chargeId: charge.id, payerId: payer, via: 'nfc' })
        else open(payer, 'nfc')
      },
      (msg) => { setNfcNeedsTap(true); app.say(msg) },
    )
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, charge?.payerId, amount, nfcTick])

  const cancelAndBack = () => {
    if (charge?.status === 'OPEN') app.dispatch({ t: 'cancelCharge', chargeId: charge.id })
    app.back()
  }
  const group = selected ? R.group(s, selected.groupId) : null
  const level = selected && selected.kind === 'PROPERTY' ? selected.levels![s.ownerships.find((o) => o.deedId === selected.id)!.level].name : null

  return (
    <div className={'screen' + (desk ? ' wide' : '')}>
      <TopBar title="Cobrar" onBack={cancelAndBack} />
      <div className={desk ? 'charge-desk' : 'contents'}>
      <div className={desk ? '' : 'contents'}>
      {!s.config.moneyOnly && <div role="group" aria-label="Motivo" style={{ marginTop: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {([['rent', 'Aluguel'], ['company', 'Companhia'], ['other', 'Outro valor']] as const).map(([k, l]) => (
          <button key={k} aria-pressed={reason === k} className={'chip' + (reason === k ? ' sel' : '')} disabled={!!charge?.payerId}
            onClick={() => { setReason(k); setManual(null); setDeedId(null) }}>{l}</button>
        ))}
      </div>}

      {reason !== 'other' && (
        selected && desk ? (
          <div style={{ marginTop: '1.25rem' }}>
            <div className="overline" style={{ marginBottom: '0.5rem' }}>Qual propriedade?</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
              {choices.map((d) => {
                const o = s.ownerships.find((x) => x.deedId === d.id)!
                const g = R.group(s, d.groupId)
                const on = d.id === selected.id
                return (
                  <button key={d.id} aria-pressed={on} disabled={!!charge?.payerId} onClick={() => { setDeedId(d.id); setManual(null) }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 0.875rem', background: on ? 'var(--gold-soft)' : 'var(--surface-raised)', border: `1px solid ${on ? 'var(--gold)' : 'var(--line)'}`, borderRadius: 6, color: 'var(--ink)', textAlign: 'left' }}>
                    <Bar color={g.color} stretch />
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span className="body" style={{ fontWeight: 500 }}>{d.name}</span>
                      <span className="caption">{g.name}{d.kind === 'PROPERTY' ? ` · ${o.level === 0 ? 'terreno' : 'com ' + d.levels![o.level].name.toLowerCase()}` : ''}{o.mortgaged ? ' · hipotecada' : ''}</span>
                    </span>
                    {on && <ICheck size={18} color="var(--gold)" />}
                  </button>
                )
              })}
            </div>
          </div>
        ) : selected ? (
          <button className="panel" onClick={() => setPicking(true)} disabled={!!charge?.payerId}
            style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.875rem 1rem', color: 'var(--ink)', textAlign: 'left', width: '100%' }}>
            <Bar color={group!.color} stretch />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="body" style={{ fontWeight: 500 }}>{selected.name}</span>
              <span className="caption">{group!.name}{level ? ` · ${level === 'Terreno' ? 'sem construção' : 'com ' + level.toLowerCase()}` : ''}</span>
            </span>
            <Chevron />
          </button>
        ) : <p className="caption" style={{ marginTop: '1rem' }}>{reason === 'company' ? 'Você não tem companhias.' : 'Você ainda não tem propriedades.'}</p>
      )}
      {reason === 'company' && selected && (
        <div style={{ marginTop: '0.75rem' }}>
          <div className="field"><label>Soma dos dados</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '0.5rem' }}>
              {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
                <button key={n} aria-pressed={dice === n} className={'chip' + (dice === n ? ' sel' : '')} style={{ padding: 0, height: '3rem', fontSize: '1.0625rem' }} onClick={() => { setDice(n); setManual(null) }}>{n}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className={desk ? '' : 'center'} style={{ marginTop: '2rem' }}>
        <div className="overline">Valor a receber</div>
        {(reason === 'other' || manual != null) && !charge?.payerId ? (
          <div style={{ marginTop: '0.5rem', textAlign: 'left' }}><MoneyInput label="Valor" value={amount} onChange={setManual} autoFocus selectOnFocus /></div>
        ) : (
          <>
            <div className="display-xl" style={{ marginTop: '0.375rem' }}>{money(amount)}</div>
            {!charge?.payerId && (selected || reason === 'other') && <button className="link" style={{ marginTop: '0.375rem' }} onClick={() => setManual(suggested)}>Editar valor</button>}
          </>
        )}
      </div>

      </div>
      <div className={desk ? 'charge-pay' : 'contents'}>
      <div className="sunken-box grow" style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.125rem', padding: '1.5rem', minHeight: '15rem' }}>
        {charge?.payerId ? (
          <div className="center">
            <div className="title">{nameOf(s, charge.payerId)} está confirmando</div>
            <div className="caption" style={{ marginTop: '0.25rem' }}>O pagamento cai assim que for confirmado no aparelho dele.</div>
          </div>
        ) : mode === 'qr' ? (
          amount > 0 ? <ChargeQr charge={charge} onOpen={() => open()} amount={amount} /> : <div className="caption center">Informe o valor para gerar o QR code.</div>
        ) : mode === 'list' ? (
          <PayerList onPick={(pid) => (charge ? app.dispatch({ t: 'assignChargePayer', chargeId: charge.id, payerId: pid, via: 'mesa' }) : open(pid, 'mesa'))} />
        ) : (
          <button onClick={() => { setNfcNeedsTap(false); setNfcTick((n) => n + 1) }} style={{ background: 'none', border: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.125rem' }}
            aria-label="Aproxime o cartão de quem vai pagar">
            <NfcCardArt />
            <div className="center">
              <div className="title">Aproxime o cartão de quem vai pagar</div>
              <div className="caption" style={{ marginTop: '0.25rem' }}>
                {nfcNeedsTap ? 'Toque aqui para ativar o NFC.' : <>Encoste o cartão nas costas deste celular.<br />Quem paga confirma no próprio aparelho.</>}
              </div>
            </div>
          </button>
        )}
      </div>

      {!charge?.payerId && (
        <div style={{ marginTop: '1.125rem', display: 'flex', justifyContent: 'center', gap: '1.5rem' }}>
          {mode !== 'qr' && <button className="link" onClick={() => setMode('qr')}>{mode === 'nfc' ? 'Sem NFC? Mostrar QR code de cobrança' : 'Mostrar QR code'}</button>}
          {mode === 'qr' && !desk && <button className="link" onClick={() => setMode('list')}>Escolher quem paga na lista</button>}
          {mode !== 'nfc' && nfcSupported() && <button className="link" onClick={() => setMode('nfc')}>Usar cartão</button>}
        </div>
      )}
      {desk && mode === 'qr' && !charge?.payerId && (
        <div style={{ marginTop: '1.5rem' }}>
          <PayerList title="Ou escolha quem paga" onPick={(pid) => (charge ? app.dispatch({ t: 'assignChargePayer', chargeId: charge.id, payerId: pid, via: 'mesa' }) : open(pid, 'mesa'))} />
        </div>
      )}
      </div>
      </div>

      {picking && (
        <Sheet onClose={() => setPicking(false)}>
          <div className="overline" style={{ marginBottom: '0.5rem' }}>Qual propriedade?</div>
          <div className="panel">
            {choices.map((d) => {
              const o = s.ownerships.find((x) => x.deedId === d.id)!
              const g = R.group(s, d.groupId)
              return (
                <button key={d.id} className="row" onClick={() => { setDeedId(d.id); setManual(null); setPicking(false) }}>
                  <Bar color={g.color} />
                  <span className="fill"><span className="body" style={{ display: 'block', color: d.id === selected?.id ? 'var(--gold)' : undefined }}>{d.name}</span>
                    <span className="caption">{g.name}{d.kind === 'PROPERTY' ? ` · ${d.levels![o.level].name}` : ''}{o.mortgaged ? ' · hipotecada' : ''}</span></span>
                  {d.id === selected?.id && <ICheck color="var(--gold)" />}
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </div>
  )
}

function ChargeQr({ charge, onOpen, amount }: { charge: Charge | null; onOpen: () => void; amount: number }) {
  const app = useStore()
  const [svg, setSvg] = useState('')
  // Espera a pessoa parar de digitar antes de gerar a cobrança.
  useEffect(() => {
    if (charge || amount <= 0) return
    const t = setTimeout(onOpen, 700)
    return () => clearTimeout(t)
  }, [charge?.id, amount])
  useEffect(() => { if (charge) qrSvg(chargeUrl(app.state!.tableCode, charge.id)).then(setSvg) }, [charge?.id])
  return (
    <>
      <div style={{ width: '10.5rem', height: '10.5rem', background: '#F2EDE3', borderRadius: 6, padding: '0.875rem' }} role="img" aria-label="QR code da cobrança"
        dangerouslySetInnerHTML={{ __html: svg.replace('<svg', '<svg width="140" height="140"') }} />
      <div className="center">
        <div className="title">Mostre este código a quem vai pagar</div>
        <div className="caption" style={{ marginTop: '0.25rem' }}>No Herdade, ele toca em Pagar e aponta a câmera.</div>
      </div>
    </>
  )
}

function PayerList({ onPick, title = 'Quem vai pagar?' }: { onPick: (id: string) => void; title?: string }) {
  const app = useStore()
  const s = app.state!
  const others = s.players.filter((p) => p.id !== app.myId && !p.bankrupt)
  return (
    <div style={{ width: '100%' }}>
      <div className="overline" style={{ marginBottom: '0.5rem' }}>{title}</div>
      <div className="panel">
        {others.map((p) => (
          <button key={p.id} className="row" onClick={() => onPick(p.id)}>
            <Dot color={playerColor(p.colorIndex)} /><span className="fill body">{p.name}</span><Chevron />
          </button>
        ))}
      </div>
    </div>
  )
}

/** 4 · Pagar por aproximação */
export function PayScreen({ chargeId }: { chargeId: string }) {
  const app = useStore()
  const s = app.state!
  const me = s.players.find((p) => p.id === app.myId)!
  const c = s.charges.find((x) => x.id === chargeId)
  const sent = useRef(false)

  useEffect(() => {
    if (!c) { app.say('Cobrança não encontrada'); app.back(); return }
    if (c.status === 'PAID' && c.payerId === app.myId) {
      const t = [...s.txns].reverse().find((x) => x.fromId === app.myId && x.toId === c.receiverId && x.at >= c.createdAt)
      app.back()
      if (t) app.go({ name: 'receipt', txnId: t.id })
    } else if (c.status !== 'OPEN') { app.say('Cobrança encerrada'); app.back() }
  }, [c?.status])
  if (!c) return null

  const after = me.balance - c.amount
  const motive = c.reason + (c.deedId ? ' · ' + R.deed(s, c.deedId).name : '')
  return (
    <div className="screen">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="overline">{c.via === 'nfc' ? 'Pagamento por aproximação' : c.via === 'qr' ? 'Pagamento por QR code' : 'Pagamento'}</div>
        <button className="iconbtn" aria-label="Fechar" onClick={() => app.back()}><IClose size={18} /></button>
      </header>

      <div style={{ marginTop: '1.5rem', height: '13.25rem', background: 'var(--emerald)', borderRadius: 14, border: '1px solid var(--hairline-gold)', padding: '1.375rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: -40, top: -40, width: '11.25rem', height: '11.25rem', border: '1px solid var(--hairline-gold)', borderRadius: '50%' }} />
        <div style={{ position: 'absolute', right: 0, top: 0, width: '6.25rem', height: '6.25rem', border: '1px solid var(--hairline-gold)', borderRadius: '50%' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div className="monogram" style={{ width: '2.125rem', height: '2.125rem', borderColor: 'var(--gold)' }}>H</div>
          <span style={{ fontFamily: 'var(--display)', fontSize: '1.5rem', color: 'var(--gold)' }}>Herdade</span>
        </div>
        <div>
          <div className="overline" style={{ color: 'var(--on-emerald)', opacity: 0.85 }}>Titular</div>
          <div style={{ marginTop: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: '1.0625rem', fontWeight: 600, letterSpacing: '0.04em' }}>{me.name.toUpperCase()}</span>
            <span style={{ fontSize: '0.8125rem', letterSpacing: '0.12em' }}>•••• {s.tableCode.slice(-4)}</span>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: '1.75rem', padding: '1.125rem 1rem' }}>
        <div className="caption">Cobrança de <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{nameOf(s, c.receiverId)}</span></div>
        <div className="balance-md" style={{ marginTop: '0.25rem' }}>{money(c.amount)}</div>
        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <KeyValue k="Motivo" v={motive} />
          <KeyValue k="Saldo atual" v={money(me.balance)} />
          <KeyValue k="Saldo após pagar" v={after >= 0 ? money(after) : 'insuficiente'} strong />
        </div>
      </div>
      {after < 0 && <p className="caption neg" style={{ marginTop: '0.75rem' }}>Seu saldo não cobre este valor. {s.config.moneyOnly ? (s.config.mortgageEnabled ? 'Hipoteque para levantar' : 'Faltam') : 'Hipoteque ou negocie para levantar'} {money(-after)}{s.config.moneyOnly && !s.config.mortgageEnabled ? '.' : ' e volte para pagar.'} A cobrança fica esperando no seu painel.</p>}

      <div className="grow" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', minHeight: '10rem', paddingTop: '2rem' }}>
        {after >= 0 ? (
          <>
            <HoldButton label={`Segure para confirmar o pagamento de ${money(c.amount)}`} onConfirm={() => { if (!sent.current) { sent.current = true; setTimeout(() => { sent.current = false }, 2500); app.dispatch({ t: 'payCharge', chargeId: c.id }) } }} />
            <div className="body" style={{ fontWeight: 500 }}>Segure para confirmar</div>
          </>
        ) : (
          s.config.moneyOnly ? (
            s.config.mortgageEnabled ? <button className="btn-gold" onClick={() => app.go({ name: 'bank' })}>Hipotecar</button> : null
          ) : (
          <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button className="btn-gold" onClick={() => app.go({ name: 'bank' })}>Hipotecar</button>
            <button className="btn-gold" onClick={() => app.go({ name: 'deals' })}>Negociar</button>
          </div>)
        )}
      </div>
      <button className="btn-secondary" onClick={() => app.dispatch({ t: 'rejectCharge', chargeId: c.id })}>Recusar cobrança</button>
    </div>
  )
}

/** Leitor de QR de cobrança. (Tela nova, não existe no design.) */
export function ScanScreen() {
  const app = useStore()
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!video.current) return
    return scanQr(video.current, (text) => {
      const { mesa, cobranca } = parseLink(text)
      const s = store.state
      if (!s || !cobranca) return app.say('Este QR code não é uma cobrança do Herdade')
      if (mesa !== s.tableCode) return app.say('Esta cobrança é de outra mesa')
      app.dispatch({ t: 'assignChargePayer', chargeId: cobranca, payerId: app.myId, via: 'qr' })
      app.back()
      app.go({ name: 'pay', chargeId: cobranca })
    }, (m) => app.say(m))
  }, [])
  return (
    <div className="screen">
      <TopBar title="Pagar" />
      <h1 className="h1" style={{ marginTop: '1.5rem' }}>Ler cobrança</h1>
      <p className="lead">Aponte a câmera para o QR code na tela de quem está cobrando. {nfcSupported() ? 'Quem cobra também pode encostar o seu cartão no celular dele.' : 'Se este aparelho não tiver câmera, peça para quem cobra escolher você na lista.'}</p>
      <div className="sunken-box" style={{ marginTop: '1.5rem', aspectRatio: '1 / 1', overflow: 'hidden', position: 'relative' }}>
        <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: '15%', border: '1px solid var(--hairline-gold)', borderRadius: 6 }} />
      </div>
    </div>
  )
}

/** 5 · Recibo */
export function ReceiptScreen({ txnId }: { txnId: string }) {
  const app = useStore()
  const s = app.state!
  const t = s.txns.find((x) => x.id === txnId)
  if (!t) return <div className="screen"><TopBar title="Recibo" /><p className="caption">Operação não encontrada.</p></div>
  const me = s.players.find((p) => p.id === app.myId)!
  const iPaid = t.fromId === app.myId
  const when = new Date(t.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const line = (k: string, v: string, last = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '0.75rem 0', borderBottom: last ? 0 : '1px solid var(--line)', fontSize: '0.9375rem' }}>
      <span className="muted">{k}</span><span style={{ textAlign: 'right' }} className={k.includes('saldo') ? 'num' : undefined}>{v}</span>
    </div>
  )
  return (
    <div className="screen" style={{ paddingTop: 'calc(3.5rem + env(safe-area-inset-top))' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ width: '4.5rem', height: '4.5rem', borderRadius: '50%', border: '1px solid var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ICheck size={32} color="var(--gold)" />
        </div>
        <div className="overline" style={{ marginTop: '1.25rem' }}>{iPaid ? 'Pagamento concluído' : t.toId === app.myId ? 'Valor recebido' : 'Operação registrada'}</div>
        <h1 className="display-xl" style={{ margin: '0.5rem 0 0' }}>{money(t.amount)}</h1>
        <div className="body muted" style={{ marginTop: '0.25rem' }}>{iPaid ? `para ${nameOf(s, t.toId)}` : `de ${nameOf(s, t.fromId)}`}</div>
      </div>
      <div style={{ marginTop: '2.25rem', background: 'var(--surface-raised)', borderTop: '1px solid var(--hairline-gold)', borderBottom: '1px solid var(--hairline-gold)', padding: '0.5rem 1rem' }}>
        {line('De', nameOf(s, t.fromId))}
        {line('Para', nameOf(s, t.toId))}
        {line('Motivo', t.description)}
        {line('Forma', t.via === 'nfc' ? 'Aproximação (NFC)' : t.via === 'qr' ? 'QR code' : 'Pela mesa')}
        {line('Quando', `Rodada ${t.round} · ${when}`)}
        {line('Novo saldo', money(me.balance), true)}
      </div>
      <div className="center" style={{ marginTop: '1rem', fontSize: '0.8125rem', lineHeight: '16px', letterSpacing: '0.12em', color: 'var(--ink-muted)' }}>AUTENTICAÇÃO {auth(s.id, t)}</div>
      <div className="grow" style={{ minHeight: '1.5rem' }} />
      <button className="btn-primary" onClick={() => app.replace({ name: 'panel' })}>Voltar ao painel</button>
      {app.session?.isHost && (
        <button style={{ marginTop: '0.625rem', height: '3rem', border: 'none', background: 'none', color: 'var(--gold)', fontSize: '0.9375rem', fontWeight: 500 }}
          onClick={() => { app.undo(); app.replace({ name: 'panel' }) }}>Desfazer operação</button>
      )}
    </div>
  )
}

function auth(gameId: string, t: Txn) {
  let h = 2166136261
  for (const ch of gameId + t.id + t.amount) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0') + (t.at % 65536).toString(16).toUpperCase().padStart(4, '0')
  return hex.match(/.{4}/g)!.join(' · ')
}

/** 9 · Extrato */
export function StatementScreen() {
  const app = useStore()
  const s = app.state!
  const [filter, setFilter] = useState(0)
  const mine = s.txns.filter((t) => (t.fromId === app.myId || t.toId === app.myId) && t.amount > 0)
  const inSum = mine.filter((t) => t.toId === app.myId).reduce((a, t) => a + t.amount, 0)
  const outSum = mine.filter((t) => t.fromId === app.myId).reduce((a, t) => a + t.amount, 0)
  const shown = useMemo(() => [...(filter === 1 ? mine.filter((t) => t.toId === app.myId) : filter === 2 ? mine.filter((t) => t.fromId === app.myId) : filter === 3 ? mine.filter((t) => t.kind === 'DEAL') : mine)].reverse(), [s.txns, filter])
  const groups = shown.reduce<Record<number, Txn[]>>((acc, t) => { (acc[t.round] ??= []).push(t); return acc }, {})
  return (
    <div className="screen with-tabs">
      <TopBar title="Extrato" back={false} />
      <div style={{ marginTop: '1.25rem', display: 'grid', gridTemplateColumns: '1fr', gap: '0.5rem' }}>
        <div className="panel" style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div className="overline">Entradas</div><div className="pos num" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>↓ {money(inSum)}</div></div>
        <div className="panel" style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div className="overline">Saídas</div><div className="neg num" style={{ fontSize: '1.0625rem', fontWeight: 600 }}>↑ {money(outSum)}</div></div>
      </div>
      <div role="group" aria-label="Filtro" style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {['Tudo', 'Entradas', 'Saídas', 'Negócios'].map((l, i) => (
          <button key={l} aria-pressed={filter === i} className={'chip' + (filter === i ? ' sel' : '')} onClick={() => setFilter(i)}>{l}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="caption" style={{ marginTop: '1.25rem' }}>Nada por aqui ainda.</p>}
      {Object.keys(groups).map(Number).sort((a, b) => b - a).map((round) => (
        <section key={round} style={{ marginTop: '1.25rem' }}>
          <div className="overline">Rodada {round}</div>
          {groups[round].map((t) => <TxnLine key={t.id} s={s} t={t} me={app.myId} />)}
        </section>
      ))}
      <Tabs current="statement" />
    </div>
  )
}

export { Monogram }
