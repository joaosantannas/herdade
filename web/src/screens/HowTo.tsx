import type { ReactNode } from 'react'
import { useStore } from '../app/store'
import { IBank, IDice, IDown, IGear, IRealty, IStatement, ISwap, ITv, NfcCardArt } from '../ui/icons'
import { TopBar } from '../ui/kit'

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="howto-step">
      <div className="howto-num" aria-hidden="true">{n}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 className="title" style={{ margin: 0 }}>{title}</h2>
        <div className="howto-body">{children}</div>
      </div>
    </section>
  )
}

/** Como funciona: o que o Herdade faz, como ligar os aparelhos e os cartões. */
export function HowToScreen() {
  const app = useStore()
  return (
    <div className="home-hero side-hero">
      <div className="screen home-panel config-panel howto">
        <TopBar title="Como funciona" />
        <h1 className="h1" style={{ marginTop: '1.25rem' }}>O banco da sua mesa, no celular</h1>
        <p className="lead">O tabuleiro, os dados e as cartas continuam na mesa. O Herdade cuida do dinheiro: cada jogador vê o próprio saldo, cobra, paga e negocia pelo celular, sem notas de papel.</p>

        <Step n={1} title="Quem é o banqueiro">
          <p>Um jogador abre a mesa e vira o banqueiro. O aparelho dele é o <strong>cofre</strong>: guarda os saldos de todos e aprova as operações com o banco, como pró-labore, compras e construções.</p>
          <p>Deixe o site aberto no aparelho do banqueiro durante a partida. Se fechar sem querer, abra de novo: a partida volta de onde parou.</p>
        </Step>

        <Step n={2} title="Ligar os aparelhos">
          <p>Todos precisam de internet, pelo Wi-Fi ou pelos dados do celular. Não precisa ser a mesma rede.</p>
          <ol>
            <li>O banqueiro toca em <strong>Começar a jogar → Abrir uma mesa</strong>, escolhe as regras e toca em <strong>Abrir a mesa</strong>. Aparecem um QR code e o número da mesa.</li>
            <li>Cada jogador toca em <strong>Começar a jogar → Entrar numa mesa</strong> e aponta a câmera para o QR code (ou digita o número de 6 dígitos).</li>
            <li>Os nomes aparecem na sala de espera do banqueiro. Com todos lá, ele toca em <strong>Começar partida</strong>.</li>
          </ol>
          <p>Se a internet de alguém cair, o aparelho volta sozinho para a mesa quando ela voltar.</p>
        </Step>

        <Step n={3} title="Cartões por aproximação (opcional)">
          <div className="howto-art"><NfcCardArt size={72} /></div>
          <p>Dá para usar cartões ou adesivos NFC comuns, um por jogador, como cartão de débito da partida. Funciona em celulares <strong>Android com NFC, no Chrome</strong>.</p>
          <ol>
            <li>Na sala de espera, o banqueiro toca em <strong>Gravar cartões</strong>, escolhe um jogador e encosta o cartão dele nas costas do celular até vibrar. Repete para cada um.</li>
            <li>Na partida, quem cobra toca em <strong>Cobrar</strong>, digita o valor e encosta o cartão de quem vai pagar.</li>
            <li>Quem paga confirma no próprio celular, segurando o botão. Só então o dinheiro sai.</li>
          </ol>
          <p>Sem NFC (no iPhone, por exemplo)? A cobrança mostra um <strong>QR code</strong>: quem paga toca em Pagar e aponta a câmera. Também dá para escolher quem paga numa lista.</p>
        </Step>

        <Step n={4} title="Durante a partida">
          <ul className="howto-list">
            <li><IDice size={18} /><span><strong>Dados:</strong> na sua vez, eles aparecem no topo do painel e todos veem o resultado. Dupla joga de novo; a terceira seguida leva à Detenção.</span></li>
            <li><IDown size={18} /><span><strong>Cobrar e Pagar:</strong> aluguéis, companhias e qualquer valor entre jogadores.</span></li>
            <li><IBank size={18} /><span><strong>Banco:</strong> pró-labore, cartas de Sorte ou Revés, hipotecas e outros valores. O banqueiro aprova.</span></li>
            <li><IRealty size={18} /><span><strong>Imobiliária e Construtora:</strong> comprar títulos e construir casas, hotéis e shoppings.</span></li>
            <li><ISwap size={18} /><span><strong>Negociar:</strong> propostas com dinheiro e títulos entre jogadores.</span></li>
            <li><IStatement size={18} /><span><strong>Extrato e Patrimônio:</strong> todas as operações e os seus imóveis, com a carta de cada propriedade.</span></li>
          </ul>
          <p>Também há Detenção, leilão, declarar falência e o modo "Apenas transações", para quem quer só controlar o dinheiro.</p>
        </Step>

        <Step n={5} title="Telão e configurações">
          <p><ITv size={16} style={{ verticalAlign: '-3px' }} /> No computador ou numa smart TV, abra o <strong>telão</strong> para mostrar placar, gráfico e imóveis em tela grande para a mesa toda.</p>
          <p><span style={{ display: 'inline-block', verticalAlign: '-3px' }}><IGear size={16} /></span> Na engrenagem da tela inicial você escolhe tema claro ou escuro e o tamanho do texto.</p>
        </Step>

        <div className="grow" style={{ minHeight: '1.5rem' }} />
        <button className="btn-primary" onClick={() => app.replace({ name: 'start' })}>Começar a jogar</button>
      </div>
    </div>
  )
}
