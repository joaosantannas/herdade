# Herdade — banco digital para Banco Imobiliário

## Site (recomendado): https://joaosantannas.github.io/herdade/

Funciona no navegador de Android, iPhone e computador, sem instalar nada (dá para "Adicionar à tela inicial"). Código em `web/` (Vite + React + TypeScript).

- **Mesa:** quem abre a mesa é o banqueiro; o navegador dele guarda a partida (o "cofre central"). Os outros entram pelo QR code ou pelo número da mesa. A conexão entre aparelhos é direta (WebRTC, via PeerJS); só a apresentação inicial passa pelo servidor público do PeerJS, então todos precisam de internet.
- **Pagamento:** cada jogador tem um **cartão NFC** gravado no app (tela Gravar cartões). Quem cobra encosta o cartão de quem paga no próprio celular (Chrome no Android); quem paga confirma segurando o botão no aparelho dele. Sem NFC, a cobrança vira QR code ou é escolhida na lista.
- **Rodar localmente:** `cd web && npm install && npm run dev`. Testes do motor de regras: `npm test`.
- **Publicação:** cada push em `web/` roda `.github/workflows/site.yml`, que testa, gera o site e publica na branch `gh-pages`.

---

## App Android (versão anterior)

App Android (Kotlin + Jetpack Compose) que substitui as notas de papel por contas no celular de cada jogador. O celular de quem abre a mesa é o **banqueiro** e guarda o estado oficial da partida (o "cofre central"); os outros se conectam a ele pela rede local, sem internet.

## Como abrir

1. Abra a pasta no **Android Studio** (Ladybug ou mais novo). Ele baixa o Gradle 8.11.1, o Android Gradle Plugin 8.7.3 e as dependências na primeira sincronização.
2. Rode em **dois ou mais celulares Android 8.0+** com Google Play Services. O emulador não tem NFC nem Nearby de verdade: serve para olhar as telas, não para jogar.
3. Testes do motor de regras: `./gradlew :app:testDebugUnitTest` (ou clique com o botão direito em `GameEngineTest` › Run).

> O projeto foi escrito sem acesso a um compilador Android. Se a primeira sincronização apontar algum erro de compilação, deve ser pontual (um import, um tipo); o motor de regras está coberto pelos testes em `app/src/test`.

## Como funciona

| Parte | Onde | O que faz |
|---|---|---|
| Dados dos tabuleiros | `game/data/` | Banco Imobiliário Júnior (transcrito das fotos: 18 propriedades, 6 companhias, 36 casas, 32 cartas) e Monopoly (ruas, ferrovias e companhias da edição americana). |
| Modelo | `game/model/` | Estado da partida: jogadores, títulos, cobranças, pedidos ao banco, propostas, promissórias, leilão. |
| Motor de regras | `game/engine/GameEngine.kt` | Função pura `reduce(estado, jogador, ação) → novo estado`. Só o cofre central executa. Mensagens de erro já em português. |
| Cálculos | `game/engine/Rules.kt` | Aluguel por nível, grupo completo, estoque de casas e hotéis, hipoteca, patrimônio e ranking. |
| Rede local | `net/` | Google Nearby Connections em estrela. O cofre recebe ações, aplica as regras e envia o estado completo (JSON compactado) a todos. |
| NFC | `nfc/` | Cartão Herdade emulado (HCE) em quem paga; modo leitor (maquininha) em quem cobra. |
| Telas | `ui/screens/` | Todas as telas do design, mais a tela de Operações com o banco. |

### Pagamento por aproximação

1. Quem cobra abre **Cobrar**: escolhe a propriedade (o aluguel vem do nível de construção) e abre a cobrança. O celular vira maquininha.
2. Quem paga encosta o celular. O leitor seleciona o cartão Herdade (AID `F048455244414445`), recebe "mesa|jogador" e envia "cobrança|recebedor".
3. O celular de quem paga abre a confirmação; o pagamento só vai para o cofre depois da digital (ou senha do aparelho).

O NFC só identifica as duas pontas: nenhum valor passa por ele. Sem NFC, quem cobra escolhe o pagador numa lista e o fluxo é o mesmo.

### Regras implementadas

- **Banco:** pró-labore, cartas de Sorte ou Revés (efeito automático), compra (inclusive pela casa Compra livre), construção (inclusive pela Construtora), venda de construções por 50%, hipoteca (recebe 90%, quita com 110%), fiança, pagamentos e recebimentos avulsos e leilão. Tudo vira um pedido que o banqueiro aprova; os pedidos do próprio banqueiro são aprovados por outro jogador.
- **Construção:** Casa → Hotel → Shopping no Júnior; 1 a 4 casas → Hotel no Monopoly. Exige grupo completo e sem hipotecas (configurável). Estoque sem limite, 32/12 ou personalizado.
- **Negociação a qualquer momento**, inclusive na Detenção: propriedades sem construções, dinheiro e Habeas Corpus, com contraproposta. Imóvel hipotecado: quem recebe escolhe manter a dívida (taxa de 0,5% do valor em dinheiro do negócio) ou quitar por preço + 10%.
- **Detenção:** até 3 tentativas; sai com dupla, Habeas Corpus ou fiança depois da 3ª tentativa. Na Detenção continua cobrando, negociando e construindo.
- **Recuperação judicial:** pagamento sem saldo não falha; vira dívida com prazo até o fim da próxima vez do devedor. Dá para hipotecar, negociar, vender construções ou emitir promissória (sem juros, o credor aceita). No fim do prazo com dívida, a falência é decretada e os imóveis vão para o credor (ou voltam ao banco).
- **Fim:** quando sobra um jogador, ou quando o banqueiro encerra (vence o maior patrimônio).
- **Desfazer:** o banqueiro desfaz a última operação (menu do painel ou recibo).

### Diferenças em relação ao design

- **Entrar na partida:** os outros celulares acham a mesa numa lista de "Mesas por perto", com o número da mesa para conferir. O QR code do design ficou de fora para não depender da câmera.
- **Fechar negócio:** é por aceite no app. Encostar os celulares para fechar o negócio fica para uma próxima versão, reaproveitando o mesmo protocolo da cobrança.
- **Barra inferior:** a 4ª aba virou **Tabuleiro**, com as casas e os donos. Os ajustes ficam no menu do painel.

## Pendências conhecidas

- **Cartas do Monopoly:** não estão cadastradas. Registre o valor em "Pagar ou receber outro valor".
- **Tema claro (Marfim):** ainda não implementado.
- **Ícone do app:** provisório, só o monograma.
