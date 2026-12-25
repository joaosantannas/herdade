# Herdade

**Banco digital para jogos de tabuleiro.** O tabuleiro, os dados e as cartas continuam na mesa; o Herdade cuida do dinheiro. Cada jogador vê o próprio saldo no celular e cobra, paga, negocia e constrói sem notas de papel.

**Abrir o site:** https://joaosantannas.github.io/herdade/
**Instagram:** [@jogueherdade](https://www.instagram.com/jogueherdade/)

Funciona no navegador, sem instalar nada, e também pode ser instalado como app na tela inicial. O histórico completo de versões está no [CHANGELOG](CHANGELOG.md).

---

## O que dá para fazer

- **Cobrar e pagar** entre jogadores por cartão por aproximação (NFC), por QR code ou escolhendo quem paga numa lista. Quem paga sempre confirma no próprio aparelho.
- **Banco:** pró-labore, cartas de Sorte ou Revés, hipotecas e outros valores. As operações com o banco passam por aprovação: por padrão qualquer outro jogador aprova (dá para deixar só com o banqueiro). Compra, construção, hipoteca, pró-labore e carta só na sua vez; pagar cobranças, aceitar propostas e dar lances valem a qualquer hora.
- **Imobiliária:** compra de títulos, com a carta da propriedade e os custos antes de confirmar. O banqueiro também abre **leilões**.
- **Construtora:** casas, hotéis e shoppings, com estoque ilimitado, limitado às peças da caixa (32 casas e 12 hotéis) ou personalizado.
- **Negociar:** propostas com dinheiro e títulos entre jogadores, com contraproposta.
- **Dados:** dois dados de 6 faces aparecem no topo do painel de quem está na vez, e todos (inclusive o telão) veem o resultado. O sorteio acontece no aparelho do banqueiro. Ao abrir a mesa dá para desligar, ter de 1 a 4 dados, com 4 a 20 faces ou faces escritas, e mostrar ou não a soma. Dupla joga de novo, a terceira dupla seguida leva à Detenção, e na Detenção a dupla tira o jogador de lá.
- **Sorte ou Revés no app:** na aba Banco, "Tirar carta" sorteia uma carta que ainda não saiu na partida e o efeito vale depois de aprovado; todos (inclusive o telão) veem qual foi. Habeas Corpus e Compra livre ficam fora do baralho até serem usados, e quando todas as cartas saem o baralho embaralha de novo. O baralho tem 118 cartas: além das 32 da caixa, cartas novas de receber ou pagar, pagar a cada jogador, escolher um jogador, avançar ou voltar casas e ficar uma rodada sem jogar (o app pula a vez). Na carta de par ou ímpar, quem tirou aperta "Jogar dados da carta" e os dados rolam ali mesmo antes do resultado. Dá para desligar ao abrir a mesa e voltar a escolher a carta física.
- **Leilão em vez:** tela própria, aberta pelo Banco e por um aviso em todos os aparelhos. Cada jogador, na ordem da mesa, cobre o lance ou desiste; vence quem sobrar. A lista mostra cada lance e quem deu.
- **Ordem pelos dados:** opcional. Antes de começar, cada um joga os dados no próprio celular; o maior resultado começa e empates jogam de novo.
- **Detenção, recuperação judicial e falência.**
- **Extrato e Patrimônio:** cada operação registrada, com Desfazer para o banqueiro.
- **Telão:** no computador ou numa smart TV, mostra placar, gráfico da partida e imóveis para a mesa toda.
- **Tabuleiros:** dois tabuleiros prontos, um **Personalizado** (nomes e valores das propriedades do seu jeito, compartilhável por código) e o modo **Apenas transações**, só com o dinheiro.
- **Experimentar:** uma mesa de teste para conhecer o app sem chamar ninguém.
- **Como funciona:** um tutorial no próprio site, com a conexão entre aparelhos e os cartões NFC.
- **Sons:** cliques discretos nos botões (19 opções) e o som dos dados, feitos no próprio navegador; dá para desligar.
- **Acessibilidade:** tema claro e escuro, tamanho do texto ajustável (75% a 130%) e respeito às preferências do aparelho (letra maior, menos movimento, mais contraste).

## Onde funciona

| Aparelho | Como |
|---|---|
| Android | Chrome. É o único em que os cartões por aproximação funcionam (Web NFC). |
| iPhone e iPad | Safari. Pagamentos por QR code ou pela lista. |
| Computador | Qualquer navegador moderno. Pode ser o banqueiro e abrir o telão. |
| Smart TV | O navegador da TV abre direto o telão (testado em LG webOS 5). |
| Como app | "Adicionar à tela inicial" (PWA): abre em tela cheia e se atualiza sozinho. |

Todos os aparelhos precisam de internet (Wi-Fi ou dados), mas não precisam estar na mesma rede.

## Como jogar

1. Um jogador toca em **Começar a jogar → Abrir uma mesa**, escolhe as regras e vira o **banqueiro**. O navegador dele guarda a partida.
2. Os outros tocam em **Começar a jogar → Entrar numa mesa** e leem o QR code (ou digitam o número de 6 dígitos).
3. Opcional: na sala de espera, o banqueiro grava um cartão NFC para cada jogador em **Gravar cartões**.
4. Com todos na sala, o banqueiro toca em **Começar partida**.

Se a internet de alguém cair, o aparelho volta sozinho para a mesa. Se o banqueiro fechar o site sem querer, basta abrir de novo: a partida continua de onde parou.

---

## Para desenvolvedores

O site fica em `web/` (Vite + React 18 + TypeScript).

```bash
cd web
npm install
npm run dev      # servidor local
npm test         # testes do motor de regras e da auditoria (Vitest)
npm run build    # verificação de tipos + build de produção
```

**Publicação:** cada push em `web/` roda `.github/workflows/site.yml`, que testa, gera o site e publica na branch `gh-pages` (GitHub Pages).

**Versões:** seguem `major.minor.patch` em `web/package.json` (funcionalidade ou regra nova = minor; ajuste visual ou correção = patch), e cada versão ganha uma linha no [CHANGELOG](CHANGELOG.md). A versão aparece no rodapé da tela inicial.

### Como funciona por dentro

| Parte | Onde | O que faz |
|---|---|---|
| Motor de regras | `src/game/engine.ts`, `rules.ts`, `model.ts` | Função pura `reduce(estado, jogador, ação) → novo estado`. Só o aparelho do banqueiro executa. |
| Tabuleiros | `src/game/data/`, `src/game/custom.ts` | Dados dos tabuleiros prontos e dos personalizados (código `HERDADE1:…`, comprimido em base64url). |
| Conexão | `src/net/session.ts` | WebRTC via PeerJS em estrela: os jogadores enviam ações, o banqueiro aplica as regras e devolve o estado. Cada aparelho tem uma chave secreta, e o banqueiro recusa conexões sem ela. |
| Auditoria | `src/app/audit.ts` | Cada jogador confere se as mudanças de saldo batem com o extrato e avisa se algo mudou sem registro. |
| Estado do app | `src/app/store.ts` | Navegação, sessão, reconexão e partidas salvas no aparelho. |
| NFC e QR | `src/device/` | Web NFC para gravar e ler os cartões; leitura de QR code pela câmera. |
| Telas | `src/screens/` | Celular, computador (`Desk.tsx`) e telão (`Tv.tsx`). |
| Aparência | `src/styles.css`, `src/app/theme.ts`, `src/app/textScale.ts` | Tema claro/escuro e tamanho do texto, todo em `rem`. |

Navegadores antigos (como o das TVs LG webOS 5) recebem um build separado pelo `@vitejs/plugin-legacy`.

### Privacidade

O Herdade não tem servidor próprio nem conta de usuário. O apelido e as partidas ficam guardados só no aparelho; a única coisa que passa por um servidor externo é a apresentação inicial entre os aparelhos (servidor público do PeerJS). Detalhes na tela **Privacidade** do site.

### Identidade visual

Verde-noite e marfim com ouro champanhe, **Cormorant Garamond** nos títulos e saldos e **Inter** no restante. As duas fontes são livres (SIL Open Font License; licenças em `licenses/`).

---

<details>
<summary><strong>App Android (versão anterior, sem manutenção)</strong></summary>

A primeira versão do Herdade foi um app Android nativo (Kotlin + Jetpack Compose), ainda presente na pasta `app/`. Ele **não conversa com o site**: usa rede local (Google Nearby Connections) em vez de internet.

- **Abrir:** a pasta raiz no Android Studio (Ladybug ou mais novo); rodar em dois ou mais celulares Android 8.0+ com Google Play Services.
- **Testes:** `./gradlew :app:testDebugUnitTest`.
- **APK:** `.github/workflows/apk.yml` gera o APK a cada push fora de `web/`.
- **Pagamento:** cartão Herdade emulado por HCE (AID `F048455244414445`) no celular de quem paga e modo leitor no de quem cobra; o NFC só identifica as duas pontas, nenhum valor passa por ele.
- **Pendências que ficaram:** cartas do segundo tabuleiro não cadastradas, sem tema claro, ícone provisório.

</details>

---

Herdade é um app de apoio independente e não oficial. Não tem ligação com os fabricantes de nenhum jogo de tabuleiro e não usa logotipos nem a arte das caixas.

© 2026 João Santanna
