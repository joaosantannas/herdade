import { useState } from 'react'
import { useStore } from '../app/store'
import { Monogram, Sheet } from './kit'
import { Avatar } from './visual'

/** O monograma do Herdade dentro da partida: tocar abre a opção de sair (ou fechar) a mesa. */
export function TableMenuLogo({ size }: { size?: number }) {
  const app = useStore()
  const [open, setOpen] = useState(false)
  const s = app.state
  if (!s) return <Monogram size={size} />
  const isHost = !!app.session?.isHost
  const test = !!s.config.sandbox
  const code = s.tableCode.slice(0, 3) + ' ' + s.tableCode.slice(3)
  const leave = async () => {
    if (isHost && !test && !await app.ask('Fechar a mesa para todos? Os jogadores serão desconectados e a partida termina.')) return
    setOpen(false); app.leave()
  }
  return (
    <>
      <button className="logo-btn" aria-label="Menu da mesa" onClick={() => setOpen(true)}><Avatar s={s} id={app.myId} size={2.75} /></button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <div className="title">{test ? 'Mesa de teste' : `Mesa ${code}`}</div>
          <p className="caption" style={{ marginTop: '0.25rem' }}>
            {test ? 'Ao sair, a mesa de teste é descartada.'
              : isHost ? 'Você é o banqueiro: ao sair, a mesa fecha para todos e a partida termina.'
              : 'Você pode voltar depois com o mesmo número da mesa e continuar de onde parou.'}
          </p>
          <button className="btn-bankrupt" style={{ marginTop: '1.25rem' }} onClick={leave}>{isHost && !test ? 'Fechar a mesa' : 'Sair da mesa'}</button>
          <button className="btn-secondary" style={{ marginTop: '0.75rem' }} onClick={() => setOpen(false)}>Continuar jogando</button>
        </Sheet>
      )}
    </>
  )
}
