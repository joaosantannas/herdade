# Herdade: contexto para o Claude

Herdade é um banco digital (PWA) para jogos de tabuleiro presenciais de compra e venda de imóveis. O tabuleiro, os dados e as cartas ficam na mesa; o app cuida do dinheiro. Site: https://joaosantannas.github.io/herdade/

Dono do projeto: João Pedro Santanna de Souza (GitHub `joaosantannas`, Instagram @jogueherdade). Escreve em português do Brasil, fuso America/Sao_Paulo. Responda sempre em português.

## Regras de trabalho (do João, valem sempre)

- **Identidade visual:** siga ao máximo a identidade já criada. Antes de qualquer modificação nela, pergunte e avise. Ele quer participar da elaboração e da escolha das soluções: apresente opções com prós e contras em vez de decidir sozinho.
- **Avise de todos os erros** encontrados, inclusive os que não forem do pedido atual.
- **Sons:** apresente as opções com áudio (Web Audio num exemplo tocável) antes de ele escolher.
- **Sem nome de jogos** no título, na descrição, no Google, no marketing ou em páginas públicas. Em capturas de divulgação, um tabuleiro com nome de jogo vira "Tabuleiro clássico". No código e nos dados internos os nomes podem continuar.
- **Depois de publicar**, mande capturas do resultado (tema escuro e claro quando for visual) e um resumo curto do que mudou e das escolhas feitas sem consulta.

## Versões

- Major atual: 2. Toda mudança publicada sobe a versão: funcionalidade ou regra nova = minor (2.43.0 → 2.44.0); visual ou correção = patch (2.43.1 → 2.43.2).
- Atualize `web/package.json` e as duas linhas de versão de `web/package-lock.json`.
- No `CHANGELOG.md`, insira a nova linha **na linha 7** (logo abaixo do cabeçalho da tabela): `| X.Y.Z | DD/MM/AAAA | descrição |`.
- Quando a lista de funcionalidades mudar, atualize também o `README.md`, `web/public/llms.txt`, `web/public/llms-full.txt` e `web/public/funcionalidades/index.html`.

## Estrutura

- `web/`: o site (Vite 5 + React 18 + TypeScript, vite-plugin-pwa com base `/herdade/`, plugin-legacy). É o produto atual.
- `app/`: o antigo app Android em Kotlin. Não mexer sem pedido.
- `web/src/game/`: motor de regras puro. `engine.ts` (reducer: estado, jogador, ação → novo estado), `model.ts` (tipos e `defaultConfig`), `rules.ts`, `data/` (tabuleiros e as 118 cartas de sorte em `biJunior.ts`). Testes em `engine.test.ts`.
- `web/src/net/session.ts`: conexão PeerJS/WebRTC. O banqueiro é o host e roda o motor; os outros enviam ações. O host troca `rand` por números seguros em rolagens e sorteios.
- `web/src/screens/`: telas (Panel, Bank, Money, Deals, Auction, Estate, Setup, Tv, Desk, HowTo, Privacy, BoardEditor, DeedCard).
- `web/src/ui/`: componentes (`kit.tsx`, `icons.tsx`, `LuckCard.tsx`, `JailHold.tsx`, `Dice.tsx`…). `web/src/app/`: store, sons (`sound.ts`), tema, tamanho do texto.
- `web/src/styles.css`: todos os estilos e tokens (variáveis CSS do tema escuro e do claro).
- `web/public/`: fontes, imagens da tela inicial, ícones, `sitemap.xml`, `llms.txt`, `llms-full.txt` e a página estática `funcionalidades/` (HTML simples, lida por buscadores e IAs sem JavaScript).

## Comandos (em `web/`)

- `npm ci`, `npm run dev`, `npm run build` (inclui `tsc --noEmit`), `npx vite preview --port 4173`.
- `npx vitest run` e `npx tsc --noEmit -p .` antes de publicar.
- Teste com vários aparelhos: um PeerServer local (`peer` na porta 9000) e o site aberto com `?peer=127.0.0.1:9000`. Na tela inicial, "Começar a jogar" › "Experimentar" abre a mesa de teste sem outros jogadores.

## Publicar

- Push na `main` com mudanças em `web/**` roda `.github/workflows/site.yml`: `npm test`, build e publicação na branch `gh-pages` (GitHub Pages). Confira se o workflow terminou com sucesso.
- Commits curtos em português, começando pela versão: `2.43.2: Detenção abaixo das últimas operações`.
- O `apk.yml` só roda para mudanças fora de `web/`.

## Identidade visual (visual iOS, 2.46.0)

Desde a 2.46.0 o app segue as Human Interface Guidelines da Apple, a pedido do João ("visual iOS completo"). As regras ficam em `web/src/apple.css`, carregado depois de `visual.css` (visual novo da 2.44.0) e de `styles.css` (base e visual antigo "Noite"). Para mudar a aparência, prefira editar `apple.css`.

