import type { ReactNode } from 'react'
import { useStore } from '../app/store'
import { TopBar } from '../ui/kit'

export const PRIVACY_UPDATED = '22 de dezembro de 2026'
export const CONTACT_EMAIL = 'joaosantanna.particular@gmail.com'
const CONTROLLER = 'João Pedro Santanna de Souza'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: '1.75rem' }}>
      <h2 className="title" style={{ margin: 0 }}>{title}</h2>
      <div className="body privacy-text" style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.625rem', color: 'var(--ink-muted)' }}>{children}</div>
    </section>
  )
}

/** Aviso de privacidade (LGPD). */
export function PrivacyScreen() {
  const app = useStore()
  const wipe = async () => { if (await app.ask('Apagar tudo o que o Herdade guardou neste aparelho? Seu apelido e as partidas salvas serão apagados e você sairá da mesa.')) app.wipe() }
  return (
    <div className="home-hero side-hero">
      <div className="screen home-panel config-panel privacy-panel">
        <TopBar title="Privacidade" />
        <h1 className="h1" style={{ marginTop: '1.5rem' }}>Aviso de privacidade</h1>
        <p className="lead">Como o Herdade usa dados pessoais, de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018). Atualizado em {PRIVACY_UPDATED}.</p>

        <Section title="Quem é o responsável">
          <p style={{ margin: 0 }}>O Herdade é um projeto pessoal e gratuito de {CONTROLLER}, responsável pelo tratamento dos dados (controlador).</p>
          <p style={{ margin: 0 }}>Contato para qualquer assunto de privacidade, inclusive para exercer seus direitos: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
        </Section>

        <Section title="O que o Herdade faz">
          <p style={{ margin: 0 }}>É um banco digital para partidas presenciais de Banco Imobiliário. Cada jogador usa o próprio aparelho para ver o saldo, cobrar, pagar, comprar e construir. O tabuleiro, os dados e a conversa continuam na mesa, entre as pessoas.</p>
        </Section>

        <Section title="Quais dados são usados e para quê">
          <p style={{ margin: 0 }}><strong>Apelido</strong> que você digita: para os outros jogadores da mesa saberem quem é quem. Use um apelido, não seu nome completo.</p>
          <p style={{ margin: 0 }}><strong>Dados da partida</strong> (saldo, operações, imóveis, construções): para o jogo funcionar.</p>
          <p style={{ margin: 0 }}><strong>Identificação do cartão NFC</strong>, se a mesa usar cartões: para saber de quem é cada cartão. O número de série do cartão não é guardado; o site guarda só um código embaralhado derivado dele, que serve apenas para reconhecer o cartão.</p>
          <p style={{ margin: 0 }}><strong>Chave de segurança do aparelho</strong>: um código aleatório criado no seu aparelho e enviado só ao banqueiro, para provar que é você quem está jogando e impedir que outro aparelho entre no seu lugar. Não tem nenhuma informação sobre você.</p>
          <p style={{ margin: 0 }}><strong>Câmera</strong>, só quando você toca em ler QR code: a imagem é processada no seu aparelho e não é gravada nem enviada a ninguém.</p>
          <p style={{ margin: 0 }}><strong>Endereço IP e dados técnicos de conexão</strong>: necessários para os aparelhos da mesa se conectarem (veja “Serviços de terceiros”).</p>
          <p style={{ margin: 0 }}>A base legal é a execução do serviço que você pediu ao abrir ou entrar numa mesa (art. 7º, V, da LGPD). Não pedimos dados sensíveis, documentos, e-mail, telefone ou localização.</p>
        </Section>

        <Section title="Onde os dados ficam e por quanto tempo">
          <p style={{ margin: 0 }}>O Herdade não tem servidor próprio nem banco de dados. A partida fica guardada no aparelho de quem abriu a mesa (o banqueiro) e é enviada diretamente, de forma criptografada, para os aparelhos dos jogadores daquela mesa.</p>
          <p style={{ margin: 0 }}>Seu apelido, a partida e os tabuleiros personalizados que você criar ficam salvos no armazenamento do navegador do seu aparelho, para você voltar à mesa se fechar o site sem querer. A partida salva é apagada quando o banqueiro fecha a mesa ou quando você sai dela. Tudo o que o Herdade guardou no seu aparelho é apagado automaticamente depois de 30 dias sem uso, ou na hora, quando você usa “Apagar meus dados deste aparelho”.</p>
        </Section>

        <Section title="Cookies">
          <p style={{ margin: 0 }}>O Herdade não usa cookies, nem ferramentas de estatística, publicidade ou rastreamento. Só usa o armazenamento do navegador descrito acima, que é necessário para o jogo funcionar.</p>
        </Section>

        <Section title="Serviços de terceiros e transferência internacional">
          <p style={{ margin: 0 }}>Para funcionar, o site usa serviços com servidores fora do Brasil, que recebem o seu endereço IP e dados técnicos de conexão:</p>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <li><strong>GitHub Pages</strong> (GitHub, Inc., Estados Unidos): hospeda o site.</li>
            <li><strong>Servidor público do PeerJS</strong>: apresenta os aparelhos da mesa uns aos outros. Os dados da partida não passam por ele.</li>
            <li><strong>Servidor STUN do Google</strong> (Google LLC): ajuda os aparelhos a se encontrarem através do roteador.</li>
            <li><strong>Servidores de reserva (TURN) do PeerJS</strong>: usados só quando a conexão direta não funciona; o conteúdo continua criptografado.</li>
          </ul>
          <p style={{ margin: 0 }}>Os outros jogadores da mesa também recebem o seu endereço IP, porque a conexão entre os aparelhos é direta.</p>
        </Section>

        <Section title="Crianças e adolescentes">
          <p style={{ margin: 0 }}>O Herdade pode ser usado em partidas em família. Crianças devem jogar com um adulto responsável, que deve abrir a mesa e acompanhar o uso.</p>
          <p style={{ margin: 0 }}>Dentro do Herdade só acontece o controle do dinheiro e dos imóveis de uma partida presencial. <strong>Não há interação entre usuários por mensagens de texto, áudio ou vídeo, nem troca de conteúdos</strong> (fotos, arquivos, links ou publicações), seja ao mesmo tempo ou não. Os únicos avisos trocados são os do próprio jogo, como cobranças, pedidos ao banco e propostas de negócio, gerados pelo site.</p>
          <p style={{ margin: 0 }}><strong>Não há caixas de recompensa (loot boxes)</strong>, compras, dinheiro real, apostas, publicidade ou formação de perfil. O dinheiro do jogo não tem valor fora da partida.</p>
        </Section>

        <Section title="Seus direitos">
          <p style={{ margin: 0 }}>Você pode pedir a confirmação de que tratamos seus dados, acesso, correção, eliminação e informações sobre com quem eles são compartilhados, entre outros direitos previstos no art. 18 da LGPD, pelo e-mail <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Como os dados ficam nos aparelhos, você mesmo pode corrigir o apelido saindo e entrando de novo na mesa, e apagar tudo com o botão abaixo.</p>
          <p style={{ margin: 0 }}>Você também pode apresentar reclamação à Agência Nacional de Proteção de Dados (ANPD).</p>
        </Section>

        <Section title="Segurança">
          <p style={{ margin: 0 }}>O site só funciona por conexão segura (HTTPS) e a comunicação entre os aparelhos é criptografada. Ainda assim, nenhum sistema é totalmente imune a falhas: se algum incidente afetar seus dados, avisaremos pelo próprio site.</p>
        </Section>

        <button className="btn-secondary" style={{ marginTop: '2rem' }} onClick={wipe}>Apagar meus dados deste aparelho</button>
        <p className="caption" style={{ marginTop: '0.5rem' }}>Mudanças neste aviso serão publicadas nesta página, com a nova data de atualização.</p>
      </div>
    </div>
  )
}
