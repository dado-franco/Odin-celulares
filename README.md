# Odin — celulares

Jogo Odin online entre celulares, no mesmo esquema do Sea Salt & Paper,
do Pipoca e do Nanatoridori: sala com código de 3 letras ou QR Code,
nome obrigatório, cor única por pessoa, estado replicado peer-to-peer
cifrado (AES-GCM sobre MQTT público), partida salva, auto-atualização
fora da partida, iPad proporcional, borda/som/vibração na sua vez.

## Regras (guia enviado pelo Alexandre em 2026-12-28)

- 54 cartas: 6 cores (vermelho, verde, preto, azul, rosa, laranja),
  números de 1 a 9. Cartas do PDF "Cartas vikings" (Drive).
- 2 a 6 jogadores, 9 cartas cada. Com 2 pessoas, duas cores inteiras
  saem do baralho antes de embaralhar (sorteadas; com 3, nenhuma sai).
- Quem abre a rodada joga uma única carta. Depois: valor maior que o
  da mesa, mesma quantidade de cartas ou uma a mais; com 2+, todas da
  mesma cor ou do mesmo número. Valor = números colados do maior para
  o menor (2 e 8 = 82; 2, 9 e 4 = 942).
- Depois de jogar, pega uma carta da jogada superada (escolhe, se for
  conjunto; as outras vão ao descarte). Carta única anterior vem direto.
- Passar é livre e não elimina. Todos passando, o centro vai ao
  descarte e quem fez a última jogada abre a próxima rodada.
- A mão acaba quando alguém fica sem cartas: jogando a última (sem
  pegar do centro) ou, ao abrir uma rodada, baixando a mão inteira se
  for toda da mesma cor ou do mesmo número.
- 1 ponto por carta que sobrou (ponto é ruim). Nova mão: embaralha
  tudo, 9 cada, começa quem está à esquerda de quem começou a anterior.
- Limite da partida escolhido na sala: 1 mão, 10, 15 (padrão) ou 20
  pontos. Ao atingir, vence quem tem menos; empate divide.

## Arquivos

- `index.html` — página + CSS (paleta teal do jogo inteiro: home
  teal com degradê sutil, mesa teal mais fundo para leitura e
  janelas claras semitransparentes com texto azul-marinho)
- `app.js` — regras, sala/MQTT, interface (v10, PROTO 1; pacote de interação/topo do Eduardo — seleção
  deslizando, bando superado à direita inclinado, reorganizar e
  pegar carta arrastando com marca de inserção, topo em faixa
  estilo Pipoca com selo dia/noite, CONVITE/PLACAR orgânicos,
  “Rodada N”, SUA VEZ em estandarte vermelho, plaquinha de
  contagem e nome em Caveat embutida, sem Organizar nem selos
  de valor; teclado Android não finge
  paisagem, igual ao Pipoca v75 — aviso de virar pela
  orientação real do aparelho e, sem ela, digitando nunca
  conta como deitado; fundo da
  mesa dia/noite inspirado nas caixas — céu, montanhas com neve,
  nuvens e chão de neve, mesmo desenho nos dois modos, seguindo o
  claro/escuro do aparelho e trocável no menu do logo, escolha
  guardada no aparelho; na home,
  logo ODIN branco da imagem do Alexandre, cinco frentes sorteadas
  do baralho a cada acesso, sem repetir, brincando pelo espaço —
  de vez em quando uma empurra a vizinha pro lado e fica na frente,
  e a empurrada revida nela ou empurra outra; Criar/Continuar
  diretos na home, contagem de oponentes em leque+número tocável
  pelo nome, descarte inclinado no canto, próxima mão automática
  após ~5s no aparelho de quem venceu; mão de 9 cartas com
  sobreposição dinâmica para caber na largura da tela)
- `cards-data.js` — 54 frentes + verso em WebP data-URI e o logo
  ODIN branco transparente em PNG data-URI
- `vendor/` — qrcode, jsQR, MQTT (mesmos dos outros jogos)
- ícone do Alexandre (viking com escudo): favicon 64 e
  apple-touch 180 embutidos em data-URI no `index.html`,
  192/512 embutidos no `manifest.webmanifest` (tema teal);
  `icon-192.png`/`icon-512.png` locais, fonte em `assets-src/`
- `tests/test.js` — `node tests/test.js`
- `assets-src/` — PDF das cartas e contatos (não publicar)

## Publicação

Precisa de um repositório novo no GitHub (sugestão: `Odin-celulares`,
público, com GitHub Pages na branch main), como nos outros jogos.
Publicar: index.html, app.js, cards-data.js, vendor/*,
manifest.webmanifest, README.md (ícones já embutidos).