- **Cores do sistema iOS.** Escuro (padrão): fundo `#000000`, superfície `#1C1C1E`, elevada `#2C2C2E`, tinta branca, tinta suave `rgba(235,235,245,.6)`, separador `rgba(84,84,88,.65)`. Claro: fundo `#F2F2F7`, superfície `#FFFFFF`, tinta preta, tinta suave `rgba(60,60,67,.6)`.
- **Cor de destaque (tint):** azul do sistema `#0A84FF` no escuro e `#007AFF` no claro (variáveis `--tint` e `--gold`). Verde `#30D158`/`#34C759`, vermelho `#FF453A`/`#FF3B30`, amarelo `#FFD60A`/`#FFCC00` (Encerrar minha vez). As cartas de propriedade continuam nas cores vivas dos grupos.
- **Folhas** seguem o tema: escuras (`#1C1C1E`) no escuro e cinza-claro agrupado no claro, com alça de 36 × 5. As folhas de menu e pergunta flutuam com margem, em vidro, cantos de 36 px.
- **Tipografia:** fonte do sistema (`-apple-system`, SF Pro no iPhone e no Mac; Roboto no Android; Inter como reserva). Título grande 34 px em negrito, título 22, corpo 17, subtítulo 15, nota 13; cabeçalhos de seção em caixa alta, 13 px, cinza. Algarismos de largura fixa.
- **Liquid Glass (2.46.1, `web/src/liquid.css`, carregado depois de `apple.css`):** vidro só na camada de navegação que flutua sobre o conteúdo (barra de abas, botões redondos da barra de cima, selos, folhas, avisos e o título que encolhe). Desfoque forte com cor saturada, borda fina clara e brilho na borda de cima; a aba escolhida fica numa gota mais clara; ao tocar, o vidro cresce um pouco. Sem vidro sobre vidro; conteúdo com cores sólidas; menos transparência e mais contraste do aparelho viram superfícies sólidas.
- **Barra de abas:** cápsula de vidro flutuante, com ícone e nome; a aba ativa fica azul. **Títulos grandes que encolhem:** ao rolar Extrato, Patrimônio e Ajustes, o título passa para uma barra translúcida no topo (`CompactTitle` em `App.tsx`).
- **Botões:** preenchido azul (50 px, cantos 12), cinza com texto azul, cápsulas pequenas; ao tocar, ficam mais claros (sem encolher). **Voltar** das folhas: botão redondo de vidro só com a seta, título centrado.
- **Listas agrupadas** com linhas de 44 px e separadores finos recuados; controles segmentados e interruptores (51 × 31, verde) do iOS.
- **Confirmações:** "deslize para confirmar" (SwipeConfirm) em comprar, cobrar e pagar; Detenção e falência continuam com "segure para confirmar".
- **Voz:** formal e calma, frases curtas, sem pontos de exclamação.
- **Acessibilidade:** respeitar o tamanho de letra do aparelho (75% a 130%), reduzir movimento, mais contraste e alvos de toque grandes.
- **Computador:** a partir de ~1440 px de largura, o painel fica à direita e a aba aberta à esquerda.
- **Demonstração:** `VITE_DEMO=1 npm run build` gera uma versão com três jogadores simulados na mesa de teste (`src/app/demo.ts`); não entra no site normal. `SITE_BASE` muda o endereço base do build.

## Decisões já tomadas (não reverter sem pedido)

- Sons: sino **B3** quando a compra é aprovada e ao confirmar compra e pagamento; **P1 (Mensagem)** quando chega proposta. Avisos de leilão têm som próprio. Todos respeitam a opção de som desligado.
- "Encerrar minha vez" só aparece na sua vez: cápsula de vidro tingida de amarelo logo acima da barra de abas (desde o Liquid Glass; antes era uma aba presa no alto da barra).
- "Ir para a Detenção" fica abaixo de "Últimas operações" no painel.
- Aprovação de pedidos: por padrão qualquer jogador aprova, menos quem pediu (opção para só o banqueiro). Cartas de sorte também passam por aprovação.
- Operações próprias (comprar, construir, hipotecar, pró-labore, tirar carta) só na sua vez; pagar cobranças, aceitar propostas e dar lances valem a qualquer hora.
- Leilão em vez, com tela própria: cada um, na ordem, cobre o lance ou desiste; vence quem sobrar.
- Cobrar mostra Cartão, QR code e Lista lado a lado.
- Barra inferior com cerca de 62 px de altura (cápsula de vidro).
- Voltar do celular nunca fecha o app sem querer: fecha a folha ou a carta aberta, volta uma tela, volta ao painel a partir das outras abas e, no painel ou na tela inicial, pede um segundo gesto em até 2 s (`onPop` em `App.tsx`, `pushBackLayer` no store).
- Alças cinzas só onde fecham algo: folhas (`Sheet`) e telas de tarefa (`.as-sheet`) fecham ao arrastar a alça para baixo (`ui/drag.ts`), mostrando a tela de trás enquanto descem; o botão físico de voltar e o botão de voltar do app fazem a mesma animação (`store.animatedBack`). Cada tela nova abre no topo e, ao voltar, a anterior recupera a rolagem. As áreas brancas das abas (`.paper`) não têm alça.
- Patrimônio mostra as propriedades como cartas empilhadas (`ui/DeckView.tsx`) com cinco modos: Pilha, Carteira (padrão), Leque 3D, Espalhadas e Lista; a escolha fica salva no aparelho; tocar numa carta abre o detalhe.
- As cartas ao lado do saldo no painel só aparecem com propriedades, uma por cor de grupo (até 3).
- A tela inicial é a porta de entrada do app; não criar uma página de apresentação antes dela nem mudar o endereço `/herdade/`.
