import { playConfirm } from '../app/sound'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDesk } from '../app/media'
import { store, useStore } from '../app/store'
import { nfcSupported, scanCards } from '../device/nfc'
import { chargeUrl, parseLink, qrSvg, scanQr } from '../device/qr'
import { type Charge, type Txn, nameOf, ownedBy } from '../game/model'
import * as R from '../game/rules'
import { ICheck, IClose, IList, INfc, IQr, NfcCardArt } from '../ui/icons'
import { Bar, Chevron, KeyValue, Monogram, Sheet, TopBar, TxnLine, money } from '../ui/kit'
import { Tabs } from './Panel'
import { Avatar, GreenDone, MoneyPad, SwipeConfirm } from '../ui/visual'

type Reason = 'rent' | 'company' | 'other'

/** 3 · Cobrar (maquininha) */
export function ChargeScreen({ deedId: initialDeed, payerId: presetPayer }: { deedId?: string; payerId?: string }) {
  const app = useStore()
  const desk = useDesk()
  const s = app.state!
  const mine = ownedBy(s, app.myId).map((o) => R.deed(s, o.deedId)).sort((a, b) => a.position - b.position)
  const [reason, setReason] = useState<Reason>(initialDeed ? (R.deed(s, initialDeed).kind === 'COMPANY' ? 'company' : 'rent') : s.config.moneyOnly || presetPayer || !mine.length ? 'other' : 'rent')
  /** Digitando o valor no teclado. */
  const [typing, setTyping] = useState(reason === 'other')
  const [deedId, setDeedId] = useState<string | null>(initialDeed ?? null)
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
      if (t) app.go({ name: 'receipt', txnId: t.id, fresh: true })
    } else if (charge.status === 'REJECTED') {
      app.say(`${nameOf(s, charge.payerId)} recusou a cobrança`); setChargeId(null)
    } else if (charge.status === 'CANCELLED') setChargeId(null)
  }, [charge?.status])

  // Maquininha: lê o cartão de quem vai pagar.
  useEffect(() => {
    if (mode !== 'nfc' || typing || presetPayer || charge?.payerId || amount <= 0) return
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
  }, [mode, typing, charge?.payerId, amount, nfcTick])

  const cancelAndBack = () => {
    if (charge?.status === 'OPEN') app.dispatch({ t: 'cancelCharge', chargeId: charge.id })
    app.back()
  }
  const group = selected ? R.group(s, selected.groupId) : null
  const level = selected && selected.kind === 'PROPERTY' ? selected.levels![s.ownerships.find((o) => o.deedId === selected.id)!.level].name : null

  return (
    <div className={'screen' + (desk ? ' wide' : '')}>
      <TopBar title={presetPayer ? `Cobrar ${nameOf(s, presetPayer)}` : 'Cobrar'} onBack={cancelAndBack} />
      <div className={desk ? 'charge-desk' : 'contents'}>
      <div className={desk ? '' : 'contents'}>
      {!s.config.moneyOnly && <div role="group" aria-label="Motivo" style={{ marginTop: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {([['rent', 'Aluguel'], ['company', 'Companhia'], ['other', 'Outro valor']] as const).map(([k, l]) => (
          <button key={k} aria-pressed={reason === k} className={'chip' + (reason === k ? ' sel' : '')} disabled={!!charge?.payerId}
            onClick={() => { setReason(k); setManual(null); setDeedId(null); setTyping(k === 'other') }}>{l}</button>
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
        {typing && !charge?.payerId ? (
          <MoneyPad label="Valor a receber" value={amount} onChange={setManual} />
        ) : (
          <>
            <div className="overline">Valor a receber</div>
            <div className="display-xl" style={{ marginTop: '0.375rem' }}>{money(amount)}</div>
            {!charge?.payerId && (selected || reason === 'other') && <button className="link" style={{ marginTop: '0.375rem' }} onClick={() => { if (reason !== 'other') setManual(amount); setTyping(true) }}>Editar valor</button>}
          </>
        )}
      </div>

      </div>
      <div className={desk ? 'charge-pay' : 'contents'}>
      {presetPayer && !charge?.payerId ? (
        <div style={{ marginTop: '1.25rem' }}><SwipeConfirm key={String(amount > 0)} disabled={amount <= 0} text="Deslize para cobrar" label={`Cobrar ${money(amount)} de ${nameOf(s, presetPayer)}`} end={<Avatar s={s} id={presetPayer} size={2.25} />} onConfirm={() => open(presetPayer, 'mesa')} /></div>
      ) : typing && !charge?.payerId ? (
        <button className="btn-primary" style={{ marginTop: '1.25rem' }} disabled={amount <= 0} onClick={() => setTyping(false)}>Continuar</button>
      ) : <>
      {!charge?.payerId && (
        <div className="method-seg" role="tablist" aria-label="Como cobrar" style={{ marginTop: '2rem' }}>
          {([['nfc', 'Cartão'], ['qr', 'QR code'], ['list', 'Lista']] as const).map(([k, l]) => {
            const off = k === 'nfc' && !nfcSupported()
            return <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} disabled={off} title={off ? 'Este aparelho não lê cartões por aproximação' : undefined} onClick={() => setMode(k)}>
              {k === 'nfc' ? <INfc size={18} /> : k === 'qr' ? <IQr size={18} /> : <IList size={18} />}<span>{l}</span>
            </button>
          })}
        </div>
      )}
      <div className="sunken-box grow" style={{ marginTop: charge?.payerId ? '2rem' : '0.75rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.125rem', padding: '1.5rem', minHeight: '15rem' }}>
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
      </>}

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
      <div style={{ width: '10.5rem', height: '10.5rem', background: '#FFFFFF', borderRadius: 20, padding: '0.875rem' }} role="img" aria-label="QR code da cobrança"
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
            <Avatar s={s} id={p.id} /><span className="fill body">{p.name}</span><Chevron />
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
      if (t) app.go({ name: 'receipt', txnId: t.id, fresh: true })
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

      <div className="pay-top">
        <Avatar s={s} id={c.receiverId} size={4.5} />
        <div className="caption">Cobrança de <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{nameOf(s, c.receiverId)}</span></div>
        <div className="display-xl num">{money(c.amount)}</div>
        <div className="caption">Disponível <b className="num">{money(me.balance)}</b></div>
      </div>
      <div className="panel" style={{ marginTop: '1.75rem', padding: '1.125rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <KeyValue k="Motivo" v={motive} />
        <KeyValue k="Saldo após pagar" v={after >= 0 ? money(after) : 'insuficiente'} strong />
      </div>
      {after < 0 && <p className="caption neg" style={{ marginTop: '0.75rem' }}>Seu saldo não cobre este valor. {s.config.moneyOnly ? (s.config.mortgageEnabled ? 'Hipoteque para levantar' : 'Faltam') : 'Hipoteque ou negocie para levantar'} {money(-after)}{s.config.moneyOnly && !s.config.mortgageEnabled ? '.' : ' e volte para pagar.'} A cobrança fica esperando no seu painel.</p>}

      <div className="grow" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '2rem 0 1rem' }}>
        {after >= 0 ? (
          <SwipeConfirm label={`Confirmar o pagamento de ${money(c.amount)} para ${nameOf(s, c.receiverId)}`} text="Deslize para pagar" end={<Avatar s={s} id={c.receiverId} size={2.25} />}
            onConfirm={() => { playConfirm(); if (!sent.current) { sent.current = true; setTimeout(() => { sent.current = false }, 2500); app.dispatch({ t: 'payCharge', chargeId: c.id }) } }} />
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
        <div aria-hidden="true" style={{ position: 'absolute', inset: '15%', border: '1px solid var(--hairline-gold)', borderRadius: 24 }} />
      </div>
    </div>
  )
}

/** 5 · Recibo */
export function ReceiptScreen({ txnId, fresh }: { txnId: string; fresh?: boolean }) {
  const app = useStore()
  const [green, setGreen] = useState(!!fresh)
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
    <div className="screen receipt">
      {green && <GreenDone amount={money(t.amount)} sub={iPaid ? `Enviado para ${nameOf(s, t.toId)}` : `Recebido de ${nameOf(s, t.fromId)}`} onClose={() => app.replace({ name: 'panel' })} onDetails={() => setGreen(false)} />}
      <TopBar title="Recibo" />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ width: '4.5rem', height: '4.5rem', borderRadius: '50%', marginTop: '2rem', background: '#14A51E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ICheck size={34} color="#fff" strokeWidth={2.2} />
        </div>
        <div className="overline" style={{ marginTop: '1.25rem' }}>{iPaid ? 'Pagamento concluído' : t.toId === app.myId ? 'Valor recebido' : 'Operação registrada'}</div>
        <h1 className="display-xl" style={{ margin: '0.5rem 0 0' }}>{money(t.amount)}</h1>
        <div className="body muted" style={{ marginTop: '0.25rem' }}>{iPaid ? `para ${nameOf(s, t.toId)}` : `de ${nameOf(s, t.fromId)}`}</div>
      </div>
      <div style={{ marginTop: '2.25rem', background: 'var(--surface-raised)', borderRadius: 24, padding: '0.5rem 1.25rem' }}>
        {line('De', nameOf(s, t.fromId))}
        {line('Para', nameOf(s, t.toId))}
        {line('Motivo', t.description)}
        {line('Forma', t.via === 'nfc' ? 'Aproximação (NFC)' : t.via === 'qr' ? 'QR code' : 'Pela mesa')}
        {line('Quando', `Rodada ${t.round} · ${when}`)}
        {line('Novo saldo', money(me.balance), true)}
      </div>
      <div className="center" style={{ marginTop: '1rem', fontSize: '0.8125rem', lineHeight: '16px', color: 'var(--ink-muted)' }}>Autenticação {auth(s.id, t)}</div>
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
      <h1 className="h1 tab-title">Extrato</h1>
      <div className="flow">
        <div className="in"><span>Entradas</span><b className="num">{money(inSum)}</b></div>
        <div className="out"><span>Saídas</span><b className="num">{money(outSum)}</b></div>
      </div>
      <div className="paper">
      <div role="group" aria-label="Filtro" className="seg">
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
      </div>
      <Tabs current="statement" />
    </div>
  )
}

export { Monogram }
