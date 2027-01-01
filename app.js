/* Odin online v5 — P2P estado replicado, MQTT AES-GCM,
   código 3 letras/QR. Herança Sea Salt/Pipoca/Odin.
   Regras do guia enviado pelo Alexandre (2026-12-28). */
(function(global){'use strict';
var VERSAO_ATUAL=119,PROTO=1,MAX_JOGADORES=6,OK={ok:true};
function err(m){return{ok:false,error:m};}
var CORES_CARTAS=['vermelho','verde','preto','azul','rosa','laranja'];
/* home: cinco frentes sorteadas do baralho inteiro (54), sem repetir;
   novo sorteio a cada acesso à tela inicial */
function sortearCartasFlutuantes(){
 var baralho=[];
 CORES_CARTAS.forEach(function(cor){for(var v=1;v<=9;v++)
  baralho.push({color:cor,value:v});});
 for(var i=baralho.length-1;i>0;i--){
  var j=Math.floor(Math.random()*(i+1)),tmp=baralho[i];
  baralho[i]=baralho[j];baralho[j]=tmp;}
 return baralho.slice(0,5);}
/* home: de vez em quando uma carta empurra a vizinha pro lado e
   fica na frente; a empurrada revida na mesma ou empurra outra */
function vizinhosFlutuantes(i,n){
 var v=[];if(i>0)v.push(i-1);if(i<n-1)v.push(i+1);return v;}
function sortearEmpurraoHome(n,ultimoAtacante,aleatorio){
 var random=aleatorio||Math.random,a;
 do{a=Math.floor(random()*n);}
 while(n>1&&a===ultimoAtacante);
 var viz=vizinhosFlutuantes(a,n);
 return{atacante:a,
  vitima:viz[Math.floor(random()*viz.length)]};}
function sortearRevancheHome(atacante,vitima,n,aleatorio){
 var random=aleatorio||Math.random;
 var outras=vizinhosFlutuantes(vitima,n).filter(function(x){
  return x!==atacante;});
 var revida=outras.length===0||random()<0.5;
 return{atacante:vitima,
  vitima:revida?atacante:
   outras[Math.floor(random()*outras.length)],revida:revida};}
var LIMITES=['1mao',10,15,20];
/* v95: avatar escolhido na tela inicial viaja no estado do
   jogador, pra tela de fim de rodada mostrar exatamente ele */
var AVATARES_IDS=['guerreira','mago','arvore','viking-bau','capuz',
 'cajado','barba','bardo','escudo'];
function avatarValido(id){
 return AVATARES_IDS.indexOf(id)>=0?id:null;}
  var PLAYER_COLORS = [
    { id: 'cinza-claro', name: 'Cinza claro', hex: '#9aa3ad', filtro: 'grayscale(1) brightness(1.12) contrast(1.02)' },
    { id: 'vermelho', name: 'Vermelho', hex: '#e5392e', filtro: 'hue-rotate(148deg) saturate(1.6)' },
    { id: 'azul', name: 'Azul', hex: '#1565c0', filtro: 'saturate(1.25) brightness(.92)' },
    { id: 'amarelo', name: 'Amarelo', hex: '#f9e04b', filtro: 'hue-rotate(198deg) brightness(1.45) contrast(1.2)' },
    { id: 'verde', name: 'Verde', hex: '#0b7a43', filtro: 'hue-rotate(285deg) saturate(1.55) brightness(.82) contrast(1.1)' },
    { id: 'roxo', name: 'Roxo', hex: '#6a1fb8', filtro: 'hue-rotate(55deg) saturate(1.55) brightness(.88) contrast(1.1)' },
    { id: 'laranja', name: 'Laranja', hex: '#ef6c00', filtro: 'hue-rotate(180deg) saturate(1.9) brightness(.95) contrast(1.1)' },
    { id: 'rosa', name: 'Rosa', hex: '#ec2f8f', filtro: 'hue-rotate(115deg) saturate(1.5)' },
    { id: 'marrom', name: 'Marrom', hex: '#5a2d16', filtro: 'sepia(.7) saturate(1.2) brightness(.75)' }
  ];
  /* Migração da paleta antiga de 20 cores (até a v54): cada cor
     removida cai na mais parecida das atuais, se estiver livre;
     senão a pessoa recebe outra livre (sem colisão até 9). v87:
     marrom voltou como cor (avatar Barba da tela inicial). Vale pra
     partida salva/snapshot, cor guardada no aparelho e aparelho
     ainda numa versão antiga entrando/trocando de cor. */
  var CORES_REMOVIDAS = {
    'turquesa': 'verde', 'preto': 'cinza-claro', 'cinza': 'cinza-claro',
    'lima': 'verde', 'magenta': 'rosa', 'azul-marinho': 'azul',
    'coral': 'vermelho', 'verde-escuro': 'verde', 'vinho': 'vermelho',
    'dourado': 'amarelo', 'lilas': 'roxo', 'ciano': 'azul'
  };
  function corMigrada(id) {
    if (PLAYER_COLORS.some(function (c) { return c.id === id; })) {
      return id;
    }
    return CORES_REMOVIDAS[id] || null;
  }
  function clarear(hex, fracao) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function mix(c) { return Math.round(c + (255 - c) * fracao); }
    function dois(c) { return ('0' + c.toString(16)).slice(-2); }
    return '#' + dois(mix(r)) + dois(mix(g)) + dois(mix(b));
  }
  function escurecer(hex, fracao) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function mix(c) { return Math.round(c * (1 - fracao)); }
    function dois(c) { return ('0' + c.toString(16)).slice(-2); }
    return '#' + dois(mix(r)) + dois(mix(g)) + dois(mix(b));
  }
  /* texto: variante legível do nome — clareada no fundo escuro,
     escurecida no fundo claro (amarelo some no creme) */
  function playerColorInfo(id, claro) {
    for (var i = 0; i < PLAYER_COLORS.length; i++) {
      if (PLAYER_COLORS[i].id === id) {
        var c = PLAYER_COLORS[i];
        return { id: c.id, name: c.name, hex: c.hex, filtro: c.filtro,
          texto: claro
            ? escurecer(c.hex, 0.5)
            : clarear(c.hex, 0.38) };
      }
    }
    /* cor removida na v55 cai na equivalente; desconhecida: azul */
    return playerColorInfo(CORES_REMOVIDAS[id] || 'azul', claro);
  }
  function corValida(id) {
    return PLAYER_COLORS.some(function (c) { return c.id === id; });
  }
  /* Primeira cor livre para quem não tem padrão nem escolha: azul
     primeiro, depois a ordem da paleta. Com as 8 já usadas (sala
     com mais de 8), a menos usada — repetir o mínimo possível,
     nunca empilhar todo mundo no azul. `counts` = usos por cor. */
  function primeiraCorLivre(counts) {
    var ordem = ['azul'].concat(PLAYER_COLORS.map(function (c) {
      return c.id;
    }).filter(function (id) { return id !== 'azul'; }));
    var melhor = ordem[0];
    for (var i = 0; i < ordem.length; i++) {
      if (!counts[ordem[i]]) return ordem[i];
      if (counts[ordem[i]] < counts[melhor]) melhor = ordem[i];
    }
    return melhor;
  }
  /* Cores já definidas pelo Alexandre para a turma dele. */
  var DEFAULT_PLAYER_COLORS = {
    'luciane': 'rosa', 'eduardo': 'laranja',
    'alexandre': 'azul', 'joao paulo': 'verde'
  };
  function normalizePlayerName(name) {
    var n = String(name || '').trim().toLowerCase();
    if (n.normalize) n = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return n;
  }
  /* Mapa id -> cor das 8 para todos, sem mexer no estado. Quem já
     tem cor válida e ainda não repetida mantém; cor removida na
     v55 tenta a equivalente; duplicada/removida sem equivalente
     livre cai no padrão do nome ou na primeira livre — sem
     colisão até 8 pessoas, repetindo a menos usada acima disso.
     Determinístico pela ordem dos jogadores: igual em todos os
     aparelhos ao migrar partida salva/snapshot antigo. */
  function assignedPlayerColors(state) {
    var counts = {}, result = {};
    state.players.forEach(function (p) {
      if (corValida(p.color) && !counts[p.color]) {
        result[p.id] = p.color; counts[p.color] = 1;
      }
    });
    state.players.forEach(function (p) {
      if (result[p.id]) return;
      var migrada = corMigrada(p.color);
      var padrao = DEFAULT_PLAYER_COLORS[normalizePlayerName(p.name)];
      var color = (migrada && !counts[migrada]) ? migrada
        : (padrao && !counts[padrao]) ? padrao
        : primeiraCorLivre(counts);
      result[p.id] = color;
      counts[color] = (counts[color] || 0) + 1;
    });
    return result;
  }
  function ensurePlayerColors(state) {
    var map = assignedPlayerColors(state);
    state.players.forEach(function (p) { p.color = map[p.id]; });
    return state;
  }
  /* Cor de quem está entrando: a escolhida (migrada, se for da
     paleta antiga) vale se estiver livre; senão o padrão do nome
     (se livre) ou a primeira livre — nunca rouba de quem já está
     na sala. Com as 8 usadas, a menos usada. */
  function pickPlayerColor(state, name, wanted) {
    var counts = {};
    var map = assignedPlayerColors(state);
    Object.keys(map).forEach(function (id) {
      counts[map[id]] = (counts[map[id]] || 0) + 1;
    });
    var querida = corMigrada(wanted);
    if (querida && !counts[querida]) return querida;
    var padrao = DEFAULT_PLAYER_COLORS[normalizePlayerName(name)];
    if (padrao && !counts[padrao]) return padrao;
    return primeiraCorLivre(counts);
  }

  /* ---------------- RNG com estado (persiste junto da partida) ------
   * xoshiro128** com a semente de 16 bytes guardada no estado
   * replicado (rngState + rngExtra): distribuição e sorteio saem
   * iguais em todos os aparelhos, sem anfitrião decidindo. */
  function rotl32(x, k) { return ((x << k) | (x >>> (32 - k))) >>> 0; }
  function expandirSemente(seed) {
    var z = seed >>> 0, palavras = [];
    for (var i = 0; i < 4; i++) {
      z = (z + 0x9E3779B9) >>> 0;
      var t = z;
      t = Math.imul(t ^ (t >>> 16), 0x21F0AAAD);
      t = Math.imul(t ^ (t >>> 15), 0x735A2D97);
      palavras.push((t ^ (t >>> 15)) >>> 0);
    }
    if (!palavras[0] && !palavras[1] && !palavras[2] && !palavras[3]) {
      palavras[0] = 0x9E3779B9; // xoshiro não pode ficar todo zero
    }
    return palavras;
  }
  function palavrasRng(state) {
    var e = state.rngExtra;
    if (!Array.isArray(e) || e.length !== 3 ||
        e.some(function (w) { return typeof w !== 'number'; })) {
      var p = expandirSemente(
        typeof state.rngState === 'number' ? state.rngState : 0);
      state.rngState = p[0];
      state.rngExtra = [p[1], p[2], p[3]];
    }
    return [state.rngState >>> 0, state.rngExtra[0] >>> 0,
      state.rngExtra[1] >>> 0, state.rngExtra[2] >>> 0];
  }
  function rand(state) {
    var s = palavrasRng(state);
    var resultado = Math.imul(rotl32(Math.imul(s[1], 5), 7), 9) >>> 0;
    var t = (s[1] << 9) >>> 0;
    s[2] = (s[2] ^ s[0]) >>> 0;
    s[3] = (s[3] ^ s[1]) >>> 0;
    s[1] = (s[1] ^ s[2]) >>> 0;
    s[0] = (s[0] ^ s[3]) >>> 0;
    s[2] = (s[2] ^ t) >>> 0;
    s[3] = rotl32(s[3], 11);
    state.rngState = s[0];
    state.rngExtra = [s[1], s[2], s[3]];
    return resultado / 4294967296;
  }
  function shuffle(state, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand(state) * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

function novoJogador(id,name,color,avatar){return{id:id,name:name,color:color,
 avatar:avatarValido(avatar),hand:[],score:0};}
function findPlayer(s,id){return s.players.filter(function(p){return p.id===id;})[0]||null;}
function playerIndex(s,id){for(var i=0;i<s.players.length;i++)if(s.players[i].id===id)return i;return-1;}
function currentPlayer(s){return s.players[s.currentIdx]||null;}
function canStart(s){return s.phase==='lobby'&&s.players.length>=2&&s.players.length<=6;}
function createGame(name,seed,id,color,avatar){
 var s={phase:'lobby',seq:0,players:[],hand:0,round:0,starterIdx:0,currentIdx:0,
  deck:[],discard:[],active:null,pending:null,passes:0,lastPlayIdx:-1,
  removedColors:[],limit:'1mao',handWinnerId:null,matchWinnerIds:[],hostId:id,
  history:[],lastEvent:null,rngState:0};
 if(Array.isArray(seed)&&seed.length)s.rngState=seed[0]>>>0;
 else if(typeof seed==='number')s.rngState=seed>>>0;
 else s.rngState=Math.floor(Math.random()*4294967296)>>>0;
 s.players.push(novoJogador(id,String(name||'').trim().slice(0,30),
  pickPlayerColor(s,name,color),avatar));
 return s;}
/* Valor do conjunto: números em ordem decrescente colados
   (2 e 8 = 82; 2, 9 e 4 = 942; 5 e 5 = 55). */
function ordenadasDesc(cards){
 return cards.slice().sort(function(a,b){return b.value-a.value;});}
function valorConjunto(cards){
 return Number(ordenadasDesc(cards).map(function(c){return c.value;})
  .join(''));}
function mesmoGrupo(cards){
 if(cards.length<2)return true;
 var cor=cards[0].color,num=cards[0].value;
 return cards.every(function(c){return c.color===cor;})||
        cards.every(function(c){return c.value===num;});}
/* Jogada válida sobre a mesa (sem olhar de quem é a vez):
   abertura = 1 carta, ou a mão inteira se toda da mesma cor/número;
   resposta = mesma quantidade ou uma a mais, valor maior,
   2+ cartas todas da mesma cor ou do mesmo número.
   Excecao do bater (v102, regressao corrigida): jogar TODAS as
   cartas da mao de uma vez, todas da mesma cor ou do mesmo
   numero, vale fora da escalada — nao precisa mesma quantidade
   nem uma a mais, nem valor maior. E o unico momento fora da
   escalada; fora isso a escalada vale inteira. */
function ehBater(p,cards){
 return cards.length>0&&cards.length===p.hand.length&&
  mesmoGrupo(cards);}
function jogadaValida(s,p,cards){
 if(!cards.length)return false;
 if(ehBater(p,cards))return true;
 if(!s.active)return cards.length===1;
 if(cards.length!==s.active.cards.length&&
    cards.length!==s.active.cards.length+1)return false;
 if(!mesmoGrupo(cards))return false;
 return valorConjunto(cards)>s.active.value;}
/* Sala teste XXX (v40, ideia do Pipoca): digitar XXX na entrada
   cria uma sala LOCAL, sem servidor e sem segundo celular, com
   Jogador 1 e Jogador 2 no mesmo aparelho: o circulo no canto
   superior esquerdo troca de quem e a tela (como no Pipoca),
   sem NPC. O codigo XXX fica reservado: sala de verdade nunca
   sorteia nem adota XXX. */
var CODIGO_TESTE='XXX',JOGADOR_TESTE_ID='teste-xxx';
function ehCodigoTeste(code){
 return String(code||'').toUpperCase().replace(/[^A-Z]/g,'')===CODIGO_TESTE;}
/* Toque na mão: as cartas se sobrepõem (fileira grande), então quem
   recebe o toque é a faixa horizontal de cada carta, não a carta que
   está por cima no desenho. Sem isso, a selecionada (que sobe e fica
   na frente) rouba o toque da vizinha e sobra sempre a mesma carta.
   lefts = left de cada carta; largura = largura de uma carta. */
/* Decisao do gesto na mao (previa mesa silhuetas v34, sem botao):
   uma carta so segue a mesma logica de varias: arrastar em
   qualquer direcao (cima, lado ou baixo) junta o grupo acima da
   linha das de baixo, linha dourada no limiar marca o encaixe
   na mao e soltar encaixa; arrastar bem mais pra cima, alem do
   limiar da mesa, mostra as silhuetas e soltar joga. Deslizar
   nao seleciona outras; selecao multipla so por toques. */
function decidirModoArrasto(dx,dy,jaSelecionada,qtdSelecionadas){
 if(Math.hypot(dx,dy)>18)return 'agrupar';
 return null;}
/* limiar da mesa: 105px pra cima (na escala da carta de 172px).
   O antigo (altura+24) caia na zona em que as cartas ja tinham
   parado de subir, e soltar antes dele so encaixava na mao. */
function naMesaArrasto(dy,altura){
 return dy<-(105*(altura||172)/172);}
/* posicao de encaixe entre as cartas de baixo (resto), a partir
   do indice alvo na mao inteira */
function posEncaixe(alvo,grupo){
 var antes=grupo.filter(function(g){return g<alvo;}).length;
 return Math.max(0,alvo-antes);}
/* v80: alvo por X pode ser depois da ultima carta (length);
   antes o centro mais perto era sempre o da ultima, entao o
   encaixe nunca passava dela pra direita */
function indiceAlvoPorX(centros,x){
 if(!centros.length)return 0;
 if(x>centros[centros.length-1])return centros.length;
 var best=0,bd=1e9;
 centros.forEach(function(centro,i){
  var d=Math.abs(x-centro);if(d<bd){bd=d;best=i;}});
 return best;}
function indiceCartaPorX(lefts,largura,x){
 if(!lefts.length||x<lefts[0])return -1;
 for(var i=0;i<lefts.length;i++){
  var fim=i+1<lefts.length?lefts[i+1]:lefts[i]+largura;
  if(x>=lefts[i]&&x<fim)return i;}
 return -1;}
function dealHand(s,starterIdx){
 var cores=CORES_CARTAS.slice();s.removedColors=[];
 if(s.players.length===2){ /* 2 pessoas: marrom escuro (preto) e vermelho fora, antes de embaralhar */
  s.removedColors=['preto','vermelho'];
  cores=cores.filter(function(cor){return s.removedColors.indexOf(cor)<0;});}
 var cards=[],uid=0;
 cores.forEach(function(cor){for(var v=1;v<=9;v++)
  cards.push({uid:'c'+(uid++),color:cor,value:v});});
 shuffle(s,cards);
 s.discard=[];s.active=null;s.pending=null;s.passes=0;s.lastPlayIdx=-1;
 s.round=1;s.handWinnerId=null;
 s.players.forEach(function(p){p.hand=cards.splice(0,9);});
 s.deck=cards; /* sobra fora da mão, não é baralho de compras */
 s.starterIdx=starterIdx;s.currentIdx=starterIdx;s.phase='playing';}
function fimDaMao(s,vencedor,descartadas){
 s.handWinnerId=vencedor.id;s.pending=null;
 var pontos={};
 s.players.forEach(function(p){pontos[p.id]=p.hand.length;p.score+=p.hand.length;});
 s.history.push({hand:s.hand,winnerId:vencedor.id,points:pontos});
 var acabou=s.limit==='1mao'||
  s.players.some(function(p){return p.score>=s.limit;});
 if(acabou){
  s.phase='matchEnd';
  var menor=Math.min.apply(null,s.players.map(function(p){return p.score;}));
  s.matchWinnerIds=s.players.filter(function(p){return p.score===menor;})
   .map(function(p){return p.id;});
  s.lastEvent={kind:'fimPartida',actorId:vencedor.id,winnerId:vencedor.id,
   matchWinnerIds:s.matchWinnerIds.slice(),hand:s.hand,
   descartadas:(descartadas||[]).slice()};
 }else{
  s.phase='handEnd';
  s.lastEvent={kind:'fimMao',actorId:vencedor.id,winnerId:vencedor.id,hand:s.hand,
   descartadas:(descartadas||[]).slice()};}}
function avancarVez(s){
 if(!s.players.length){s.currentIdx=0;return;}
 for(var passo=1;passo<=s.players.length;passo++){
  var idx=(s.currentIdx+passo)%s.players.length;
  /* proximo jogador ativo: quem esvaziou a mao nao recebe a vez
     (a mao deveria ter acabado; isto e a rede de seguranca) */
  if(s.phase!=='playing'||s.players[idx].hand.length>0){
   s.currentIdx=idx;return;}}
 s.currentIdx=(s.currentIdx+1)%s.players.length;}
/* Estado vindo de snapshot/aparelho antigo pode trazer currentIdx
   fora da lista ou lastPlayIdx perdido: sem conserto, currentId
   vira null e todo mundo fica no "nao e a sua vez" (limbo).
   Normaliza o turno a partir de pending/active. */
function normalizarTurno(s){
 if(!s.players.length){s.currentIdx=0;return s;}
 if(s.active&&s.active.ownerId){
  var donoIdx=playerIndex(s,s.active.ownerId);
  if(donoIdx>=0)s.lastPlayIdx=donoIdx;}
 if(s.pending&&playerIndex(s,s.pending.playerId)<0){
  s.discard=s.discard.concat(s.pending.cards||[]);s.pending=null;}
 if(s.pending){s.currentIdx=playerIndex(s,s.pending.playerId);return s;}
 if(typeof s.currentIdx!=='number'||s.currentIdx<0||
    s.currentIdx>=s.players.length){
  s.currentIdx=s.lastPlayIdx>=0?s.lastPlayIdx:0;
  if(s.active)avancarVez(s);}
 if(s.phase==='playing'&&s.active&&s.passes>=s.players.length-1&&
    s.currentIdx===s.lastPlayIdx){
  /* todos ja passaram mas a rodada nao fechou: fecha aqui,
     quem jogou por ultimo abre a proxima */
  s.discard=s.discard.concat(s.active.cards);
  s.active=null;s.passes=0;s.round++;s.currentIdx=s.lastPlayIdx;}
 return s;}
/* Assinatura do estado p/ detectar divergencia com o mesmo seq
   entre aparelhos (acao perdida/empate): sem isto, cada um acha
   que a vez e do outro e ninguem consegue agir. */
function hashEstado(s){
 if(!s)return '';
 var txt=JSON.stringify([s.phase,s.seq,s.currentIdx,s.passes,
  s.lastPlayIdx,s.active,s.pending,s.hand,s.round,
  s.players.map(function(p){return[p.id,p.score,
   p.hand.map(function(c){return c.uid;}).sort()];}),
  s.discard.map(function(c){return c.uid;})]);
 var h=2166136261;
 for(var i=0;i<txt.length;i++){h^=txt.charCodeAt(i);
  h=Math.imul(h,16777619);}
 return (h>>>0).toString(36);}
function applyAction(s,actorId,a){
 if(!a||typeof a.type!=='string')return err('Ação inválida.');
 var p=findPlayer(s,actorId);
 switch(a.type){
 case 'addPlayer':{
  if(s.phase!=='lobby')return err('A partida já começou.');
  var np=a.player||{},nome=String(np.name||'').trim().slice(0,30);
  if(!np.id||!nome)return err('Nome inválido.');
  if(findPlayer(s,np.id))return err('Você já está na sala.');
  if(s.players.length>=MAX_JOGADORES)return err('A sala já tem 6 jogadores.');
  s.players.push(novoJogador(np.id,nome,pickPlayerColor(s,nome,np.color),np.avatar));
  s.lastEvent={kind:'entrou',actorId:np.id};return OK;}
 case 'removePlayer':{
  if(s.phase!=='lobby')return err('Só antes de começar.');
  if(!p)return err('Jogador não está na sala.');
  /* na sala dá para tirar outra pessoa (a tela só oferece isso
     para quem está desconectado, senão o Começar trava) */
  var alvoId=a.targetId||actorId;
  var ri=playerIndex(s,alvoId);if(ri<0)return err('Jogador não está na sala.');
  s.players.splice(ri,1);
  s.lastEvent={kind:'saiuDaSala',actorId:actorId,targetId:alvoId};return OK;}
 case 'setColor':{
  if(!p)return err('Jogador não está na sala.');
  var cor=corMigrada(a.color);if(!cor)return err('Cor inválida.');
  if(p.color===cor)return OK;
  var dono=s.players.filter(function(x){return x.color===cor;})[0];
  if(dono)dono.color=p.color;p.color=cor;
  s.lastEvent={kind:'cor',actorId:actorId};return OK;}
 case 'setLimit':{
  if(!p)return err('Jogador não está na sala.');
  if(s.phase!=='lobby')return err('O limite só muda antes de começar.');
  if(LIMITES.indexOf(a.limit)<0)return err('Limite inválido.');
  s.limit=a.limit;s.lastEvent={kind:'limite',actorId:actorId,limit:a.limit};return OK;}
 case 'start':{
  if(!p)return err('Jogador não está na sala.');
  if(!canStart(s))return err('Precisa de 2 a 6 jogadores.');
  s.hand=1;s.matchWinnerIds=[];s.history=[];
  s.players.forEach(function(x){x.score=0;});
  dealHand(s,Math.floor(rand(s)*s.players.length));
  s.lastEvent={kind:'sorteio',starterId:currentPlayer(s).id,hand:1,
   removedColors:s.removedColors.slice()};return OK;}
 case 'play':{
  if(s.phase!=='playing'||s.pending)return err('Não dá para jogar agora.');
  if(!p||currentPlayer(s).id!==actorId)return err('Não é a sua vez.');
  /* v24: jogada amarrada aos uids, nao aos indices. No empate de
     seq (abertura x reorder concorrente) o perdedor reaplica a acao
     sobre estado novo; por indice pegava outra carta (abriu 2 em
     vez do 3) ou falhava e a abertura sumia: prints Eu1/Eu2. */
  var idx=[];
  if(Array.isArray(a.uids)&&a.uids.length){
   var vistosUid={};
   for(var u=0;u<a.uids.length;u++){
    if(vistosUid[a.uids[u]])return err('Cartas inválidas.');
    vistosUid[a.uids[u]]=1;
    var pos=-1;
    for(var h=0;h<p.hand.length;h++)if(p.hand[h].uid===a.uids[u])pos=h;
    if(pos<0)return err('Cartas inválidas.');
    idx.push(pos);}
  }else{
   idx=Array.isArray(a.indices)?a.indices.slice():[];
   if(!idx.length)return err('Escolha as cartas.');
   var vistos={};
   for(var i=0;i<idx.length;i++){
    if(typeof idx[i]!=='number'||idx[i]<0||idx[i]>=p.hand.length||vistos[idx[i]])
     return err('Cartas inválidas.');
    vistos[idx[i]]=1;}}
  var cards=idx.map(function(i){return p.hand[i];});
  /* v102 bater: mao inteira mesmo grupo joga fora da escalada,
     sem mesma quantidade/uma a mais nem valor maior */
  var bater=ehBater(p,cards);
  if(!bater&&!s.active&&cards.length>1&&cards.length<p.hand.length)
   return err('Abrindo a rodada é uma carta só, ou a mão inteira se for toda da mesma cor ou do mesmo número.');
  if(!bater&&s.active&&(cards.length!==s.active.cards.length&&
     cards.length!==s.active.cards.length+1))
   return err('Mesma quantidade de cartas da mesa, ou uma a mais.');
  if(cards.length>1&&!mesmoGrupo(cards))
   return err('Com duas ou mais, todas da mesma cor ou do mesmo número.');
  if(!bater&&s.active&&valorConjunto(cards)<=s.active.value)
   return err('Precisa valer mais que '+s.active.value+'.');
  var previous=s.active;
  p.hand=p.hand.filter(function(_,i){return idx.indexOf(i)<0;});
  s.active={ownerId:p.id,value:valorConjunto(cards),cards:ordenadasDesc(cards)};
  s.passes=0;s.lastPlayIdx=playerIndex(s,p.id);
  s.lastEvent={kind:'jogou',actorId:p.id,value:s.active.value,count:cards.length};
  if(p.hand.length===0){var descFim=previous?previous.cards.map(function(c){return c.uid;}):[];
   if(previous)s.discard=s.discard.concat(previous.cards);
   fimDaMao(s,p,descFim);return OK;} /* sem pegar do centro */
  if(previous&&previous.cards.length){
   if(previous.cards.length===1){
    p.hand.push(previous.cards[0]);
    s.lastEvent={kind:'jogouPegou',actorId:p.id,value:s.active.value,
     count:cards.length,pegou:previous.cards[0].uid};
    avancarVez(s);
   }else{
    s.pending={playerId:p.id,cards:ordenadasDesc(previous.cards)};
    s.lastEvent={kind:'escolherCarta',actorId:p.id,value:s.active.value,
     count:cards.length};}
  }else avancarVez(s);
  return OK;}
 case 'pickup':{
  if(!s.pending||s.pending.playerId!==actorId)
   return err('Nada para pegar agora.');
  var escolhida=null;
  s.pending.cards.forEach(function(c){if(c.uid===a.uid)escolhida=c;});
  if(!escolhida)return err('Carta inválida.');
  var restantes=s.pending.cards.filter(function(c){return c.uid!==a.uid;});
  s.discard=s.discard.concat(restantes);
  var pos=typeof a.indice==='number'?Math.max(0,Math.min(p.hand.length,a.indice)):p.hand.length;
  p.hand.splice(pos,0,escolhida);s.pending=null;
  s.lastEvent={kind:'pegou',actorId:p.id,pegou:escolhida.uid,
   pegouCarta:{uid:escolhida.uid,color:escolhida.color,
    value:escolhida.value},
   descartadas:restantes.map(function(c){return c.uid;})};
  avancarVez(s);return OK;}
 case 'pass':{
  if(s.phase!=='playing'||s.pending)return err('Não dá para passar agora.');
  if(!p||currentPlayer(s).id!==actorId)return err('Não é a sua vez.');
  if(!s.active)return err('Você abre a rodada: jogue uma carta.');
  s.passes++;
  s.lastEvent={kind:'passou',actorId:p.id};
  if(s.passes>=s.players.length-1){
   /* todos passaram: centro ao descarte, quem jogou por último abre */
   var descTodos=s.active.cards.map(function(c){return c.uid;});
   s.discard=s.discard.concat(s.active.cards);
   s.active=null;s.passes=0;s.round++;
   var abreIdx=s.lastPlayIdx>=0?s.lastPlayIdx:playerIndex(s,p.id);
   s.currentIdx=abreIdx;s.lastPlayIdx=abreIdx;
   s.lastEvent={kind:'todosPassaram',actorId:currentPlayer(s).id,round:s.round,
    descartadas:descTodos};
   return OK;}
  avancarVez(s);return OK;}
 case 'reorder':{
  if(!p)return err('Jogador não está na sala.');
  var ordem=Array.isArray(a.uids)?a.uids:[];
  if(ordem.length!==p.hand.length)return err('Ordem inválida.');
  var porUid={};p.hand.forEach(function(c){porUid[c.uid]=c;});
  var vistosUid={};
  for(var j=0;j<ordem.length;j++){
   if(vistosUid[ordem[j]])return err('Ordem inválida.');
   vistosUid[ordem[j]]=1;}
  var nova=ordem.map(function(u){return porUid[u];});
  if(nova.some(function(c){return !c;}))return err('Ordem inválida.');
  p.hand=nova;return OK;}
 case 'nextHand':{
  if(s.phase!=='handEnd')return err('A rodada não acabou.');
  if(!p)return err('Jogador não está na sala.');
  s.hand++;
  dealHand(s,(s.starterIdx+1)%s.players.length);
  s.lastEvent={kind:'novaMao',starterId:currentPlayer(s).id,hand:s.hand,
   removedColors:s.removedColors.slice()};return OK;}
 case 'newMatch':{
  if(s.phase!=='matchEnd'&&s.phase!=='handEnd')
   return err('A partida não acabou.');
  s.phase='lobby';s.hand=0;s.round=0;s.active=null;s.pending=null;
  s.deck=[];s.discard=[];s.history=[];s.matchWinnerIds=[];s.handWinnerId=null;
  s.players.forEach(function(x){x.hand=[];x.score=0;});
  s.lastEvent={kind:'novaPartida',actorId:actorId};return OK;}
 }
 return err('Ação desconhecida.');}
function viewFor(s,playerId,presence){
 presence=presence||{};
 var me=findPlayer(s,playerId);
 return{phase:s.phase,hand:s.hand,round:s.round,youId:playerId,limit:s.limit,
  deckCount:s.deck.length,discardCount:s.discard.length,
  discardTop:s.discard.length?s.discard[s.discard.length-1]:null,
  removedColors:s.removedColors.slice(),
  active:s.active?{ownerId:s.active.ownerId,value:s.active.value,
   cards:s.active.cards.slice()}:null,
  pending:s.pending?{playerId:s.pending.playerId,
   cards:s.pending.cards.slice()}:null,
  currentId:currentPlayer(s)?currentPlayer(s).id:null,
  starterId:s.players[s.starterIdx]?s.players[s.starterIdx].id:null,
  handWinnerId:s.handWinnerId,matchWinnerIds:s.matchWinnerIds.slice(),
  history:s.history,lastEvent:s.lastEvent,
  you:me?{id:me.id,hand:me.hand.slice(),score:me.score}:null,
  players:s.players.map(function(p){return{id:p.id,name:p.name,color:p.color,
   avatar:avatarValido(p.avatar),
   score:p.score,handCount:p.hand.length,
   connected:presence[p.id]!==false};})};}
function sanitizeState(state){
 var copy=JSON.parse(JSON.stringify(state||{}));
 if(typeof copy.seq!=='number'||isNaN(copy.seq))copy.seq=0;
 if(!Array.isArray(copy.players))copy.players=[];
 copy.players.forEach(function(p){
  if(!Array.isArray(p.hand))p.hand=[];
  p.avatar=avatarValido(p.avatar);
  if(typeof p.score!=='number')p.score=0;});
 ensurePlayerColors(copy);
 ['deck','discard','removedColors','matchWinnerIds','history']
  .forEach(function(k){if(!Array.isArray(copy[k]))copy[k]=[];});
 if(LIMITES.indexOf(copy.limit)<0)copy.limit='1mao';
 ['hand','round','currentIdx','starterIdx','passes','rngState']
  .forEach(function(k){if(typeof copy[k]!=='number')copy[k]=0;});
 if(typeof copy.lastPlayIdx!=='number')copy.lastPlayIdx=-1;
 if(typeof copy.hostId!=='string'||!copy.hostId)delete copy.hostId;
 if(copy.active&&!Array.isArray(copy.active.cards))copy.active=null;
 if(copy.pending&&!Array.isArray(copy.pending.cards))copy.pending=null;
 if(!Array.isArray(copy.rngExtra)||copy.rngExtra.length!==3||
  copy.rngExtra.some(function(w){return typeof w!=='number';}))delete copy.rngExtra;
 return normalizarTurno(copy);}
  /* ---------------- Relay público criptografado (MQTT) ----------------
   * Quem cria a sala gera um segredo de 128 bits que só vai no convite
   * (QR Code) ou no convite retido cifrado pela chave do código de 3
   * letras. Os nomes dos tópicos MQTT são derivados de
   * SHA-256(segredo) — o segredo nunca aparece no tópico — e cada
   * mensagem é cifrada com AES-GCM usando o segredo como chave, então
   * o servidor público só repassa texto cifrado. Todos publicam e
   * escutam o mesmo tópico da sala (peer-to-peer).
   *
   * Servidor (broker): quem cria tenta os servidores na ordem da lista
   * e fica no primeiro que responder; o índice desse servidor vai no
   * convite. Quem entra conecta SOMENTE nesse servidor (com reconexão
   * automática): cair para outro servidor não adiantaria, porque
   * celulares em servidores diferentes nunca se encontram. */
  var BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];

  var B64URL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function bytesToB64url(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      out += B64URL_CHARS[a >> 2];
      out += B64URL_CHARS[((a & 3) << 4) | ((b || 0) >> 4)];
      if (b != null) out += B64URL_CHARS[((b & 15) << 2) | ((c || 0) >> 6)];
      if (c != null) out += B64URL_CHARS[c & 63];
    }
    return out;
  }
  function b64urlToBytes(text) {
    var clean = String(text || '').replace(/[^A-Za-z0-9_-]/g, '');
    var bytes = [], acc = 0, bits = 0;
    for (var i = 0; i < clean.length; i++) {
      var v = B64URL_CHARS.indexOf(clean[i]);
      if (v === -1) continue;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); }
    }
    return new Uint8Array(bytes);
  }
  function randomBytes(n) {
    var bytes = new Uint8Array(n);
    /* v101: sortear nao pode derrubar a criacao da sala se o
       navegador nao entregar crypto (contexto nao seguro ou
       falha do aparelho): cai pra Math.random so nesse caso */
    try {
      if (!global.crypto || !global.crypto.getRandomValues) {
        throw new Error('sem crypto');
      }
      global.crypto.getRandomValues(bytes);
    } catch (e) {
      for (var i = 0; i < n; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return bytes;
  }
  function randomHex(nBytes) {
    return Array.prototype.map.call(randomBytes(nBytes), function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }

  /* Convite: "<índice do servidor>.<segredo em base64url>" */
  function encodeInvite(secretBytes, brokerIndex) {
    return brokerIndex + '.' + bytesToB64url(secretBytes);
  }
  function decodeInvite(text) {
    var raw = String(text || '').trim();
    var m = raw.match(/entrar=([0-9]+\.[A-Za-z0-9_-]+)/) ||
            raw.match(/^([0-9]+\.[A-Za-z0-9_-]+)$/);
    if (!m) throw new Error('Esse convite não é um convite do jogo.');
    var dot = m[1].indexOf('.');
    var brokerIndex = Number(m[1].slice(0, dot));
    var secret = b64urlToBytes(m[1].slice(dot + 1));
    if (!(brokerIndex >= 0 && brokerIndex < BROKERS.length) ||
        secret.length !== 16) {
      throw new Error('Convite incompleto ou danificado.');
    }
    return { brokerIndex: brokerIndex, secret: secret };
  }
  function inviteUrl(baseUrl, secretBytes, brokerIndex) {
    /* ?v=N força o celular de quem entra a buscar a página nova em vez
       de uma cópia antiga guardada; o convite vai no #fragmento */
    return String(baseUrl).split('#')[0].split('?')[0] +
      '?v=' + VERSAO_ATUAL + '#entrar=' +
      encodeInvite(secretBytes, brokerIndex);
  }

  /* Código curto da sala: 3 letras, sempre letras (nunca números nem
     caractere especial), sem letras ambíguas (I/L/O ficam fora, pela
     legibilidade). O código é independente do segredo da sala: nasce
     sorteado, fica guardado na partida salva, viaja entre os pares e
     pode ser trocado pela setinha ↻ sem desconectar ninguém. Como 3
     letras colidem (23^3), quem gera confere antes se o código está
     livre e quem entra pelo código confere os candidatos (ver
     chooseCodeCandidates): se houver mais de uma sala com o mesmo
     código, ele escolhe pela lista de quem já está nela. */
  var ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  function normalizeRoomCode(text) {
    var clean = String(text || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (clean.length !== 3) return null;
    for (var i = 0; i < clean.length; i++) {
      if (ROOM_CODE_CHARS.indexOf(clean[i]) === -1) return null;
    }
    return clean;
  }
  function randomRoomCode() {
    var code;
    do {
      var bytes = randomBytes(3); code = '';
      for (var i = 0; i < 3; i++) {
        code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
      }
    } while (ehCodigoTeste(code)); // XXX e a sala teste local
    return code;
  }
  function sha256Bytes(parts) {
    var total = 0;
    parts.forEach(function (part) { total += part.length; });
    var buf = new Uint8Array(total), pos = 0;
    parts.forEach(function (part) { buf.set(part, pos); pos += part.length; });
    return global.crypto.subtle.digest('SHA-256', buf)
      .then(function (hash) { return new Uint8Array(hash); });
  }
  /* O convite também fica guardado (retido) num tópico derivado do
     hash do código, cifrado com chave derivada do próprio código
     (PBKDF2): quem digita o código certo encontra e abre o convite;
     o tópico não contém o código em claro nem o segredo. */
  function roomCodeTopic(code) {
    return sha256Bytes([new TextEncoder().encode(
        'odin-codigo-topico-v1:' + code)])
      .then(function (hash) {
        var hex = Array.prototype.map.call(hash, function (b) {
          return ('0' + b.toString(16)).slice(-2);
        }).join('').slice(0, 32);
        return 'odin1/codigo/' + hex;
      });
  }
  function importCodeKey(code) {
    return global.crypto.subtle.importKey('raw',
      new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return global.crypto.subtle.deriveKey(
          { name: 'PBKDF2',
            salt: new TextEncoder().encode('odin-codigo-chave-v1'),
            iterations: 100000, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false,
          ['encrypt', 'decrypt']);
      });
  }
  /* Conteúdo retido do código: JSON com o convite, o próprio código,
     quando foi publicado (ts), quem já está na sala e a fase — é o que
     permite conferir colisão de código. Código trocado pela ↻ deixa
     um aviso de revogado no código antigo. */
  function encryptInviteForCode(code, inviteText, meta) {
    var iv = randomBytes(12);
    var inner = JSON.stringify({
      v: 1, invite: inviteText || null, code: code,
      ts: (meta && meta.ts) || Date.now(),
      revogado: !!(meta && meta.revogado),
      nomes: (meta && meta.nomes) || [],
      fase: (meta && meta.fase) || null
    });
    return importCodeKey(code).then(function (key) {
      return global.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv,
          additionalData: new TextEncoder().encode(
            'odin-codigo-convite-v1') },
        key, new TextEncoder().encode(inner));
    }).then(function (cipher) {
      return JSON.stringify({ v: 1, iv: bytesToB64url(iv),
        data: bytesToB64url(new Uint8Array(cipher)) });
    });
  }
  function decryptInviteWithCode(code, text) {
    var env;
    try { env = JSON.parse(text); } catch (e) { return Promise.resolve(null); }
    if (!env || env.v !== 1 || typeof env.iv !== 'string' ||
        typeof env.data !== 'string') return Promise.resolve(null);
    return importCodeKey(code).then(function (key) {
      return global.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b64urlToBytes(env.iv),
          additionalData: new TextEncoder().encode(
            'odin-codigo-convite-v1') },
        key, b64urlToBytes(env.data));
    }).then(function (plain) {
      var inner = JSON.parse(new TextDecoder().decode(plain));
      if (!inner || inner.v !== 1) return null;
      return { invite: inner.invite || null, code: inner.code || code,
        ts: inner.ts || 0, revogado: !!inner.revogado,
        nomes: Array.isArray(inner.nomes) ? inner.nomes : [],
        fase: inner.fase || null };
    }).catch(function () { return null; }); // código errado/adulterado
  }
  /* Dos convites retidos encontrados nos servidores para um código,
     decide: salas distintas (segredos diferentes) viram candidatos —
     quem entra escolhe se houver mais de uma; aviso de código trocado
     mais novo que qualquer convite significa código antigo revogado. */
  function chooseCodeCandidates(candidates) {
    var porSegredo = {}, revogadoTs = -1;
    (candidates || []).forEach(function (c) {
      if (!c) return;
      if (c.revogado) {
        if ((c.ts || 0) > revogadoTs) revogadoTs = c.ts || 0;
        return;
      }
      if (!c.invite) return;
      var segredo;
      try { segredo = bytesToB64url(decodeInvite(c.invite).secret); }
      catch (e) { return; }
      if (!porSegredo[segredo] || (c.ts || 0) > (porSegredo[segredo].ts || 0)) {
        porSegredo[segredo] = c;
      }
    });
    var salas = Object.keys(porSegredo).map(function (k) {
      return porSegredo[k];
    }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (!salas.length) {
      return revogadoTs >= 0 ? { revogado: true, salas: [] }
        : { revogado: false, salas: [] };
    }
    if (revogadoTs > (salas[0].ts || 0) && salas.length === 1) {
      return { revogado: true, salas: [] };
    }
    return { revogado: false, salas: salas };
  }

  function deriveTopics(secretBytes) {
    return global.crypto.subtle.digest('SHA-256', secretBytes)
      .then(function (hash) {
        var hex = Array.prototype.map.call(new Uint8Array(hash),
          function (b) {
            return ('0' + b.toString(16)).slice(-2);
          }).join('').slice(0, 32);
        return { sala: 'odin1/' + hex + '/sala', room: hex };
      });
  }
  function importRoomKey(secretBytes) {
    return global.crypto.subtle.importKey('raw', secretBytes,
      { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  function envelopeAad(from, to, seq) {
    return new TextEncoder().encode(from + '|' + to + '|' + seq);
  }
  /* Envelope: campos de roteamento em claro (from/to/seq), conteúdo
     cifrado. from/to/seq também vao como dados autenticados: mexer
     neles invalida a mensagem. */
  function encryptEnvelope(key, from, to, seq, message) {
    var iv = randomBytes(12);
    var plain = new TextEncoder().encode(JSON.stringify(message));
    return global.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv,
        additionalData: envelopeAad(from, to, seq) },
      key, plain).then(function (cipher) {
        return JSON.stringify({
          v: 1, from: from, to: to, seq: seq,
          iv: bytesToB64url(iv),
          data: bytesToB64url(new Uint8Array(cipher))
        });
      });
  }
  function decryptEnvelope(key, text) {
    var env;
    try { env = JSON.parse(text); } catch (e) { return Promise.resolve(null); }
    if (!env || env.v !== 1 || typeof env.from !== 'string' ||
        typeof env.to !== 'string' || typeof env.seq !== 'number' ||
        typeof env.iv !== 'string' || typeof env.data !== 'string') {
      return Promise.resolve(null);
    }
    return global.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64urlToBytes(env.iv),
        additionalData: envelopeAad(env.from, env.to, env.seq) },
      key, b64urlToBytes(env.data)).then(function (plain) {
        var message = JSON.parse(new TextDecoder().decode(plain));
        return { from: env.from, to: env.to, seq: env.seq,
          message: message };
      }).catch(function () { return null; }); // chave errada/adulterado
  }

  /* Dedupe limitado (QoS 1 pode entregar duplicado) e guarda de
     sequência por remetente. */
  function makeDeduper(limit) {
    var seen = {}, order = [];
    return {
      isDuplicate: function (id) {
        if (seen[id]) return true;
        seen[id] = true; order.push(id);
        if (order.length > (limit || 500)) delete seen[order.shift()];
        return false;
      }
    };
  }
  /* v24: guarda de sequencia exata do Nanatoridori: envelope
     monotono por remetente; a ordem de envio e a fila sendQueue. */
  function makeSeqGuard() {
    var lastBySender = {};
    return {
      accept: function (sender, seq) {
        if (typeof seq !== 'number') return false;
        if (lastBySender[sender] != null && seq <= lastBySender[sender]) {
          return false;
        }
        lastBySender[sender] = seq;
        return true;
      }
    };
  }

  /* v19: decisão pura do watchdog de ressincronização. No iPhone,
     sair do app/web congela timers e pode matar o WebSocket MQTT
     sem evento de close: ao voltar, connected pode estar mentindo.
     Silêncio longo de mensagens = pedir snapshot; silêncio maior
     ou desconectado = reconectar de verdade. */
  function decidirRessincronizacao(agora, conectado, ultimaMsgAt,
      ultimaTentativaAt) {
    agora = Number(agora) || 0;
    var silencio = ultimaMsgAt ? agora - ultimaMsgAt : Infinity;
    var desdeTentativa = ultimaTentativaAt
      ? agora - ultimaTentativaAt : Infinity;
    if (!conectado) {
      return desdeTentativa >= 4000 ? 'reconectar' : 'esperar';
    }
    if (silencio >= 60000 && desdeTentativa >= 30000) return 'reconectar';
    if (silencio >= 20000 && desdeTentativa >= 5000) return 'snapshot';
    return 'ok';
  }

  /* v36: o jogo é em retrato também no iPad/tablet (prévia
     aprovada). O iPadOS pode se apresentar como Macintosh; com
     vários pontos de toque e tela grande, continua sendo iPad. */
  function tipoAparelhoTela(menorLadoTela, temToque, agente, pontosToque) {
    var menor = Number(menorLadoTela) || 0;
    var ua = String(agente || '');
    if (/iPhone|iPod/i.test(ua)) return 'celular';
    if (/iPad/i.test(ua)) return 'ipad';
    if (/Macintosh/i.test(ua) && Number(pontosToque) > 1 && menor >= 600)
      return 'ipad';
    if (/Tablet/i.test(ua) ||
        (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (menor >= 600) return temToque ? 'tablet' : '';
    return temToque && menor > 0 ? 'celular' : '';
  }
  function aparelhoCelular(menorLadoTela, temToque, agente) {
    return tipoAparelhoTela(menorLadoTela, temToque, agente) === 'celular';
  }
  /* v9: deitado pela orientação REAL do aparelho, não pela
     proporção da área visível, igual ao Pipoca v75. No Android,
     abrir o teclado encolhe a altura visível para menos que a
     largura e a conta largura>altura fingia paisagem, mostrando
     "Vire o celular de volta" ao digitar nome/código.
     screen.orientation.type não muda com o teclado: manda nele
     quando existe; sem ele, campo focado (teclado aberto) nunca
     conta como deitado. */
  function deveVirarAparelho(tipo, largura, altura, tipoOrientacao,
      digitando) {
    if (!tipo) return false;
    var orientacao = String(tipoOrientacao || '');
    if (orientacao.indexOf('landscape') === 0) return true;
    if (orientacao.indexOf('portrait') === 0) return false;
    if (digitando) return false;
    return Number(largura) > Number(altura);
  }
  /* Largura útil da coluna. No tablet ela ocupa a tela inteira
     (sem as faixas laterais da coluna antiga de 680px); o respiro
     lateral cresce com a mesma escala do restante da mesa. */
  /* v104: deslocamento da tela inicial pra o campo do codigo
     ficar acima do teclado. A tela e fixa e sem rolagem
     (body fixed + overflow hidden + touch-action none), entao
     nao existe rolagem pro navegador empurrar o campo: as
     vezes o Safari desloca a area visivel sozinho e o campo
     aparece, as vezes nao desloca e o teclado cobre as 3
     letras — dai a intermitencia. A conta usa a base REAL da
     area visivel (visualViewport) e a posicao do campo sem o
     deslocamento atual: se o navegador ja deslocou, nao
     desloca de novo; se nao deslocou, sobe so o necessario
     pra base do campo ficar 14px acima do teclado, sem tirar
     o topo do campo da tela. */
  function deslocamentoTecladoCodigo(campoTopo,campoBase,
      baseVisivel,deslocAtual){
    var topo=Number(campoTopo),base=Number(campoBase);
    var visivel=Number(baseVisivel);
    var atual=Math.min(0,Number(deslocAtual)||0);
    if(!isFinite(topo)||!isFinite(base)||!isFinite(visivel)||
        visivel<=0)return 0;
    var topoSem=topo-atual,baseSem=base-atual;
    var desejado=Math.min(0,visivel-14-baseSem);
    var minimo=12-topoSem;
    if(minimo>=0)return 0;
    return Math.round(Math.max(minimo,desejado));
  }
  function larguraConteudoTela(largura, altura, tablet) {
    largura = Number(largura) || 393;
    altura = Number(altura) || 852;
    if (largura < 700) return Math.min(largura, 520) - 28;
    if (!tablet) return Math.min(largura, 680) - 28;
    return largura - 28 * escalaTela(largura - 28, altura);
  }

  /* Geometria dos leques (v17-v19): uma escala só, proporcional
     à tela — iPhone é a base (365x852 de conteúdo = escala 1);
     iPad/tablet crescem na mesma proporção em mão, bando,
     superado, pilhas, pinguins e rótulos, limitados pela altura
     pra caber deitado. Funções puras pra testar qualquer aparelho. */
  function escalaTela(largura,altura){
    largura=largura||365;altura=altura||852;
    return Math.max(.82,Math.min(largura/365,altura/620,1.8));}
  function cloneJson(o) { return JSON.parse(JSON.stringify(o)); }
  function planJoin(state, myId, name) {
    var clean = String(name || '').trim().slice(0, 30);
    var mine = findPlayer(state, myId);
    if (mine) return { kind: 'resume', playerId: mine.id };
    var sameName = state.players.filter(function (p) {
      return p.name.toLowerCase() === clean.toLowerCase();
    })[0];
    if (sameName) return { kind: 'claim', playerId: sameName.id };
    if (state.phase !== 'lobby') {
      return { kind: 'error',
        message: 'A partida já começou e não há um jogador chamado ' +
          clean + ' nela. Confira o nome ou espere a próxima.' };
    }
    if (state.players.length >= MAX_JOGADORES) {
      return { kind: 'error',
        message: 'A sala já tem ' + MAX_JOGADORES + ' jogadores.' };
    }
    return { kind: 'add', playerId: myId };
  }
  /* Entrada explícita (código ou QR Code) manda no destino: mesmo
     havendo partida salva de outra sala, entra na sala do convite. A
     salva só é retomada pelo botão "Continuar partida salva". */
  function entryDestination(saved, invite) {
    if (!saved || !saved.secret || !invite || !invite.secret) {
      return 'sem-salva';
    }
    return saved.secret === bytesToB64url(invite.secret)
      ? 'mesma-sala' : 'outra-sala';
  }
  /* O convite encontrado pelo código tem que ser mesmo daquele código. */
  function inviteMatchesCode(code, found) {
    var normalized = normalizeRoomCode(code);
    if (!normalized || !found || typeof found !== 'object') {
      return Promise.resolve(false);
    }
    return Promise.resolve(normalizeRoomCode(found.code) === normalized &&
      !found.revogado && !!found.invite);
  }

  /* v25: handshake de versao. Quem esta atras recarrega pra
     versao atual, mesmo no meio da partida divergida. */
  function decidirAtualizacao(minha, publicada, jaRecarregou) {
    if (!(Number(publicada) > Number(minha))) return 'nada';
    return jaRecarregou ? 'aguardar' : 'recarregar';
  }
  function handshakeVersao(minha, dele) {
    if (typeof dele !== 'number') return 'nada';
    if (dele > minha) return 'recarregar';
    if (dele < minha) return 'avisar';
    return 'nada';
  }
  function partidaSalvaValida(saved, versaoAtual) {
    return !!(saved && saved.versao === versaoAtual && saved.secret &&
      saved.state && saved.myId && saved.state.players &&
      saved.state.players.length);
  }
  /* v27: modelo autoritativo simples. O modelo anterior (v14-v26,
     herdado do Nanatoridori) deixava CADA aparelho aplicar a propria
     acao localmente e depois reconciliar seq/empate/hash entre
     estados divergentes. No Odin isso nunca convergiu de forma
     confiavel: qualquer acao perdida, atrasada ou concorrente
     (abertura x reorder, passar x presenca) punha os dois aparelhos
     em estados diferentes com o mesmo seq, cada um achando que a
     vez era do outro, e cada remendo (cura por hash, guarda de
     envelope, reorder local) so mudava onde a divergencia nascia.
     Agora ha UMA fonte da verdade: o anfitriao (quem criou a sala;
     hostId gravado no estado, menor id como reserva deterministica
     em estado antigo sem hostId). Nao-anfitriao nunca aplica a
     propria jogada: manda intencao, o anfitriao valida pelas
     regras, aplica, anda o seq e transmite o estado completo.
     Nao-anfitriao so adota estado do anfitriao. Reorder continua
     local (v26). */
  function hostIdDe(state) {
    if (!state || !state.players || !state.players.length) return null;
    if (state.hostId && findPlayer(state, state.hostId))
      return state.hostId;
    return state.players.map(function (p) { return String(p.id); })
      .sort()[0];
  }
  function makePeer(opts) {
    var peer = {
      peerId: opts.peerId,
      myId: opts.myId || opts.peerId,
      name: opts.name || 'Jogador',
      state: null,
      presence: {}, // playerId -> {name, peer, last, offline}
      joined: false
    };
    var send = opts.send || function () {};
    var testeLocal = !!opts.testeLocal; /* sala teste: um aparelho, dois jogadores manuais */
    var onChange = opts.onChange || function () {};
    var onPresence = opts.onPresence || function () {};
    var onIncompatible = opts.onIncompatible || function () {};
    var onVersaoNova = opts.onVersaoNova || function () {};
    var onIntentRejected = opts.onIntentRejected || function () {};
    var getRoomCode = opts.getRoomCode || function () { return null; };
    var onRoomCode = opts.onRoomCode || function () {};
    var now = opts.now || function () { return Date.now(); };
    var ordemLocal = null; // uids da minha mao, so neste aparelho (v26)
    var pendentes = []; // intencoes minhas aguardando o anfitriao
    var proximaIntencao = 1; // numero da minha proxima intencao
    var sessaoIntencao = Math.random().toString(36).slice(2, 8);
    var intencoesVistas = {}; // anfitriao: intentId -> true (dedupe)
    var lastSyncRequestAt = -Infinity;
    var hostSeqConhecido = -1; // maior seq que o anfitriao anunciou
    function aplicarOrdemLocal(state) {
      var eu = state && findPlayer(state, peer.myId);
      if (!eu) return;
      if (ordemLocal) {
        var porUid = {};
        eu.hand.forEach(function (c) { porUid[c.uid] = c; });
        var nova = [];
        ordemLocal.forEach(function (u) {
          if (porUid[u]) { nova.push(porUid[u]); delete porUid[u]; }
        });
        eu.hand.forEach(function (c) { if (porUid[c.uid]) nova.push(c); });
        eu.hand = nova;
      }
      ordemLocal = eu.hand.map(function (c) { return c.uid; });
    }
    peer.reorderLocal = function (uids) {
      if (!peer.state) return err('Ainda sincronizando com a sala…');
      var eu = findPlayer(peer.state, peer.myId);
      if (!eu || !Array.isArray(uids) || uids.length !== eu.hand.length)
        return err('Ordem inválida.');
      var vistos = {}, ok = true;
      eu.hand.forEach(function (c) { vistos[c.uid] = 1; });
      uids.forEach(function (u) { if (!vistos[u]) ok = false; delete vistos[u]; });
      if (!ok || Object.keys(vistos).length) return err('Ordem inválida.');
      ordemLocal = uids.slice();
      aplicarOrdemLocal(peer.state);
      onChange(peer.state, { kind: 'reorder-local' });
      return OK;
    };
    var SYNC_RETRY_MS = 4000;
    function emit(to, msg) {
      msg.proto = PROTO;
      msg.versao = VERSAO_ATUAL;
      send(to, msg);
    }
    peer.emit = emit;
    peer.seq = function () { return peer.state ? peer.state.seq : -1; };
    peer.hostId = function () { return hostIdDe(peer.state); };
    peer.souAnfitriao = function () {
      return !!peer.state && hostIdDe(peer.state) === peer.myId;
    };

    peer.setGenesis = function (state) {
      peer.state = sanitizeState(state);
      if (!peer.state.hostId) peer.state.hostId = peer.myId;
      aplicarOrdemLocal(peer.state);
      peer.joined = true;
      pendentes = [];
      hostSeqConhecido = peer.state.seq;
      onChange(peer.state, { kind: 'genesis' });
    };
    peer.adoptSnapshot = function (state, last) {
      peer.state = sanitizeState(state);
      /* estado do anfitriao ja passou da base da intencao: ela foi
         aplicada, recusada ou superada; nao trava a proxima jogada */
      pendentes = pendentes.filter(function (p) {
        return !(typeof p.baseSeq === 'number' &&
          peer.state.seq > p.baseSeq);
      });
      aplicarOrdemLocal(peer.state);
      hostSeqConhecido = Math.max(hostSeqConhecido, peer.state.seq);
      onChange(peer.state, { kind: 'snapshot', last: last || null });
    };
    function codigoAtual() {
      var c = getRoomCode();
      return c && c.code ? { roomCode: c.code, roomCodeTs: c.ts || 0 } : {};
    }
    /* So nao-anfitriao (ou quem esta entrando) pede estado, e so o
       anfitriao responde. Repete com throttle ate alcancar. */
    peer.requestSync = function (force) {
      if (peer.state && peer.souAnfitriao()) return false;
      var t = now();
      if (!force && t - lastSyncRequestAt < SYNC_RETRY_MS) return false;
      lastSyncRequestAt = t;
      emit('todos', Object.assign({ type: 'sync-request',
        playerId: peer.myId, name: peer.name, haveSeq: peer.seq() },
        codigoAtual()));
      return true;
    };
    /* Heartbeat da interface: reenvia intencao nao confirmada (a
       original pode ter se perdido) e pede estado se o anfitriao
       anunciou seq maior que o meu. Anfitriao nao faz nada aqui:
       presenca dele e que cura quem ficou atras. */
    /* v73: intencao sem confirmacao nao pode travar a partida.
       Expirada (20s sem ack) sai da fila aqui e tambem na hora de
       jogar de novo; viva, e reenviada. Antes, uma intencao perdida
       abria buraco no intentSeq e o anfitriao guardava as seguintes
       no buffer esperando a que faltava: trava permanente. */
    function limparPendentesExpiradas() {
      pendentes = pendentes.filter(function (p) {
        return now() - (p.desde || 0) < 20000;
      });
    }
    peer.checkSync = function () {
      if (peer.souAnfitriao()) return false;
      var fez = false;
      limparPendentesExpiradas();
      pendentes.forEach(function (p) {
        emit('todos', p.msg); fez = true;
      });
      if (hostSeqConhecido > peer.seq()) fez = peer.requestSync() || fez;
      return fez;
    };
    peer.announcePresence = function (to) {
      emit(to || 'todos', Object.assign({ type: 'presenca',
        playerId: peer.myId, name: peer.name, seq: peer.seq(),
        hostId: peer.hostId(), hash: hashEstado(peer.state) },
        codigoAtual()));
    };
    peer.announceRoomCode = function (code, ts) {
      emit('todos', { type: 'codigo-novo', playerId: peer.myId,
        name: peer.name, roomCode: code, roomCodeTs: ts || Date.now() });
    };
    peer.askPresence = function () {
      emit('todos', { type: 'quem-esta-ai', playerId: peer.myId,
        name: peer.name });
    };
    peer.announceLeave = function () {
      emit('todos', { type: 'sair', playerId: peer.myId, name: peer.name });
    };

    function enviarSnapshot(to, last, ackIntentId) {
      emit(to, Object.assign({ type: 'snapshot',
        playerId: peer.myId, name: peer.name, seq: peer.state.seq,
        hostId: peer.hostId(), hash: hashEstado(peer.state),
        last: last || null, ackIntentId: ackIntentId || null,
        state: sanitizeState(peer.state) }, codigoAtual()));
    }
    /* Anfitriao aplica (validando numa copia), anda o seq e
       transmite o estado completo. E o unico caminho que muda o
       estado compartilhado. */
    function aplicarComoAnfitriao(actor, action, intentId) {
      var trial = cloneJson(peer.state);
      var result = applyAction(trial, actor, action);
      if (!result.ok) return result;
      trial.seq = peer.state.seq + 1;
      if (!findPlayer(trial, trial.hostId) && trial.players.length)
        trial.hostId = trial.players[0].id; // anfitriao saiu no lobby
      if (actor === peer.myId && action.type === 'pickup') {
        var euTrial = findPlayer(trial, peer.myId);
        if (euTrial)
          ordemLocal = euTrial.hand.map(function (c) { return c.uid; });
      }
      peer.state = trial;
      aplicarOrdemLocal(peer.state);
      hostSeqConhecido = peer.state.seq;
      var last = { seq: peer.state.seq, actor: actor,
        action: cloneJson(action), intentId: intentId || null };
      onChange(peer.state, { kind: 'action', actor: actor,
        action: action, last: last });
      enviarSnapshot('todos', last, intentId || null);
      return result;
    }
    peer.doAction = function (action) {
      if (action && action.type === 'reorder')
        return peer.reorderLocal(action.uids);
      if (!peer.state) return err('Ainda sincronizando com a sala…');
      if (action && action.type === 'play' && !action.uids &&
          Array.isArray(action.indices)) {
        var eu = findPlayer(peer.state, peer.myId);
        if (eu) action = Object.assign({}, action, { uids:
          action.indices.map(function (i) {
            return eu.hand[i] && eu.hand[i].uid; }) });
      }
      /* valida numa copia so pra dar o erro na hora (vez errada,
         carta invalida); nao-anfitriao NAO aplica de verdade */
      var trial = cloneJson(peer.state);
      var result = applyAction(trial, peer.myId, action);
      if (!result.ok) return result;
      if (peer.souAnfitriao() || testeLocal)
        return aplicarComoAnfitriao(peer.myId, action, null);
      limparPendentesExpiradas();
      if (pendentes.length && (action.type === 'play' ||
          action.type === 'pass' || action.type === 'pickup')) {
        pendentes.forEach(function (p) { emit('todos', p.msg); });
        peer.requestSync(true);
        return err('Aguardando a confirmação da jogada anterior…');
      }
      if (action.type === 'pickup') {
        /* posicao arrastada e na minha ordem local: guarda a ordem
           desejada pra reaplicar quando o estado do anfitriao vier */
        var minha = findPlayer(peer.state, peer.myId);
        if (minha) {
          var uids = minha.hand.map(function (c) { return c.uid; });
          var pos = typeof action.indice === 'number'
            ? Math.max(0, Math.min(uids.length, action.indice))
            : uids.length;
          uids.splice(pos, 0, action.uid);
          ordemLocal = uids;
        }
      }
      var intentSeq = proximaIntencao++;
      var msg = { type: 'intencao',
        intentId: peer.myId + '/' + sessaoIntencao + '/' + intentSeq,
        intentSeq: intentSeq, actor: peer.myId,
        playerId: peer.myId, name: peer.name,
        baseSeq: peer.state.seq, action: cloneJson(action) };
      pendentes.push({ intentId: msg.intentId, msg: msg, baseSeq: msg.baseSeq, desde: now() });
      emit('todos', msg);
      return OK;
    };

    /* v73: anfitriao processa cada intencao ao chegar, validando
       contra o estado atual; duplicada (mesmo intentId) so recebe o
       estado de novo (ack), invalida e recusada com o estado atual
       junto pra curar quem mandou. Sem fila por intentSeq: buraco
       de intencao perdida/expirada ou sessao nova do remetente
       (intentSeq recomecando) nao pode guardar nem descartar a
       jogada seguinte. Quem manda ja bloqueia play/pass/pickup ate
       a confirmacao, entao nao ha ordem a preservar aqui. */
    function processarIntencao(msg, from) {
      var actor = msg.actor;
      if (intencoesVistas[msg.intentId]) {
        enviarSnapshot(from, null, msg.intentId);
        return;
      }
      intencoesVistas[msg.intentId] = true;
      var result = aplicarComoAnfitriao(actor, msg.action, msg.intentId);
      if (!result.ok) {
        emit(from, { type: 'intencao-recusada',
          playerId: peer.myId, name: peer.name,
          intentId: msg.intentId, error: result.error });
        enviarSnapshot(from, null, msg.intentId);
      }
    }
    function handleIntencao(msg, from) {
      if (!peer.souAnfitriao() || !msg.action || !msg.intentId) return;
      if (msg.actor !== msg.playerId) return;
      processarIntencao(msg, from);
    }
    function confirmarIntencao(intentId) {
      if (!intentId) return;
      pendentes = pendentes.filter(function (p) {
        return p.intentId !== intentId;
      });
    }
    peer.receive = function (from, msg) {
      if (!msg || msg.proto !== PROTO) { onIncompatible(from, msg); return; }
      if (handshakeVersao(VERSAO_ATUAL, msg.versao) === 'recarregar') {
        onVersaoNova(msg.versao); return;
      }
      var presenceWasKnown = !!(msg.playerId &&
        peer.presence[msg.playerId] && !peer.presence[msg.playerId].offline);
      if (msg.playerId) {
        var before = peer.presence[msg.playerId];
        peer.presence[msg.playerId] = {
          name: msg.name || (before && before.name) || '?',
          peer: from, last: now(), offline: msg.type === 'sair',
          versao: msg.versao
        };
        if (msg.type === 'presenca' || msg.type === 'sair') {
          onPresence(peer.presence);
        }
      }
      if (msg.roomCode) onRoomCode(msg.roomCode, msg.roomCodeTs || 0, from);
      switch (msg.type) {
        case 'codigo-novo':
          break; // tratado acima, pelo onRoomCode
        case 'intencao':
          handleIntencao(msg, from);
          break;
        case 'intencao-recusada':
          confirmarIntencao(msg.intentId);
          onIntentRejected(msg.error);
          break;
        case 'sync-request':
          if (peer.state && peer.joined && peer.souAnfitriao() &&
              from !== peer.peerId) {
            enviarSnapshot(from, null, null);
          }
          break;
        case 'snapshot': {
          if (!msg.state) break;
          var hostDoEstado = hostIdDe(msg.state);
          /* so estado vindo do anfitriao vale; snapshot de outro
             aparelho e ignorado, nao compete */
          if (msg.playerId !== hostDoEstado) break;
          if (peer.souAnfitriao()) break;
          confirmarIntencao(msg.ackIntentId);
          if (msg.last) confirmarIntencao(msg.last.intentId);
          if (!peer.state || !peer.joined ||
              msg.seq > peer.state.seq ||
              (msg.seq === peer.state.seq &&
               hashEstado(msg.state) !== hashEstado(peer.state))) {
            peer.adoptSnapshot(msg.state, msg.last);
          }
          break;
        }
        case 'quem-esta-ai':
          if (peer.state && peer.joined) peer.announcePresence(from);
          break;
        case 'presenca':
          if (msg.playerId !== peer.myId && peer.state && peer.joined) {
            if (peer.souAnfitriao()) {
              /* quem esta atras ou divergido recebe o estado certo */
              if (typeof msg.seq === 'number' &&
                  (msg.seq < peer.seq() ||
                   (msg.seq === peer.seq() && msg.hash &&
                    msg.hash !== hashEstado(peer.state)))) {
                enviarSnapshot(from, null, null);
              }
            } else if (msg.playerId === peer.hostId() &&
                typeof msg.seq === 'number') {
              if (msg.seq > hostSeqConhecido)
                hostSeqConhecido = msg.seq;
              if (msg.seq > peer.seq() ||
                  (msg.seq === peer.seq() && msg.hash &&
                   msg.hash !== hashEstado(peer.state))) {
                peer.requestSync(true);
              }
            }
            if (!presenceWasKnown) peer.announcePresence(from);
          }
          break;
        case 'sair':
          break;
        default:
          break;
      }
    };
    return peer;
  }

var api={createGame:createGame,applyAction:applyAction,viewFor:viewFor,
 canStart:canStart,findPlayer:findPlayer,currentPlayer:currentPlayer,
 valorConjunto:valorConjunto,ordenadasDesc:ordenadasDesc,mesmoGrupo:mesmoGrupo,jogadaValida:jogadaValida,ehBater:ehBater,
 indiceCartaPorX:indiceCartaPorX,decidirModoArrasto:decidirModoArrasto,naMesaArrasto:naMesaArrasto,posEncaixe:posEncaixe,indiceAlvoPorX:indiceAlvoPorX,
 CORES_CARTAS:CORES_CARTAS,LIMITES:LIMITES,AVATARES_IDS:AVATARES_IDS,
 avatarValido:avatarValido,
 PLAYER_COLORS:PLAYER_COLORS,DEFAULT_PLAYER_COLORS:DEFAULT_PLAYER_COLORS,
 playerColorInfo:playerColorInfo,pickPlayerColor:pickPlayerColor,
 corMigrada:corMigrada,assignedPlayerColors:assignedPlayerColors,
 ensurePlayerColors:ensurePlayerColors,
 BROKERS:BROKERS,bytesToB64url:bytesToB64url,b64urlToBytes:b64urlToBytes,
 encodeInvite:encodeInvite,decodeInvite:decodeInvite,inviteUrl:inviteUrl,
 deriveTopics:deriveTopics,importRoomKey:importRoomKey,
 ROOM_CODE_CHARS:ROOM_CODE_CHARS,normalizeRoomCode:normalizeRoomCode,
 randomRoomCode:randomRoomCode,roomCodeTopic:roomCodeTopic,
 encryptInviteForCode:encryptInviteForCode,decryptInviteWithCode:decryptInviteWithCode,
 encryptEnvelope:encryptEnvelope,decryptEnvelope:decryptEnvelope,
 makeDeduper:makeDeduper,makeSeqGuard:makeSeqGuard,
 decidirRessincronizacao:decidirRessincronizacao,
 decidirAtualizacao:decidirAtualizacao,handshakeVersao:handshakeVersao,
 partidaSalvaValida:partidaSalvaValida,
 VERSAO_ATUAL:VERSAO_ATUAL,PROTO:PROTO,aparelhoCelular:aparelhoCelular,
 tipoAparelhoTela:tipoAparelhoTela,deveVirarAparelho:deveVirarAparelho,
 larguraConteudoTela:larguraConteudoTela,escalaTela:escalaTela,
 deslocamentoTecladoCodigo:deslocamentoTecladoCodigo,
 makePeer:makePeer,hostIdDe:hostIdDe,CODIGO_TESTE:CODIGO_TESTE,
 JOGADOR_TESTE_ID:JOGADOR_TESTE_ID,ehCodigoTeste:ehCodigoTeste,
planJoin:planJoin,entryDestination:entryDestination,
 inviteMatchesCode:inviteMatchesCode,chooseCodeCandidates:chooseCodeCandidates,
 sanitizeState:sanitizeState,hashEstado:hashEstado,normalizarTurno:normalizarTurno,rand:rand,shuffle:shuffle,
 sortearCartasFlutuantes:sortearCartasFlutuantes,
 vizinhosFlutuantes:vizinhosFlutuantes,
 sortearEmpurraoHome:sortearEmpurraoHome,
 sortearRevancheHome:sortearRevancheHome};
global.ODIN=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document==='undefined')return;
/* ---------------- Interface ---------------- */
var $app=document.getElementById('app'),$modal=document.getElementById('modal'),
 $toast=document.getElementById('toast');
/* v96: nomes dos personagens (Nobre, Sabio, Espiao, Capitao,
   Curandeira, Vidente, Guerreiro, Bardo, Guarda) no lugar da
   cor no rotulo e no resumo; ids/cores intactos.
   v87: avatares da tela inicial (previa aprovada): cada um com
   sua cor; escolher o avatar escolhe a cor de entrada junto */
/* v111: ordem Guerreiro, Vidente, Espiao, Nobre, Sabio,
   Capitao, Curandeira, Bardo, Guarda. Cores da v109 mantidas:
   Sabio marrom escuro, Guerreiro azul, Curandeira rosa e
   Nobre laranja; artes do anexo animadas e Bardo sem distorcao.
   A mesma lista vale inicial, contagem, convite, menu, placar/fim. */
var AVATARES_INICIO=[
 {id:'barba',nome:'Guerreiro',cor:'azul',corNome:'Azul',hex:'#1565c0',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-shake" style="left:24%;top:22%;width:52%;height:34%;transform-origin:50% 0%;animation-duration:1.7s;animation-delay:0s"><i style="width:192.3%;height:294.1%;left:-46.2%;top:-64.7%"></i></span><span class="ini-patch ini-anim-flex" style="left:4%;top:36%;width:28%;height:56%;transform-origin:80% 10%;animation-duration:2.1s;animation-delay:0.2s"><i style="width:357.1%;height:178.6%;left:-14.3%;top:-64.3%"></i></span><span class="ini-patch ini-anim-flex" style="left:68%;top:36%;width:28%;height:56%;transform-origin:20% 10%;animation-duration:2.1s;animation-delay:0.45s"><i style="width:357.1%;height:178.6%;left:-242.9%;top:-64.3%"></i></span><span class="ini-breath" style="left:50%;top:58%"></span><span class="ini-check">✓</span></span>'},
 {id:'cajado',nome:'Vidente',cor:'rosa',corNome:'Rosa',hex:'#ec2f8f',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-sway" style="left:38%;top:34%;width:26%;height:58%;transform-origin:50% 0%;animation-duration:2.2s;animation-delay:0s"><i style="width:384.6%;height:172.4%;left:-146.2%;top:-58.6%"></i></span><span class="ini-patch ini-anim-tilt" style="left:70%;top:6%;width:28%;height:82%;transform-origin:50% 95%;animation-duration:2.9s;animation-delay:0.3s"><i style="width:357.1%;height:122.0%;left:-250.0%;top:-7.3%"></i></span><span class="ini-patch ini-anim-nod" style="left:38%;top:14%;width:42%;height:34%;transform-origin:50% 90%;animation-duration:3.1s;animation-delay:0.7s"><i style="width:238.1%;height:294.1%;left:-90.5%;top:-41.2%"></i></span><span class="ini-check">✓</span></span>'},
 {id:'arvore',nome:'Espião',cor:'verde',corNome:'Verde',hex:'#0b7a43',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-wave" style="left:8%;top:48%;width:38%;height:24%;transform-origin:90% 30%;animation-duration:2.0s;animation-delay:0s"><i style="width:263.2%;height:416.7%;left:-21.1%;top:-200.0%"></i></span><span class="ini-patch ini-anim-nod" style="left:48%;top:28%;width:34%;height:34%;transform-origin:50% 80%;animation-duration:2.6s;animation-delay:0.4s"><i style="width:294.1%;height:294.1%;left:-141.2%;top:-82.4%"></i></span><span class="ini-leaf" style="left:12%;animation-delay:0.0s"></span><span class="ini-leaf" style="left:28%;animation-delay:0.7s"></span><span class="ini-leaf" style="left:44%;animation-delay:1.4s"></span><span class="ini-leaf" style="left:60%;animation-delay:2.0999999999999996s"></span><span class="ini-check">✓</span></span>'},
 {id:'guerreira',nome:'Nobre',cor:'laranja',corNome:'Laranja',hex:'#ef6c00',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-nod" style="left:2%;top:18%;width:28%;height:38%;transform-origin:70% 20%;animation-duration:1.8s;animation-delay:0s"><i style="width:357.1%;height:263.2%;left:-7.1%;top:-47.4%"></i></span><span class="ini-patch ini-anim-sway" style="left:30%;top:20%;width:18%;height:48%;transform-origin:50% 0%;animation-duration:2.2s;animation-delay:0.3s"><i style="width:555.6%;height:208.3%;left:-166.7%;top:-41.7%"></i></span><span class="ini-glow" style="left:42%;top:43%"></span><span class="ini-check">✓</span></span>'},
 {id:'mago',nome:'Sábio',cor:'marrom',corNome:'Marrom',hex:'#5a2d16',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-nod" style="left:60%;top:14%;width:34%;height:34%;transform-origin:30% 70%;animation-duration:1.6s;animation-delay:0s"><i style="width:294.1%;height:294.1%;left:-176.5%;top:-41.2%"></i></span><span class="ini-patch ini-anim-sway" style="left:30%;top:36%;width:44%;height:34%;transform-origin:50% 0%;animation-duration:2.4s;animation-delay:0.2s"><i style="width:227.3%;height:294.1%;left:-68.2%;top:-105.9%"></i></span><span class="ini-patch ini-anim-tilt" style="left:14%;top:14%;width:18%;height:72%;transform-origin:50% 90%;animation-duration:2.8s;animation-delay:0.5s"><i style="width:555.6%;height:138.9%;left:-77.8%;top:-19.4%"></i></span><span class="ini-check">✓</span></span>'},
 {id:'viking-bau',nome:'Capitão',cor:'vermelho',corNome:'Vermelho',hex:'#e5392e',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-bob" style="left:58%;top:16%;width:36%;height:36%;transform-origin:50% 90%;animation-duration:1.9s;animation-delay:0s"><i style="width:277.8%;height:277.8%;left:-161.1%;top:-44.4%"></i></span><span class="ini-patch ini-anim-sway" style="left:28%;top:32%;width:42%;height:44%;transform-origin:50% 0%;animation-duration:2.3s;animation-delay:0.2s"><i style="width:238.1%;height:227.3%;left:-66.7%;top:-72.7%"></i></span><span class="ini-patch ini-anim-tilt" style="left:22%;top:8%;width:42%;height:30%;transform-origin:50% 90%;animation-duration:2.7s;animation-delay:0.6s"><i style="width:238.1%;height:333.3%;left:-52.4%;top:-26.7%"></i></span><span class="ini-check">✓</span></span>'},
 {id:'capuz',nome:'Curandeira',cor:'rosa',corNome:'Rosa',hex:'#ec2f8f',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-stir" style="left:24%;top:42%;width:38%;height:30%;transform-origin:80% 20%;animation-duration:1.5s;animation-delay:0s"><i style="width:263.2%;height:333.3%;left:-63.2%;top:-140.0%"></i></span><span class="ini-patch ini-anim-nod" style="left:38%;top:8%;width:40%;height:38%;transform-origin:50% 90%;animation-duration:2.8s;animation-delay:0.4s"><i style="width:250.0%;height:263.2%;left:-95.0%;top:-21.1%"></i></span><span class="ini-steam" style="left:42%;top:48%;animation-delay:0.0s"></span><span class="ini-steam" style="left:48%;top:48%;animation-delay:0.55s"></span><span class="ini-steam" style="left:54%;top:48%;animation-delay:1.1s"></span><span class="ini-check">✓</span></span>'},
 {id:'bardo',nome:'Bardo',cor:'verde',corNome:'Verde',hex:'#0b7a43',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-wave-suave" style="left:15%;top:4%;width:29%;height:52%;transform-origin:78% 96%;animation-duration:2.2s;animation-delay:0s"><i style="width:344.8%;height:192.3%;left:-51.7%;top:-7.7%"></i></span><span class="ini-patch ini-anim-sway-suave" style="left:43%;top:54%;width:31%;height:43%;transform-origin:50% 8%;animation-duration:2.8s;animation-delay:0.3s"><i style="width:322.6%;height:232.6%;left:-138.7%;top:-125.6%"></i></span><span class="ini-note" style="left:58%;animation-delay:0.0s">♪</span><span class="ini-note" style="left:71%;animation-delay:0.65s">♫</span><span class="ini-note" style="left:84%;animation-delay:1.3s">♪</span><span class="ini-check">✓</span></span>'},
 {id:'escudo',nome:'Guarda',cor:'azul',corNome:'Azul',hex:'#1565c0',arte:'<span class="ini-disc"><i class="ini-base"></i><span class="ini-patch ini-anim-bob" style="left:48%;top:50%;width:50%;height:48%;transform-origin:20% 50%;animation-duration:2.2s;animation-delay:0s"><i style="width:200.0%;height:208.3%;left:-96.0%;top:-104.2%"></i></span><span class="ini-patch ini-anim-sway" style="left:56%;top:12%;width:34%;height:42%;transform-origin:50% 0%;animation-duration:2.5s;animation-delay:0.3s"><i style="width:294.1%;height:238.1%;left:-164.7%;top:-28.6%"></i></span><span class="ini-patch ini-anim-nod" style="left:46%;top:28%;width:30%;height:30%;transform-origin:50% 90%;animation-duration:3.0s;animation-delay:0.6s"><i style="width:333.3%;height:333.3%;left:-153.3%;top:-93.3%"></i></span><span class="ini-check">✓</span></span>'}];
function avatarInicio(id){for(var i=0;i<AVATARES_INICIO.length;i++)
 if(AVATARES_INICIO[i].id===id)return AVATARES_INICIO[i];return null;}
var ui={role:null,myId:null,view:null,state:null,peer:null,relay:null,
 relayStatus:null,pendingInvite:null,scanner:null,nomeDigitado:null,
 codigoDigitado:'',inicioAberto:null,corInicial:null,corInicialManual:false,avatarInicial:null,
 qrAberto:false,conviteAberto:false,selecionadas:[],buscaCodigo:null,
 codigoCandidatos:null,ultimoEventoSeq:-1,criandoSala:false,wakeLock:null,
 avisoVezPendenteChave:null,contornoVez:null,viewFimSegurada:null,
 vezAnunciadaChave:null,ultimaSeqVista:-1,cartasHome:null,
 empurraoHomeTimer:null,empurraoHomeFase:null,
 empurraoHomeOcupado:false,ultimoAtacanteHome:-1,modalFixo:false,
 proximaMaoTimer:null,proximaMaoChave:null,
 celebracaoFimTimer:null,celebracaoFimChave:null,
 celebracaoFimVisivelChave:null,placarFimTimer:null,
 placarFimLiberadoChave:null,placarFimAnimadoChave:null,
 popupFimAssinatura:null};
try{var cg=corMigrada(localStorage.getItem('odin-cor'));
 if(cg){ui.corInicial=cg;ui.corInicialManual=true;}}catch(e){}
try{var avSalvo=avatarInicio(localStorage.getItem('odin-avatar'));
 if(avSalvo){ui.avatarInicial=avSalvo.id;ui.corInicial=avSalvo.cor;
  ui.corInicialManual=true;}}catch(e){}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function nomeCorHtml(nome,cor,claro){return '<span style="color:'+playerColorInfo(cor,claro).texto+'">'+esc(nome)+'</span>';}
function nomeDeHtml(p,claro){return nomeCorHtml(p?p.name:'?',p&&p.color,claro);}
function jogadorDaView(v,id){return (v.players||[]).filter(function(p){return p.id===id;})[0]||null;}
var toastTimer=null;
function esconderToast(){clearTimeout(toastTimer);toastTimer=null;
 $toast.classList.remove('visivel');}
function mostrarToast(ms){var dur=ms||4200;
 $toast.classList.add('visivel');clearTimeout(toastTimer);
 toastTimer=setTimeout(esconderToast,dur);}
function toast(msg,ms){$toast.textContent=msg;mostrarToast(ms);}
function toastHtml(html,ms){$toast.innerHTML=html;mostrarToast(ms);}
/* v66: mensagem de erro/vez do jogo em caixinha organica Norse:
   entra da esquerda, para 2s no centro e sai pra direita;
   os outros avisos continuam no toast de baixo */
var avisoJogoTimer=null;
function avisoJogo(msg){
 var el=document.getElementById('aviso-jogo');
 if(!el){toast(msg);return;}
 el.textContent=msg;
 el.classList.remove('mostra');void el.offsetWidth;
 el.classList.add('mostra');
 clearTimeout(avisoJogoTimer);
 avisoJogoTimer=setTimeout(function(){
  el.classList.remove('mostra');},2950);}
/* v85: mao segurando a carta que o oponente pegou, entrando
   de fora da tela na regiao vazia abaixo da contagem, fora
   do centro da mesa; fica 2,5s e sai (previa aprovada).
   v86: texto "X pegou:" um pouco maior e braco um pouco
   mais curto e menor (conjunto mais pra esquerda, manga
   mais fina), carta do mesmo tamanho.
   v94: a manga do braco e da cor que a pessoa que pegou a
   carta escolheu no inicio (cor do jogador no estado) */
var maoPegouTimer=null;
function avisoMaoPegou(msg,card,corJogador){
 var infoManga=playerColorInfo(corJogador);
 var manga=infoManga.hex,mangaEscura=escurecer(manga,.45),
  mangaPunho=escurecer(manga,.25);
 var antiga=document.getElementById('mao-pegou');
 if(antiga)antiga.remove();
 clearTimeout(maoPegouTimer);
 var el=document.createElement('div');el.id='mao-pegou';
 el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<div class="pegou-texto">'+esc(msg)+'</div>'+
  '<div class="conjunto">'+
  '<svg viewBox="0 0 205 180" aria-hidden="true">'+
   '<path class="manga-pegou" d="M-10 124 L60 110 L68 136 L-10 152 Z" fill="'+manga+'" stroke="'+mangaEscura+'" stroke-width="3"/>'+
   '<path class="manga-punho-pegou" d="M40 113 L68 136 L56 141 L29 117 Z" fill="'+mangaPunho+'"/>'+
   '<path d="M56 106 Q84 99 92 117 Q97 139 77 146 Q58 150 52 132 Q48 113 56 106 Z" fill="#e8b08a" stroke="#7a4a2b" stroke-width="3"/>'+
  '</svg>'+
  '<img class="carta-pegou" alt="" src="'+esc(cartaSrc(card)||'')+'">'+
  '<svg viewBox="0 0 205 180" aria-hidden="true">'+
   '<g fill="#e8b08a" stroke="#7a4a2b" stroke-width="3" stroke-linecap="round">'+
   '<path d="M70 98 Q85 94 87 105 Q88 114 78 116 Q68 117 67 108 Q66 100 70 98 Z"/>'+
   '<path d="M68 115 Q84 111 86 122 Q87 131 77 133 Q67 134 66 125 Q65 117 68 115 Z"/>'+
   '<path d="M70 132 Q84 129 85 139 Q86 148 77 149 Q68 150 67 141 Q66 134 70 132 Z"/>'+
   '<path d="M108 128 Q127 122 131 133 Q134 145 120 149 Q106 152 102 141 Q99 131 108 128 Z"/>'+
   '</g>'+
   '<path d="M74 105 Q80 103 83 107 M72 122 Q78 120 82 124 M74 139 Q79 137 82 141" fill="none" stroke="#b97e55" stroke-width="2" stroke-linecap="round"/>'+
  '</svg></div>';
 document.body.appendChild(el);
 maoPegouTimer=setTimeout(function(){el.remove();},3950);}
function openModal(html,classe){
 /* janela de momento (Entrando/Procurando/Saindo) não fecha
    tocando fora: ela se resolve sozinha ou pelo botão dela */
 ui.modalFixo=!!classe&&classe.split(' ').indexOf('momento')>=0;
 $modal.innerHTML='<div class="modal-caixa '+(classe||'')+'">'+html+'</div>';
 $modal.classList.add('aberto');}
function closeModal(){stopScanner();ui.conviteAberto=false;ui.modalFixo=false;
 $modal.classList.remove('aberto');$modal.innerHTML='';}
function atualizarBolinhaStatus(){
 var el=document.getElementById('status-bolinha');if(!el)return;
 var st=ui.relayStatus;
 el.className='status-bolinha'+(!st||st==='conectado'?' oculta'
  :st==='falhou'?' ruim':' tentando');
 el.title=st==='falhou'?'Sem conexão com a sala'
  :st&&st!=='conectado'?'Conectando…':'';}
function setRelayStatus(st){ui.relayStatus=st;atualizarBolinhaStatus();}
function cartasImg(){return global.ODIN_CARTAS||{};}
function cartaSrc(card){var m=cartasImg();
 return card?m[card.color+'-'+card.value]:m.verso;}
function cartaHtml(card,opts){opts=opts||{};
 return '<span class="carta '+(opts.classe||'')+'"'+
  (opts.attrs?' '+opts.attrs:'')+
  (opts.estilo?' style="'+opts.estilo+'"':'')+'>'+
  '<img alt="'+(card?esc(card.value+' '+card.color):'verso')+
  '" draggable="false" src="'+cartaSrc(card)+'"></span>';}
/* ---- aviso da vez: borda piscando + som + vibração, como nos
   outros jogos; nas outras telas só a contagem de quem joga acende */
var audioCtxVez=null;
function destravarAudioVez(){
 try{
  if(!audioCtxVez){var AC=window.AudioContext||window.webkitAudioContext;
   if(AC)audioCtxVez=new AC();}
  if(audioCtxVez&&audioCtxVez.state==='suspended')audioCtxVez.resume();
 }catch(e){}}
function tocarSomDaVez(){
 destravarAudioVez();if(!audioCtxVez)return;
 try{var t=audioCtxVez.currentTime;
  [880,1318.5].forEach(function(f,i){
   var o=audioCtxVez.createOscillator(),g=audioCtxVez.createGain();
   o.type='sine';o.frequency.value=f;
   g.gain.setValueAtTime(0.0001,t+i*0.14);
   g.gain.exponentialRampToValueAtTime(0.16,t+i*0.14+0.02);
   g.gain.exponentialRampToValueAtTime(0.0001,t+i*0.14+0.32);
   o.connect(g);g.connect(audioCtxVez.destination);
   o.start(t+i*0.14);o.stop(t+i*0.14+0.36);});
 }catch(e){}}
function piscarBordaDaVez(){
 var el=document.getElementById('brilho-vez');if(!el)return;
 el.classList.remove('piscando');void el.offsetWidth;
 el.classList.add('piscando');}
function detectarVez(antes,depois){
 if(!depois||depois.phase!=='playing')return;
 var chave=depois.currentId+'@'+(ui.state?ui.state.seq:0);
 if(antes&&antes.currentId===depois.currentId&&
    !(depois.pending&&depois.pending.playerId===depois.youId))return;
 if(ui.vezAnunciadaChave===chave)return;
 ui.vezAnunciadaChave=chave;
 setTimeout(function(){
  if(!ui.view||ui.view.phase!=='playing')return;
  if(ui.view.currentId===ui.view.youId){
   piscarBordaDaVez();tocarSomDaVez();
   if(navigator.vibrate)navigator.vibrate(60);
  }else{
   var el=document.querySelector('[data-contagem="'+ui.view.currentId+'"]');
   if(el){el.classList.remove('acende');void el.offsetWidth;
    el.classList.add('acende');}}
 },60);}
function ehSalaTeste(){
 return !!(ui.relay&&ui.relay.teste);}
/* Sala teste (como no Pipoca): circulo no canto superior esquerdo,
   so nela, troca a tela entre Jogador 1 e Jogador 2 — mao, vez e
   selecao passam a ser do outro. Sem NPC: quem joga e a pessoa. */
function circuloTesteHtml(){
 if(!ehSalaTeste()||!ui.view)return '';
 var outro=ui.view.players.filter(function(p){return p.id!==ui.myId;})[0];
 if(!outro)return '';
 var eu=ui.view.players.filter(function(p){return p.id===ui.myId;})[0];
 var c1=eu?playerColorInfo(eu.color).hex:'#888';
 var c2=playerColorInfo(outro.color).hex;
 return '<button type="button" class="circulo-teste" '+
  'data-action="trocar-jogador-teste" aria-label="Trocar para '+
  esc(outro.name)+'" title="Trocar para '+esc(outro.name)+'" '+
  'style="background:linear-gradient(90deg,'+c1+' 50%,'+c2+' 50%)"></button>';}
function trocarJogadorTeste(){
 if(!ehSalaTeste()||!ui.peer||!ui.peer.state)return;
 var outro=ui.peer.state.players.filter(function(p){
  return p.id!==ui.myId;})[0];
 if(!outro)return;
 ui.myId=outro.id;ui.peer.myId=outro.id;ui.peer.name=outro.name;
 ui.selecionadas=[];refreshView();render();}
function presenceMap(){
 var map={};if(ui.myId)map[ui.myId]=true;
 if(ehSalaTeste()&&ui.peer&&ui.peer.state)ui.peer.state.players.forEach(function(p){map[p.id]=true;});
 if(ui.peer){var now=Date.now();
  Object.keys(ui.peer.presence).forEach(function(id){
   var p=ui.peer.presence[id];
   if(!p.offline&&now-p.last<15000)map[id]=true;});}
 return map;}
function refreshView(){
 if(ui.peer&&ui.peer.state&&ui.myId&&findPlayer(ui.peer.state,ui.myId)){
  var antes=ui.view;
  ui.state=ui.peer.state;
  ui.view=viewFor(ui.state,ui.myId,presenceMap());
  detectarVez(antes,ui.view);
  /* selecao por uid: reordenar nao troca as cartas levantadas */
  if(ui.view.you){var existe={};
   ui.view.you.hand.forEach(function(c){existe[c.uid]=true;});
   ui.selecionadas=ui.selecionadas.filter(function(u){return existe[u];});}
  if(ui.view.phase!=='playing')ui.selecionadas=[];}}
function persistGame(){
 /* sala teste nao grava por cima da partida salva de verdade */
 if(ehSalaTeste())return;
 if(!ui.peer||!ui.peer.state||!ui.peer.joined||!ui.relay)return;
 try{localStorage.setItem('odin-partida-v1',JSON.stringify({
  state:sanitizeState(ui.peer.state),myId:ui.myId,peerId:ui.relay.peerId,
  secret:bytesToB64url(ui.relay.secret),brokerIndex:ui.relay.brokerIndex,
  roomCode:ui.relay.roomCode||null,roomCodeTs:ui.relay.roomCodeTs||0,
  name:ui.peer.name,versao:VERSAO_ATUAL,ts:Date.now()}));}catch(e){}}
function savedGame(){try{var raw=localStorage.getItem('odin-partida-v1');
 if(!raw)return null;var s=JSON.parse(raw);
 if(!partidaSalvaValida(s,VERSAO_ATUAL)){apagarPartidaSalva();return null;}
 s.state=sanitizeState(s.state);return s;
 }catch(e){return null;}}
function apagarPartidaSalva(){try{localStorage.removeItem('odin-partida-v1');}catch(e){}}
/* v74: quem nao pegou fica sabendo qual carta foi escolhida
   na coleta (mais de uma carta): mensagem temporaria na tela,
   uma vez por jogada (seq+quem esta vendo), sem repetir em
   snapshot de sincronizacao repetido */
var ultimoAvisoPegouChave='';
function avisarCartaPegada(state){
 var ev=state&&state.lastEvent;
 if(!ev||ev.kind!=='pegou'||!ev.pegouCarta)return;
 if(ev.actorId===ui.myId)return;
 var chave=state.seq+'@'+ui.myId;
 if(chave===ultimoAvisoPegouChave)return;
 ultimoAvisoPegouChave=chave;
 var quem=findPlayer(state,ev.actorId);
 avisoMaoPegou((quem?quem.name:'Oponente')+' pegou:',
  ev.pegouCarta,quem?quem.color:null);}
function onPeerChange(state,cause){
 ui.state=state;
 if(ui.relay&&ui.relay.joining&&cause.kind==='snapshot')decidirEntrada();
 refreshView();
 var acaoCausa=cause.action||(cause.last&&cause.last.action);
 var atorCausa=cause.actor||(cause.last&&cause.last.actor);
 if(acaoCausa&&acaoCausa.type==='addPlayer'&&atorCausa!==ui.myId){
  var np=findPlayer(state,atorCausa);
  if(np)toastHtml(nomeCorHtml(np.name,np.color,true)+' entrou na sala!');}
 persistGame();if(ui.view)render();avisarCartaPegada(state);}
function doAction(action){
 if(!ui.peer||!ui.peer.state||!ui.peer.joined){
  toast('Ainda sincronizando com a sala…');return false;}
 var result=ui.peer.doAction(action);
 if(!result.ok){
  if(action.type==='play'||action.type==='pass'||
     action.type==='pickup')avisoJogo(result.error);
  else toast(result.error);
  return false;}
 refreshView();render();return true;}
/* ---- auto-atualização fora da partida, como nos outros jogos ---- */
var atualizacaoUltima=0,atualizacaoAvisada=0;
function emPartidaRolando(){return !!(ui.view&&
 (ui.view.phase==='playing'||ui.view.phase==='handEnd'));}
function verificarAtualizacao(forcar){
 if(ehSalaTeste())return;
 var agora=Date.now();
 if(!forcar&&agora-atualizacaoUltima<60000)return;
 atualizacaoUltima=agora;
 fetch('index.html?atualizacao='+agora,{cache:'no-store'})
  .then(function(r){return r.text();})
  .then(function(html){
   var m=html.match(/app\.js\?v=(\d+)/);if(!m)return;
   var publicada=Number(m[1]);
   if(!(publicada>VERSAO_ATUAL))return;
   var chave='odin-recarregou-'+publicada,ja=false;
   try{ja=!!sessionStorage.getItem(chave);
    sessionStorage.setItem(chave,'1');}catch(e){}
   if(decidirAtualizacao(VERSAO_ATUAL,publicada,ja)!=='recarregar')return;
   persistGame();location.reload();})
  .catch(function(){});}
  function myName() {
    var el = document.getElementById('nome');
    var name = el ? el.value
      : (ui.nomeDigitado != null ? ui.nomeDigitado
          : (localStorage.getItem('odin-nome') || ''));
    return String(name || '').trim().slice(0, 30);
  }
  function saveName() {
    var n = myName();
    if (n) {
      try { localStorage.setItem('odin-nome', n); } catch (e) { /* ok */ }
    }
    return n;
  }
  function nomePreenchido(nome) {
    return !!String(nome != null ? nome : myName()).trim();
  }
  /* Sem nome, Criar/Entrar/Ler QR Code ficam cinza (aria-disabled,
     continuam tocáveis): tocar avisa "Preencha seu nome para entrar"
     uma vez e foca o campo do nome, sem executar a ação. */
  function avisarFaltaNome() {
    toast('Preencha seu nome para entrar');
    var aviso = document.getElementById('aviso-nome');
    if (aviso) {
      aviso.classList.remove('brilha');
      void aviso.offsetWidth;
      aviso.classList.add('brilha');
    }
    var campo = document.getElementById('nome');
    if (campo) campo.focus();
  }
  function attrsExigeNome() {
    return nomePreenchido() ? '' : ' aria-disabled="true" data-exige-nome';
  }
  function atualizarBotoesNome() {
    var ok = nomePreenchido();
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-exige-nome],' +
        '[data-action="criar"],[data-action="inicio-entrar"],' +
        '[data-action="entrar-com-codigo"],' +
        '[data-action="ler-qr"],[data-action="aceitar-convite"]'),
      function (btn) {
        btn.classList.toggle('cinza-sem-nome', !ok);
        btn.classList.toggle('cinza', !ok);
        if (ok) {
          btn.removeAttribute('aria-disabled');
          btn.removeAttribute('data-exige-nome');
        } else {
          btn.setAttribute('aria-disabled', 'true');
          btn.setAttribute('data-exige-nome', '');
        }
      });
    var aviso = document.getElementById('aviso-nome');
    if (aviso) aviso.classList.toggle('oculta', ok);
    atualizarBotaoEntrarCodigo();
  }
  function codigoCompleto(texto) {
    return !!normalizeRoomCode(texto);
  }
  function atualizarBotaoEntrarCodigo() {
    var linha = document.getElementById('ini-entrar-linha');
    if (linha) linha.classList.toggle('pronto',
      codigoCompleto(ui.codigoDigitado));
    var btn = document.querySelector('[data-action="entrar-com-codigo"]');
    if (!btn) return;
    /* v97: botao nunca disabled; incompleto foca/treme o campo,
       completo ganha destaque (pronto) e entra ao tocar */
    btn.disabled = false;
    btn.classList.toggle('cinza-sem-nome', !nomePreenchido());
  }
  /* cor que vale ao criar/entrar: a escolhida manualmente, senão o
     padrão do nome, senão azul */
  function corParaEntrar() {
    if (ui.corInicialManual && corValida(ui.corInicial)) {
      return ui.corInicial;
    }
    return DEFAULT_PLAYER_COLORS[normalizePlayerName(myName())] || 'azul';
  }
  function colorDotHtml(p, view) {
    var info = playerColorInfo(p.color);
    if (view && p.id === view.youId) {
      return '<button type="button" class="cor-bolinha tocavel" ' +
        'style="background-color:' + info.hex +
        '" data-action="escolher-cor" aria-label="Sua cor: ' +
        esc(info.name) + '. Toque para trocar" title="Sua cor: ' +
        esc(info.name) + ' — toque para trocar"></button>';
    }
    return '<span class="cor-bolinha" style="background-color:' +
      info.hex + '" title="' + esc(p.name) + ': ' + esc(info.name) +
      '"></span>';
  }
  function openColorPicker() {
    if (ui.view && ui.role) {
      var me = ui.view.players.filter(function (p) {
        return p.id === ui.view.youId;
      })[0];
      var opcoes = PLAYER_COLORS.map(function (c) {
        var dono = ui.view.players.filter(function (p) {
          return p.color === c.id;
        })[0];
        var atual = dono && me && dono.id === me.id;
        return '<button type="button" class="cor-opcao' +
          (atual ? ' atual' : '') + '" data-action="trocar-cor" ' +
          'data-cor="' + c.id + '" aria-label="' + esc(c.name) +
          (atual ? ' (sua cor)'
            : dono ? ' (de ' + esc(dono.name) + ', trocar)' : '') + '">' +
          '<span class="cor-bolinha grande" style="background-color:' +
          c.hex + '"></span>' +
          (atual ? '<span class="cor-opcao-dono">✓</span>'
            : dono ? '<span class="cor-opcao-dono">' +
              nomeDeHtml(dono, true) + '</span>' : '') + '</button>';
      }).join('');
      openModal('<h2>Sua cor</h2>' +
        '<div class="cores-grade">' + opcoes + '</div>' +
        '<button class="botao fantasma" data-action="fechar-modal">' +
        'Fechar</button>');
      return;
    }
    var atualId = corParaEntrar();
    var opcoesInicio = PLAYER_COLORS.map(function (c) {
      var atual = c.id === atualId;
      return '<button type="button" class="cor-opcao' +
        (atual ? ' atual' : '') + '" data-action="cor-inicial" ' +
        'data-cor="' + c.id + '" aria-label="' + esc(c.name) +
        (atual ? ' (sua cor)' : '') + '">' +
        '<span class="cor-bolinha grande" style="background-color:' +
        c.hex + '"></span>' +
        (atual ? '<span class="cor-opcao-dono">✓</span>' : '') +
        '</button>';
    }).join('');
    openModal('<h2>Sua cor</h2>' +
      '<div class="cores-grade">' + opcoesInicio + '</div>' +
      '<button class="botao fantasma" data-action="fechar-modal">' +
      'Fechar</button>');
  }

  /* ---------- QR: mostrar e ler ---------- */
  function drawQr(canvas, text) {
    var qr = null;
    ['M', 'L'].forEach(function (level) {
      if (qr) return;
      try {
        var q = global.qrcode(0, level);
        q.addData(text);
        q.make();
        qr = q;
      } catch (e) { /* tenta correção menor */ }
    });
    if (!qr) throw new Error('Código grande demais para QR Code.');
    var count = qr.getModuleCount();
    var quiet = 4;
    var scale = Math.max(3, Math.floor(440 / (count + quiet * 2)));
    var size = (count + quiet * 2) * scale;
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale,
            scale, scale);
        }
      }
    }
  }
  function showQr(text) {
    var canvas = document.getElementById('qr-canvas');
    if (canvas) {
      try { drawQr(canvas, text); }
      catch (e) { canvas.style.display = 'none'; toast(e.message); }
    }
  }
  function stopScanner() {
    if (!ui.scanner) return;
    clearInterval(ui.scanner.timer);
    ui.scanner.stream.getTracks().forEach(function (t) { t.stop(); });
    ui.scanner = null;
  }
  function openScanner(onResult, onCancel) {
    openModal('<h2>Ler QR Code</h2>' +
      '<p class="legenda">Aponte a câmera para o QR Code no outro ' +
      'dispositivo.</p>' +
      '<video id="scanner-video" class="scanner" playsinline muted>' +
      '</video>' +
      '<button class="botao secundario" ' +
      'data-action="scanner-cancelar">Cancelar</button>');
    var video = document.getElementById('scanner-video');
    var cancelBtn = $modal.querySelector(
      '[data-action="scanner-cancelar"]');
    cancelBtn.addEventListener('click', function () {
      stopScanner(); onCancel();
    });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      openModal('<h2>Câmera indisponível</h2><p class="legenda">Este ' +
        'navegador não liberou a câmera. Entre com o código de 3 ' +
        'letras.</p>' +
        '<button class="botao" id="scanner-voltar">Voltar</button>');
      document.getElementById('scanner-voltar')
        .addEventListener('click', onCancel);
      return;
    }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } }, audio: false
    }).then(function (stream) {
      video.srcObject = stream;
      video.play();
      var canvas = document.createElement('canvas');
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      var timer = setInterval(function () {
        if (video.readyState < 2 || !video.videoWidth) return;
        var escala = Math.min(1, 1280 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * escala);
        canvas.height = Math.round(video.videoHeight * escala);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var found = global.jsQR
          ? global.jsQR(img.data, img.width, img.height) : null;
        var texto = found && found.data ? found.data.trim() : '';
        if (/entrar=[0-9]+\./.test(texto)) {
          stopScanner();
          onResult(texto);
        }
      }, 220);
      ui.scanner = { stream: stream, timer: timer };
    }).catch(function () {
      openModal('<h2>Câmera não liberada</h2><p class="legenda">Não ' +
        'consegui usar a câmera (permissão negada ou indisponível). ' +
        'Sem problema: entre com o código de 3 letras.</p>' +
        '<button class="botao" id="scanner-voltar">Voltar</button>');
      document.getElementById('scanner-voltar')
        .addEventListener('click', onCancel);
    });
  }

  function connectMqtt(preferredIndex, onlyPreferred, callbacks) {
    var order = [preferredIndex];
    if (!onlyPreferred) {
      BROKERS.forEach(function (_, i) {
        if (i !== preferredIndex) order.push(i);
      });
    }
    var controller = {
      client: null, brokerIndex: preferredIndex, connected: false,
      publish: function (topic, payload, opts) {
        if (controller.client) {
          try {
            controller.client.publish(topic, payload,
              opts || { qos: 1 });
          } catch (e) { /* reconexão cuida */ }
        }
      },
      close: function () {
        controller.closedByUs = true;
        if (controller.client) {
          try { controller.client.end(true); }
          catch (e) { /* já fechado */ }
        }
      }
    };
    var attemptPos = 0;
    function attempt() {
      if (controller.closedByUs) return;
      var idx = order[attemptPos];
      controller.brokerIndex = idx;
      setRelayStatus(controller.hadFailure && onlyPreferred ? 'falhou'
        : attemptPos === 0 && !controller.everConnected
          ? 'conectando' : 'reconectando');
      var client = global.mqtt.connect(BROKERS[idx], {
        clientId: 'odin-' + randomHex(8),
        clean: true, keepalive: 30, connectTimeout: 8000,
        reconnectPeriod: 0, resubscribe: true,
        protocolVersion: 4 // MQTT 3.1.1: mais compatível nos brokers
      });
      controller.client = client;
      var settled = false;
      var timer = setTimeout(function () { failover(); }, 9000);
      function failover() {
        if (settled || controller.closedByUs) return;
        settled = true;
        clearTimeout(timer);
        try { client.end(true); } catch (e) { /* ok */ }
        attemptPos++;
        if (attemptPos < order.length) attempt();
        else {
          controller.hadFailure = true;
          setRelayStatus('falhou');
          setTimeout(function () { attemptPos = 0; attempt(); }, 6000);
        }
      }
      client.on('connect', function () {
        if (controller.closedByUs) return;
        settled = true;
        clearTimeout(timer);
        controller.connected = true;
        controller.everConnected = true;
        controller.brokerIndex = idx;
        client.options.reconnectPeriod = 3000;
        setRelayStatus('conectado');
        callbacks.onConnect(controller);
      });
      client.on('reconnect', function () {
        setRelayStatus('reconectando');
      });
      client.on('close', function () {
        controller.connected = false;
        if (!controller.everConnected) failover();
        else if (!controller.closedByUs) setRelayStatus('reconectando');
      });
      client.on('error', function () {
        if (!controller.everConnected) failover();
      });
      client.on('message', function (topic, payload) {
        callbacks.onMessage(topic, payload.toString());
      });
    }
    attempt();
    return controller;
  }

  function relaySend(to, message) {
    var relay = ui.relay;
    if (!relay || !relay.mqtt || !relay.topics || !relay.key) return;
    if (message.type === 'presenca' && !relay.mqtt.connected) return;
    var from = relay.peerId + '/' + relay.session;
    var seq = ++relay.seq;
    relay.sendQueue = relay.sendQueue.then(function () {
      return encryptEnvelope(relay.key, from, to, seq, message);
    }).then(function (text) {
      relay.mqtt.publish(relay.topics.sala, text);
    }).catch(function () { /* próxima mensagem tenta de novo */ });
  }
  function relayReceive(topic, text) {
    var relay = ui.relay;
    if (!relay) return;
    relay.lastMsgAt = Date.now();
    relay.recvQueue = relay.recvQueue.then(function () {
      return decryptEnvelope(relay.key, text);
    }).then(function (env) {
      if (!env || ui.relay !== relay) return;
      var fromPeer = String(env.from).split('/')[0];
      if (fromPeer === relay.peerId) return; // eco da própria mensagem
      if (!relay.seqGuard.accept(env.from, env.seq)) return; // duplicada
      var msg = env.message || {};
      if (topic !== relay.topics.sala || msg.proto !== PROTO) {
        var agora = Date.now();
        if (agora - (relay.incompatibleToastAt || 0) > 20000) {
          relay.incompatibleToastAt = agora;
          toast('Alguém está numa versão antiga do jogo. Peça para ' +
            'recarregar a página — todos precisam estar na mesma ' +
            'versão.');
        }
        return;
      }
      if (env.to !== 'todos' && env.to !== relay.peerId) return;
      if (ui.peer) ui.peer.receive(fromPeer, msg);
    }).catch(function () { /* mensagem inválida: descarta */ });
  }
  function stopRelay() {
    if (!ui.relay) return;
    clearInterval(ui.relay.pingTimer);
    clearInterval(ui.relay.checkTimer);
    clearInterval(ui.relay.joinTimer);
    clearInterval(ui.relay.codeTimer);
    clearInterval(ui.relay.codeFastTimer);
    if (ui.relay.mqtt) ui.relay.mqtt.close();
    ui.relay = null;
    ui.relayStatus = null;
    atualizarBolinhaStatus();
  }
  function newRelay(secret, brokerIndex, onlyBroker) {
    return {
      secret: secret, brokerIndex: brokerIndex, onlyBroker: onlyBroker,
      topics: null, key: null, mqtt: null, seq: 0,
      session: randomHex(6), sendQueue: Promise.resolve(),
      recvQueue: Promise.resolve(), seqGuard: makeSeqGuard(),
      peerId: null, roomCode: null, roomCodeTs: 0, codeTopic: null,
      codePronto: true,
      pingTimer: null, checkTimer: null, joinTimer: null,
      codeTimer: null, codeFastTimer: null, codeFastUntil: 0,
      joining: null, presenceSig: '', incompatibleToastAt: 0,
      lastMsgAt: 0, lastResyncAt: 0
    };
  }
  function prepareRelay(relay) {
    return Promise.resolve().then(function () {
      return Promise.all([deriveTopics(relay.secret),
        importRoomKey(relay.secret)]);
    }).then(function (parts) {
      relay.topics = parts[0];
      relay.key = parts[1];
      return relay.roomCode ? roomCodeTopic(relay.roomCode)
        : Promise.resolve(null);
    }).then(function (topic) {
      relay.codeTopic = topic;
      /* id estável deste aparelho nesta sala (mesmo lugar ao voltar);
         v101: quem cria ja nasce com id (sala abre antes do preparo),
         entao o preparo nao troca o id de quem ja esta na sala */
      var storageKey = 'odin-aparelho-' + relay.topics.room;
      if (!relay.peerId) {
        try { relay.peerId = localStorage.getItem(storageKey); }
        catch (e) { /* ok */ }
      }
      if (!relay.peerId) relay.peerId = 'j' + randomHex(8);
      try { localStorage.setItem(storageKey, relay.peerId); }
      catch (e) { /* ok */ }
    });
  }
  /* Qualquer par que já entrou guarda o convite (cifrado com o código)
     retido no servidor, para quem digitar o código curto encontrar a
     sala. Republicado a cada conexão e a cada minuto por quem estiver
     presente — o código não morre com a sala viva. */
  function publishRoomCode(relay) {
    if (!relay || !relay.mqtt || !relay.mqtt.connected ||
        !relay.roomCode || !relay.codeTopic || !relay.codePronto) return;
    if (!ui.peer || !ui.peer.joined) return;
    var brokerIndex = relay.brokerIndex;
    var code = relay.roomCode, topic = relay.codeTopic;
    var nomes = ui.peer.state ? ui.peer.state.players.map(function (p) {
      return p.name;
    }) : [];
    encryptInviteForCode(code, encodeInvite(relay.secret, brokerIndex),
      { ts: Date.now(), nomes: nomes,
        fase: ui.peer.state ? ui.peer.state.phase : null })
      .then(function (payload) {
        if (ui.relay === relay && relay.mqtt && relay.mqtt.connected &&
            relay.brokerIndex === brokerIndex &&
            relay.roomCode === code && relay.codeTopic === topic) {
          relay.mqtt.publish(topic, payload, { qos: 1, retain: true });
        }
      }).catch(function () { /* daqui a um minuto republica */ });
  }
  /* Republicação frequente do código nos primeiros instantes (criar/
     entrar/reconectar/abrir o convite): a cada 4s por 1 minuto,
     depois volta ao ritmo calmo de 50s. */
  function republicarCodigoComFrequencia(relay, duracaoMs) {
    if (!relay) return;
    relay.codeFastUntil = Math.max(relay.codeFastUntil || 0,
      Date.now() + (duracaoMs || 60000));
    publishRoomCode(relay);
    if (relay.codeFastTimer) return;
    relay.codeFastTimer = setInterval(function () {
      if (ui.relay !== relay || Date.now() > relay.codeFastUntil) {
        clearInterval(relay.codeFastTimer);
        relay.codeFastTimer = null;
        return;
      }
      publishRoomCode(relay);
    }, 4000);
  }
  function publishCodeRevoked(relay, oldCode, oldTopic, ts) {
    if (!relay || !relay.mqtt || !relay.mqtt.connected || !oldTopic) {
      return;
    }
    encryptInviteForCode(oldCode, null, { ts: ts, revogado: true })
      .then(function (payload) {
        if (relay.mqtt && relay.mqtt.connected) {
          relay.mqtt.publish(oldTopic, payload,
            { qos: 1, retain: true });
        }
      }).catch(function () { /* o código novo já está valendo */ });
  }
  /* Adota um código para esta sala (sorteado, trocado pela ↻ ou
     aprendido de outro par). Vale o mais recente; ninguém cai. */
  function aplicarCodigoSala(code, ts, origem) {
    var relay = ui.relay;
    code = normalizeRoomCode(code);
    if (!relay || !code) return false;
    if (ehCodigoTeste(code) && !relay.teste) return false;
    ts = ts || 0;
    if (relay.roomCode === code) {
      if (ts > relay.roomCodeTs) relay.roomCodeTs = ts;
      return false;
    }
    if (relay.roomCode && ts < relay.roomCodeTs) return false;
    if (relay.roomCode && ts === relay.roomCodeTs &&
        code > relay.roomCode) return false;
    var oldCode = relay.roomCode, oldTopic = relay.codeTopic;
    relay.roomCode = code;
    relay.roomCodeTs = ts;
    relay.codePronto = true;
    roomCodeTopic(code).then(function (topic) {
      if (ui.relay !== relay || relay.roomCode !== code) return;
      relay.codeTopic = topic;
      if (origem === 'local' && oldCode && oldTopic) {
        publishCodeRevoked(relay, oldCode, oldTopic, ts);
      }
      publishRoomCode(relay);
      persistGame();
      if (ui.view) render();
      if (ui.conviteAberto) refreshInvite();
    });
    persistGame();
    if (ui.view) render();
    return true;
  }
  function clearRoomCode(relay) {
    if (!relay || !relay.mqtt || !relay.mqtt.connected ||
        !relay.codeTopic) return;
    try {
      relay.mqtt.publish(relay.codeTopic, '', { qos: 1, retain: true });
    } catch (e) { /* sala acabando de qualquer jeito */ }
  }
  function setupPeer(relay, name) {
    ui.peer = makePeer({
      peerId: relay.peerId,
      myId: relay.peerId,
      name: name,
      testeLocal: !!relay.teste,
      send: function (to, msg) { relaySend(to, msg); },
      onChange: onPeerChange,
      onPresence: function () {
        var sig = JSON.stringify(presenceMap());
        if (sig !== relay.presenceSig) {
          relay.presenceSig = sig;
          refreshView();
          if (ui.view) render();
        }
      },
      onIncompatible: function () { /* tratado em relayReceive */ },
      onVersaoNova: function () { verificarAtualizacao(true); },
      onIntentRejected: function (erro) { if (erro) avisoJogo(erro); },
      getRoomCode: function () {
        return ui.relay && ui.relay.roomCode
          ? { code: ui.relay.roomCode, ts: ui.relay.roomCodeTs } : null;
      },
      onRoomCode: function (code, ts) {
        aplicarCodigoSala(code, ts, 'par');
      }
    });
    return ui.peer;
  }
  function connectRelay(relay) {
    relay.mqtt = connectMqtt(relay.brokerIndex, relay.onlyBroker, {
      onConnect: function (controller) {
        relay.brokerIndex = controller.brokerIndex;
        relay.lastMsgAt = Date.now();
        controller.client.subscribe(relay.topics.sala, { qos: 1 });
        publishRoomCode(relay);
        republicarCodigoComFrequencia(relay);
        if (ui.peer) {
          ui.peer.announcePresence();
          ui.peer.requestSync(true); // pega ações que perdeu fora
        }
        persistGame();
        if (ui.view) render();
      },
      onMessage: function (topic, text) { relayReceive(topic, text); }
    });
    clearInterval(relay.pingTimer);
    clearInterval(relay.checkTimer);
    clearInterval(relay.codeTimer);
    relay.codeTimer = setInterval(function () {
      publishRoomCode(relay);
    }, 50000);
    /* presença: heartbeat a cada 5s; quem some por 15s aparece
       desconectado (sem sair da partida) */
    relay.pingTimer = setInterval(function () {
      if (ui.peer && ui.peer.joined) {
        /* v19 watchdog: conexão morta em silêncio (iOS em segundo
           plano) não pode deixar a tela travada sem vez. */
        var decisao = decidirRessincronizacao(Date.now(),
          !!(relay.mqtt && relay.mqtt.connected), relay.lastMsgAt,
          relay.lastResyncAt);
        if (decisao === 'reconectar' || decisao === 'snapshot') {
          /* v24: nunca derrubar o cliente MQTT (bolinha amarela nos
             dois aparelhos); reconexao automatica do mqtt.js cuida,
             aqui so pede presenca/snapshot como no Nanatoridori. */
          relay.lastResyncAt = Date.now();
          ui.peer.askPresence();
          ui.peer.requestSync(true);
        }
        ui.peer.announcePresence();
        ui.peer.checkSync(); // ficou para trás? pede snapshot de novo
      }
    }, 5000);
    relay.checkTimer = setInterval(function () {
      var sig = JSON.stringify(presenceMap());
      if (sig !== relay.presenceSig) {
        relay.presenceSig = sig;
        refreshView();
        if (ui.view) render();
      }
    }, 5000);
  }
  function startRelay(secret, brokerIndex, onlyBroker, name, roomCode,
      roomCodeTs) {
    stopRelay();
    var relay = newRelay(secret, brokerIndex, onlyBroker);
    relay.roomCode = ehCodigoTeste(roomCode) ? null
      : normalizeRoomCode(roomCode);
    relay.roomCodeTs = roomCodeTs || 0;
    ui.relay = relay;
    setRelayStatus('conectando');
    return prepareRelay(relay).then(function () {
      if (ui.relay !== relay) throw new Error('cancelado');
      setupPeer(relay, name);
      return relay;
    });
  }

  /* Tira o #entrar=... da barra de endereço depois de usar o convite,
     para recarregar a página não tentar entrar de novo. */
  function limparHashConvite() {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* ok */ }
  }
  /* Mantém a tela acesa durante a partida onde o navegador permite. */
  function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (lock) {
      ui.wakeLock = lock;
    }).catch(function () { /* sem suporte/permissão: segue sem */ });
  }
  /* v19: voltar pro jogo (saiu do app/web e voltou) ressincroniza
     na hora: redesenha com a vez certa, anuncia presença, pergunta
     quem está aí, pede snapshot e, se o MQTT caiu ou está mudo há
     muito tempo, reconecta de verdade. Sem isso a tela ficava
     travada no estado velho, sem mostrar a vez. */
  var ultimoVoltarAt = 0;
  function ressincronizarAoVoltar() {
    var agora = Date.now();
    if (agora - ultimoVoltarAt < 1500) return;
    ultimoVoltarAt = agora;
    if (ui.role) requestWakeLock();
    verificarAtualizacao(false);
    var relay = ui.relay;
    if (!relay || !ui.peer) return;
    refreshView();
    if (ui.view) render();
    relay.lastResyncAt = agora;
    if (ui.peer.joined) {
      ui.peer.announcePresence();
      ui.peer.askPresence();
      ui.peer.requestSync(true);
      publishRoomCode(relay);
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') {
      persistGame();
      return;
    }
    ressincronizarAoVoltar();
  });
  window.addEventListener('pageshow', function () {
    ressincronizarAoVoltar();
  });
  window.addEventListener('focus', function () {
    ressincronizarAoVoltar();
  });
  window.addEventListener('online', function () {
    ressincronizarAoVoltar();
  });
  window.addEventListener('pagehide', function () {
    persistGame();
  });

  /* ---------- criar sala / entrar / continuar ---------- */
  function criarSala() {
    if (ui.criandoSala) return;
    var name = saveName();
    if (!name) { avisarFaltaNome(); return; }
    ui.criandoSala = true;
    /* v101: a sala nasce e abre NA HORA, sem esperar o preparo
       criptografico (topicos/chave via crypto.subtle) nem a
       conexao. Era esse preparo, antes da sala existir, que
       travava/falhava no aparelho e devolvia o aviso de internet
       (internet nem entrava nessa etapa). Agora preparo e conexao
       rodam em segundo plano, com novas tentativas, e nunca
       derrubam a sala ja aberta. */
    try {
      ui.pendingInvite = null;
      limparHashConvite();
      stopRelay();
      var relay = newRelay(randomBytes(16), 0, false);
      relay.roomCode = randomRoomCode();
      relay.roomCodeTs = Date.now();
      relay.codePronto = false; // confere se o código está livre
      relay.peerId = 'j' + randomHex(8);
      ui.relay = relay;
      setRelayStatus('conectando');
      setupPeer(relay, name);
      ui.role = 'peer';
      ui.myId = relay.peerId;
      ui.ultimoEventoSeq = -1;
      var seedBytes = randomBytes(16), seed = [];
      for (var si = 0; si < 4; si++) {
        seed.push((seedBytes[si * 4] * 16777216 +
          seedBytes[si * 4 + 1] * 65536 + seedBytes[si * 4 + 2] * 256 +
          seedBytes[si * 4 + 3]) >>> 0);
      }
      ui.peer.setGenesis(createGame(name, seed, relay.peerId,
        corParaEntrar(), avatarAtualInicio().id));
      ui.criandoSala = false;
      persistGame();
      try { requestWakeLock(); } catch (e) {}
      render();
      prepararECriarEmSegundoPlano(relay, 0);
    } catch (e) {
      ui.criandoSala = false;
      stopRelay();
      ui.role = null;
      ui.view = null;
      setRelayStatus('falhou');
      toast('Não consegui criar a sala neste navegador. ' +
        'Tente de novo.');
      renderHome();
    }
  }
  /* Preparo (topicos/chave/codigo) + conexao da sala recem-criada,
     em segundo plano: se o crypto.subtle travar ou falhar, tenta
     de novo sem fechar a sala; quem ja esta na sala continua nela
     e o codigo/QR ja estao na tela. */
  function prepararECriarEmSegundoPlano(relay, tentativa) {
    if (ui.relay !== relay || relay.mqtt) return;
    var preparo = Promise.race([
      prepareRelay(relay),
      new Promise(function (resolve, reject) {
        setTimeout(function () {
          reject(new Error('preparo demorou'));
        }, 3000);
      })
    ]);
    preparo.then(function () {
      if (ui.relay !== relay || relay.mqtt) return;
      try { connectRelay(relay); }
      catch (e) { setRelayStatus('falhou'); }
      try { conferirCodigoLivre(relay, 0); }
      catch (e) {
        relay.codePronto = true;
        try { republicarCodigoComFrequencia(relay); } catch (e2) {}
      }
      persistGame();
      if (ui.view) render();
    }).catch(function () {
      if (ui.relay !== relay || relay.mqtt) return;
      setRelayStatus('conectando');
      setTimeout(function () {
        prepararECriarEmSegundoPlano(relay, tentativa + 1);
      }, tentativa < 6 ? 1500 : 8000);
    });
  }
  function continuarSalva() {
    ui.pendingInvite = null;
    limparHashConvite();
    var saved = savedGame();
    if (!saved) { toast('Nenhuma partida salva.'); return; }
    var name = saveName() || saved.name || 'Jogador';
    var secret = b64urlToBytes(saved.secret);
    startRelay(secret, saved.brokerIndex || 0, true, name,
        saved.roomCode, saved.roomCodeTs || 0)
      .then(function (relay) {
        if (ui.relay !== relay) return;
        ui.role = 'peer';
        ui.myId = saved.myId;
        ui.peer.myId = saved.myId;
        ui.ultimoEventoSeq = -1;
        ui.peer.setGenesis(saved.state);
        connectRelay(relay);
        persistGame();
        requestWakeLock();
        render();
        toast('Partida restaurada.',3000);
      }).catch(function () {
        setRelayStatus('falhou');
        toast('Não consegui retomar a partida neste navegador.');
        renderHome();
      });
  }
  /* Sala teste XXX: nasce e vive neste aparelho. Sem MQTT, sem
     publicar codigo, sem gravar por cima da partida salva. O
     Jogador 1 e Jogador 2 manuais; circulo no canto superior
     esquerdo troca a tela entre eles. */
  function criarSalaTeste() {
    var name = saveName();
    if (!name) { avisarFaltaNome(); return; }
    cancelCodeLookup();
    if (ui.buscaCodigo) ui.buscaCodigo.cancelada = true;
    stopRelay();
    ui.pendingInvite = null;
    limparHashConvite();
    var relay = newRelay(randomBytes(16), 0, true);
    relay.teste = true;
    relay.roomCode = CODIGO_TESTE;
    relay.roomCodeTs = Date.now();
    relay.codePronto = true;
    try {
      relay.peerId = localStorage.getItem('odin-aparelho-teste-xxx');
    } catch (e) { /* ok */ }
    if (!relay.peerId) {
      relay.peerId = 'j' + randomHex(8);
      try {
        localStorage.setItem('odin-aparelho-teste-xxx', relay.peerId);
      } catch (e) { /* ok */ }
    }
    ui.relay = relay;
    setRelayStatus('conectado');
    setupPeer(relay, name);
    ui.role = 'peer';
    ui.myId = relay.peerId;
    ui.ultimoEventoSeq = -1;
    ui.selecionadas = [];
    var seedBytes = randomBytes(16), seed = [];
    for (var si = 0; si < 4; si++) {
      seed.push((seedBytes[si * 4] * 16777216 +
        seedBytes[si * 4 + 1] * 65536 + seedBytes[si * 4 + 2] * 256 +
        seedBytes[si * 4 + 3]) >>> 0);
    }
    var estado = createGame('Jogador 1', seed, relay.peerId, corParaEntrar(),
      avatarAtualInicio().id);
    applyAction(estado, relay.peerId, { type: 'addPlayer',
      player: { id: JOGADOR_TESTE_ID, name: 'Jogador 2',
        color: 'marrom', avatar: 'mago' } });
    ui.peer.setGenesis(estado);
    closeModal();
    requestWakeLock();
    refreshView();
    render();
  }
  function entrarNaSala(invite, codigoDigitado) {
    if (ui.relay && ui.relay.joining && ui.relay.secret && invite.secret &&
        bytesToB64url(ui.relay.secret) ===
          bytesToB64url(invite.secret)) return;
    var name = saveName();
    if (!name) { avisarFaltaNome(); return; }
    /* entrada explícita manda: mesmo com partida salva de outra sala,
       entra nesta; a salva só é substituída depois de entrar de fato */
    ui.pendingInvite = null;
    limparHashConvite();
    var destino = entryDestination(savedGame(), invite);
    startRelay(invite.secret, invite.brokerIndex, true, name,
        codigoDigitado || null, codigoDigitado ? Date.now() : 0)
      .then(function (relay) {
        if (ui.relay !== relay) return;
        relay.joining = { name: name, color: corParaEntrar(),
          avatar: avatarAtualInicio().id,
          since: Date.now(), probing: false, destino: destino,
          inviteText: encodeInvite(invite.secret, invite.brokerIndex) };
        ui.ultimoEventoSeq = -1;
        openModal('<h2>Entrando na sala…</h2>' +
          '<p class="legenda">Pedindo a partida a quem já está na ' +
          'sala. Mantenha esta página aberta.</p>' +
          '<button class="botao fantasma" ' +
          'data-action="cancelar-entrada-servidor">Cancelar</button>',
          'momento');
        connectRelay(relay);
        relay.joinTimer = setInterval(function () {
          if (ui.relay !== relay || !relay.joining) {
            clearInterval(relay.joinTimer);
            return;
          }
          if (ui.peer && !relay.joining.probing) {
            ui.peer.requestSync(true);
          }
          if (Date.now() - relay.joining.since > 20000) {
            clearInterval(relay.joinTimer);
            relay.joining = null;
            stopRelay();
            ui.peer = null; ui.role = null; ui.view = null;
            ui.myId = null;
            openModal('<h2>Ninguém respondeu</h2>' +
              '<p class="legenda">Não achei ninguém nesta sala. ' +
              'Confira o código e se quem está jogando está com a ' +
              'página aberta.' +
              (savedGame()
                ? ' Sua partida salva continua guardada neste ' +
                  'dispositivo.'
                : '') + '</p>' +
              '<button class="botao" data-action="voltar-inicio">' +
              'Voltar ao início</button>');
          }
        }, 2500);
      }).catch(function () {
        openModal('<h2>Não deu para entrar</h2><p class="legenda">Não ' +
          'consegui preparar a conexão neste navegador.</p>' +
          '<button class="botao" data-action="voltar-inicio">' +
          'Voltar ao início</button>');
      });
  }
  function concluirEntrada() {
    ui.pendingInvite = null;
    limparHashConvite();
    var relay = ui.relay;
    if (relay) {
      relay.joining = null;
      clearInterval(relay.joinTimer);
    }
    ui.role = 'peer';
    ui.peer.joined = true;
    ui.peer.announcePresence();
    republicarCodigoComFrequencia(relay);
    closeModal();
    requestWakeLock();
    toast('Você entrou na sala!');
    refreshView();
    persistGame();
    render();
  }
  function falharEntrada(message) {
    stopRelay();
    ui.peer = null; ui.role = null; ui.view = null; ui.myId = null;
    ui.state = null;
    openModal('<h2>Não deu para entrar</h2><p class="legenda">' +
      esc(message) + '</p>' +
      '<button class="botao" data-action="voltar-inicio">' +
      'Voltar ao início</button>');
  }
  /* Com o snapshot na mão, decide: retomar o lugar, assumir o nome que
     estava desconectado, entrar como jogador novo ou recusar. */
  function decidirEntrada() {
    var relay = ui.relay;
    if (!relay || !relay.joining || relay.joining.probing) return;
    if (!relay.joining.settled) {
      if (!relay.joining.settleTimer) {
        relay.joining.settleTimer = setTimeout(function () {
          if (ui.relay !== relay || !relay.joining) return;
          relay.joining.settled = true;
          decidirEntrada();
        }, 600);
      }
      return;
    }
    var joining = relay.joining;
    if (joining.inviteText &&
        bytesToB64url(decodeInvite(joining.inviteText).secret) !==
          bytesToB64url(relay.secret)) {
      falharEntrada('Esse convite não é da sala que você pediu. ' +
        'Confira o código e tente de novo.');
      return;
    }
    var plan = planJoin(ui.peer.state, relay.peerId, joining.name);
    if (plan.kind === 'error') { falharEntrada(plan.message); return; }
    if (plan.kind === 'resume') {
      ui.myId = plan.playerId;
      ui.peer.myId = plan.playerId;
      concluirEntrada();
      return;
    }
    if (plan.kind === 'claim') {
      joining.probing = true;
      ui.peer.askPresence();
      setTimeout(function () {
        if (ui.relay !== relay || !relay.joining) return;
        var p = ui.peer.presence[plan.playerId];
        if (p && !p.offline && Date.now() - p.last < 10000 &&
            p.peer !== relay.peerId) {
          falharEntrada('Já há um jogador chamado ' + joining.name +
            ' conectado na sala. Escolha outro nome e entre de novo.');
          return;
        }
        ui.myId = plan.playerId;
        ui.peer.myId = plan.playerId;
        concluirEntrada();
      }, 1300);
      return;
    }
    ui.myId = relay.peerId;
    ui.peer.myId = relay.peerId;
    var result = ui.peer.doAction({ type: 'addPlayer',
      player: { id: relay.peerId, name: joining.name,
        color: joining.color || null,
        avatar: joining.avatar || null } });
    if (!result.ok) { falharEntrada(result.error); return; }
    concluirEntrada();
  }
  function inviteQrText() {
    if (!ui.relay || !ui.relay.secret) return '';
    return inviteUrl(location.href, ui.relay.secret,
      ui.relay.brokerIndex);
  }
  function joinedPlayersHtml() {
    if (!ui.view || !ui.view.players) return '';
    var chips = ui.view.players.map(function (p) {
      /* desconectado de outra pessoa na sala ganha o ✕ pra sair
         da lista (senão o Começar fica travado) */
      var remover = !p.connected && p.id !== ui.view.youId &&
        ui.view.phase === 'lobby';
      return '<span class="chip-entrou' + (p.connected ? '' : ' fora') +
        '">' + avatarBolinhaHtml(p, 'convite-avatar') +
        colorDotHtml(p, ui.view) + nomeDeHtml(p, true) +
        (p.id === ui.view.youId ? ' (você)' : '') +
        (remover
          ? '<button type="button" class="chip-remover" ' +
            'data-action="remover-jogador" data-id="' + p.id + '" ' +
            'aria-label="Remover ' + esc(p.name) + ' da sala">✕</button>'
          : '') + '</span>';
    }).join('');
    return '<div class="quem-entrou"><p class="quem-entrou-titulo">' +
      'Quem já entrou: ' + ui.view.players.length + ' de 6</p>' +
      '<div class="chips-entrou">' + chips + '</div></div>';
  }
  /* Bloco do convite: código grande com ↻, quem já entrou, selo da
     Escalada e o QR Code (só quando toca em Mostrar QR Code). */
  function inviteBlockHtml() {
    if (ehSalaTeste()) {
      return '<div class="codigo-sala-destaque"><span>Sala teste</span>' +
        '<div class="codigo-sala-linha"><strong>XXX</strong></div></div>' +
        '<p class="legenda">Você está testando neste aparelho, contra ' +
        'Jogador 1 e Jogador 2. Toque no círculo no canto superior ' +
        'esquerdo pra trocar de jogador. Não precisa de outro celular nem de ' +
        'convite: é só tocar em Começar.</p>' +
        joinedPlayersHtml();
    }
    var code = ui.relay && ui.relay.roomCode;
    return (code
        ? '<div class="codigo-sala-destaque"><span>Código da sala</span>' +
          '<div class="codigo-sala-linha"><strong>' + esc(code) +
          '</strong>' +
          '<button type="button" class="atualizar-codigo" ' +
          'data-action="atualizar-codigo" ' +
          'aria-label="Atualizar o código da sala" ' +
          'title="Atualizar o código da sala">↻</button></div></div>'
        : '') +
      joinedPlayersHtml() +
      '<div class="convite-acoes">' +
      '<button class="botao secundario mostrar-qr" ' +
      'data-action="alternar-qr" aria-expanded="' +
      (ui.qrAberto ? 'true' : 'false') + '">' +
      (ui.qrAberto ? 'Esconder QR Code' : 'Mostrar QR Code') +
      '</button></div>' +
      (ui.qrAberto ? '<canvas id="qr-canvas" class="qr"></canvas>' : '');
  }
  function refreshInvite() {
    if (ui.conviteAberto && $modal.classList.contains('aberto')) {
      openInviteModal(true);
    } else {
      render();
    }
    if (ui.qrAberto) showQr(inviteQrText());
  }
  function openInviteModal(manter) {
    if (!manter) ui.qrAberto = false;
    ui.conviteAberto = true;
    if (!manter) republicarCodigoComFrequencia(ui.relay, 30000);
    openModal('<h2>' + (ehSalaTeste() ? 'Sala teste XXX'
        : 'Convite para a sala') + '</h2>' +
      (ehSalaTeste() || ui.relayStatus === 'conectado' ? ''
        : '<p class="legenda">Conectando… quem digitar o código entra ' +
          'assim que conectar.</p>') +
      inviteBlockHtml() +
      '<button class="botao fantasma" data-action="fechar-modal">' +
      'Fechar</button>', 'convite');
    if (ui.qrAberto) showQr(inviteQrText());
  }
  function acceptInvite(text, codigoDigitado) {
    var invite;
    try { invite = decodeInvite(text); }
    catch (e) { toast(e.message); return; }
    limparHashConvite();
    if (!saveName()) {
      /* sem nome ainda: tela do nome, com o convite guardado */
      ui.pendingInvite = encodeInvite(invite.secret, invite.brokerIndex);
      closeModal();
      render();
      return;
    }
    ui.pendingInvite = null;
    entrarNaSala(invite, codigoDigitado);
  }

  /* Procura salas pelo código curto nos servidores conhecidos, em
     paralelo, e junta os candidatos (colisão de 3 letras pode ter
     duas salas; quem entra escolhe pelos nomes). */
  var codeLookup = null;
  function cancelCodeLookup() {
    if (!codeLookup) return;
    codeLookup.cancelled = true;
    codeLookup.clients.forEach(function (c) {
      try { c.end(true); } catch (e) { /* ok */ }
    });
    codeLookup = null;
  }
  function findCodeCandidates(code, maxMs) {
    return roomCodeTopic(code).then(function (topic) {
      return new Promise(function (resolve) {
        if (!global.mqtt) return resolve({ revogado: false, salas: [] });
        var lookup = { cancelled: false, clients: [] };
        codeLookup = lookup;
        var candidatos = [], done = false, graceTimer = null;
        function finish() {
          if (done) return;
          done = true;
          clearTimeout(timer);
          clearTimeout(graceTimer);
          lookup.clients.forEach(function (c) {
            try { c.end(true); } catch (e) { /* ok */ }
          });
          if (codeLookup === lookup) codeLookup = null;
          resolve(lookup.cancelled ? 'cancelado'
            : chooseCodeCandidates(candidatos));
        }
        var timer = setTimeout(finish, maxMs || 15000);
        BROKERS.forEach(function (url) {
          var client;
          try {
            client = global.mqtt.connect(url, {
              clientId: 'odin-codigo-' + randomHex(8),
              clean: true, keepalive: 30, connectTimeout: 8000,
              reconnectPeriod: 0, protocolVersion: 4
            });
          } catch (e) { return; }
          lookup.clients.push(client);
          client.on('connect', function () {
            client.subscribe(topic, { qos: 1 });
          });
          client.on('message', function (t, payload) {
            if (t !== topic || done) return;
            var text = payload.toString();
            if (!text) return; // retido limpo (sala encerrada)
            decryptInviteWithCode(code, text).then(function (found) {
              if (!found || done) return;
              candidatos.push(found);
              if (!graceTimer) graceTimer = setTimeout(finish, 2500);
            });
          });
          client.on('error', function () { /* outro servidor responde */ });
        });
        if (!lookup.clients.length) finish();
      });
    });
  }
  /* Antes de adotar um código sorteado/trocado, confere se já há outra
     sala viva com ele; se houver, sorteia outro. Servidor inacessível
     não trava: adota e publica mesmo assim. */
  function conferirCodigoLivre(relay, tentativas) {
    var code = relay.roomCode;
    if (!code) { relay.codePronto = true; return; }
    /* v100: se a conferencia nao terminar, o codigo nao fica
       preso sem publicar: libera e publica mesmo assim */
    var conferencia = Promise.race([
      findCodeCandidates(code, 3000),
      new Promise(function (resolve) {
        setTimeout(function () {
          resolve({ revogado: false, salas: [] });
        }, 4500);
      })
    ]);
    conferencia.then(function (resultado) {
      if (ui.relay !== relay || relay.roomCode !== code) return;
      var meuSegredo = bytesToB64url(relay.secret);
      var ocupada = resultado && resultado.salas && resultado.salas.some(
        function (sala) {
          var segredo = null;
          try {
            segredo = bytesToB64url(decodeInvite(sala.invite).secret);
          } catch (e) { /* convite inválido não ocupa */ }
          return segredo && segredo !== meuSegredo &&
            Date.now() - (sala.ts || 0) < 10 * 60 * 1000;
        });
      if (ocupada && tentativas < 6) {
        aplicarCodigoSala(randomRoomCode(), Date.now(), 'local');
        relay.codePronto = false;
        conferirCodigoLivre(relay, tentativas + 1);
        return;
      }
      relay.codePronto = true;
      republicarCodigoComFrequencia(relay);
      if (ui.view) render();
    }).catch(function () {
      if (ui.relay === relay) {
        relay.codePronto = true;
        republicarCodigoComFrequencia(relay);
      }
    });
  }
  function gerarNovoCodigo() {
    var relay = ui.relay;
    if (!relay || !ui.peer || !ui.peer.joined) return;
    if (relay.teste) { toast('A sala teste é sempre XXX.'); return; }
    var novo = randomRoomCode();
    while (novo === relay.roomCode) novo = randomRoomCode();
    var ts = Date.now();
    aplicarCodigoSala(novo, ts, 'local');
    relay.codePronto = false;
    ui.peer.announceRoomCode(novo, ts);
    conferirCodigoLivre(relay, 0);
    toast('Código novo da sala: ' + novo);
    refreshInvite();
  }
  function enterByCode(rawCode) {
    if (!nomePreenchido()) {
      if ($modal.classList.contains('aberto')) {
        toast('Preencha seu nome para entrar');
      } else {
        avisarFaltaNome();
      }
      return;
    }
    var code = normalizeRoomCode(rawCode);
    if (!code) {
      toast('O código tem 3 letras. Confira e tente de novo.');
      return;
    }
    saveName();
    if (ehCodigoTeste(code)) { criarSalaTeste(); return; }
    /* código recém-criado pode levar segundos para aparecer no
       servidor: repete a busca por até ~18s, cancelável */
    var busca = { cancelada: false };
    ui.buscaCodigo = busca;
    var limite = Date.now() + 18000;
    var tentativa = 0;
    function mostrarProcurando() {
      openModal('<h2>Procurando a sala…</h2>' +
        '<p class="legenda">Código <strong>' + esc(code) + '</strong>. ' +
        (tentativa === 0
          ? 'Um instante.'
          : 'Ainda procurando — se o código acabou de ser criado, ' +
            'ele pode levar alguns segundos para funcionar.') + '</p>' +
        '<button class="botao fantasma" ' +
        'data-action="cancelar-busca-codigo">Cancelar</button>',
        'momento');
    }
    function tentar() {
      if (busca.cancelada) return;
      mostrarProcurando();
      tentativa++;
      findCodeCandidates(code, 6000).then(function (resultado) {
        if (busca.cancelada || resultado === 'cancelado') return;
        if (!resultado.revogado && !resultado.salas.length &&
            Date.now() < limite) {
          setTimeout(tentar, 800);
          return;
        }
        resolverBuscaCodigo(code, resultado);
      }).catch(function () {
        if (busca.cancelada) return;
        if (Date.now() < limite) { setTimeout(tentar, 800); return; }
        toast('Não achei sala com esse código. Confira as letras e ' +
          'tente de novo.');
        closeModal();
      });
    }
    tentar();
  }
  function resolverBuscaCodigo(code, resultado) {
    if (resultado.revogado) {
      openModal('<h2>Esse código foi trocado</h2>' +
        '<p class="legenda">Quem está na sala gerou um código novo e ' +
        'o <strong>' + esc(code) + '</strong> não vale mais. Peça o ' +
        'código novo a quem está jogando.</p>' +
        '<button class="botao" data-action="entrar-sala">' +
        'Tentar de novo</button>' +
        '<button class="botao fantasma" data-action="cancelar-entrada">' +
        'Cancelar</button>');
      return;
    }
    if (!resultado.salas.length) {
      openModal('<h2>Não achei a sala</h2>' +
        '<p class="legenda">Não achei sala com esse código. Confira ' +
        'as letras e tente de novo — ou peça a quem está na sala ' +
        'para tocar na setinha ↻ ao lado do código e mandar o ' +
        'código novo.' +
        (savedGame()
          ? ' Sua partida salva continua guardada neste dispositivo.'
          : '') + '</p>' +
        '<button class="botao" data-action="entrar-sala">' +
        'Tentar de novo</button>' +
        '<button class="botao fantasma" data-action="cancelar-entrada">' +
        'Cancelar</button>');
      return;
    }
    if (resultado.salas.length > 1) {
      ui.codigoCandidatos = { code: code, salas: resultado.salas };
      var opcoes = resultado.salas.map(function (sala, i) {
        var nomes = sala.nomes && sala.nomes.length
          ? sala.nomes.join(', ') : 'jogadores sem nome no convite';
        return '<button class="botao grande" ' +
          'data-action="escolher-sala-codigo" data-id="' + i + '">' +
          'Sala de ' + esc(nomes) +
          (sala.fase && sala.fase !== 'lobby' ? ' (jogando)' : '') +
          '</button>';
      }).join('');
      openModal('<h2>Tem mais de uma sala com esse código</h2>' +
        '<p class="legenda">Confira quem já está na sua sala e toque ' +
        'nela:</p>' + opcoes +
        '<button class="botao fantasma" data-action="cancelar-entrada">' +
        'Cancelar</button>');
      return;
    }
    acceptInvite(resultado.salas[0].invite, code);
  }

function voltarAoInicio(){
 cancelarProximaMaoAutomatica();
 cancelCodeLookup();
 if(ui.buscaCodigo)ui.buscaCodigo.cancelada=true;
 stopRelay();
 ui.role=null;ui.view=null;ui.myId=null;ui.state=null;ui.peer=null;
 ui.vezAnunciadaChave=null;
 ui.pendingInvite=null;ui.inicioAberto=null;ui.codigoDigitado='';
 ui.selecionadas=[];ui.qrAberto=false;ui.cartasHome=null;
 ui.ultimoEventoSeq=-1;ui.criandoSala=false;
 limparHashConvite();closeModal();renderHome();
 verificarAtualizacao(true);}
function sairDaSala() {
       var relay = ui.relay;
    var view = ui.view;
    var outrosPresentes = view && view.players.some(function (p) {
      return p.id !== ui.myId && p.connected;
    });
    if (ui.peer && ui.peer.joined && view && view.phase === 'lobby' &&
        !ehSalaTeste()) {
      if (view.players.length > 1) {
        ui.peer.doAction({ type: 'removePlayer', targetId: ui.myId });
      }
      apagarPartidaSalva();
    }
    if (ui.peer) ui.peer.announceLeave();
    if (!outrosPresentes) clearRoomCode(relay);
    openModal('<h2>Saindo…</h2><p class="legenda">Um instante.</p>','momento saindo');
    setTimeout(function () {
      voltarAoInicio();
      toast('Você saiu da sala. Os outros continuam jogando.');
    }, relay && relay.mqtt && relay.mqtt.connected ? 600 : 50);
  }
/* menu superior estilo Pipoca (v20): faixa em degradê animado na
   paleta do verso oficial (lima/verde/teal/azul), arte do
   Alexandre no lugar do nome — flexível, encolhe antes dos
   botões pra nunca sobrepor (iPhone e iPad proporcional via
   --esc); texto da Rodada abaixo do menu, sem bloco e sem
   ocupar espaço no menu */
/* ---------------- Telas ---------------- */
function logoHtml(classe){
 /* logo branco da imagem do Alexandre em todo lugar: home, topo
    (tocável, abre o menu) e dentro do menu */
 if(global.ODIN_LOGO){
  if(classe==='logo-grande')
   return '<img class="logo-img" src="'+global.ODIN_LOGO+
    '" alt="ODIN" draggable="false">';
  if(classe==='logo-menu')
   return '<img class="logo-img-menu" src="'+global.ODIN_LOGO+
    '" alt="ODIN" draggable="false">';
  return '<button type="button" class="logo" data-action="menu-logo" '+
   'aria-label="Odin — menu"><img class="logo-img-topo" src="'+
   global.ODIN_LOGO+'" alt="ODIN" draggable="false"></button>';}
 if(classe==='logo-grande'||classe==='logo-menu')
  return '<span class="logo '+(classe||'')+'">ODIN</span>';
 return '<button type="button" class="logo" data-action="menu-logo" '+
  'aria-label="Odin — menu">ODIN</button>';}
function marcarTelaInicio(ativa){
 document.body.classList.toggle('inicio-nova',!!ativa);
 var tema=document.querySelector('meta[name="theme-color"]');
 if(tema)tema.setAttribute('content',ativa?'#faf5ef':'#006d87');}
/* fundo da mesa dia/noite: segue o aparelho (claro/escuro) e a
   pessoa pode trocar no menu do logo; a escolha fica guardada */
function fundoSalvo(){try{var f=localStorage.getItem('odin-fundo');
 return f==='dia'||f==='noite'?f:null;}catch(e){return null;}}
function fundoAtual(){return ui.fundo||fundoSalvo()||
 (window.matchMedia&&
  window.matchMedia('(prefers-color-scheme: dark)').matches
  ?'noite':'dia');}
function aplicarFundo(){var modo=fundoAtual();ui.fundo=modo;
 document.body.classList.toggle('mesa-dia',modo==='dia');
 document.body.classList.toggle('mesa-noite',modo==='noite');
 if(document.body.classList.contains('na-mesa')){
  var tema=document.querySelector('meta[name="theme-color"]');
  if(tema)tema.setAttribute('content',
   modo==='dia'?'#3B94BE':'#23769E');}}
function marcarTelaMesa(ativa){
 document.body.classList.toggle('na-mesa',!!ativa);aplicarFundo();}
function headerHtml(extra){
 return '<header class="topo">'+circuloTesteHtml()+logoHtml()+
  '<span class="topo-acoes">'+(extra||'')+
  '<span id="status-bolinha" class="status-bolinha oculta"></span>'+
  '</span></header>';}
function cartasFlutuantesHtml(){
 /* sorteio guardado enquanto estiver na home (abrir painel não troca);
    sair e voltar sorteia outras cinco. DOM na ordem visual, pra
    vizinha do empurrão ser a vizinha na tela */
 if(!ui.cartasHome)ui.cartasHome=sortearCartasFlutuantes();
 var c=ui.cartasHome;
 return '<div class="flutuantes" aria-hidden="true">'+
  cartaHtml(c[1],{classe:'flutua f0'})+
  cartaHtml(c[2],{classe:'flutua f1'})+
  cartaHtml(c[0],{classe:'flutua centro-f'})+
  cartaHtml(c[3],{classe:'flutua f2'})+
  cartaHtml(c[4],{classe:'flutua f3'})+'</div>';}
var CLASSES_EMPURRAO=['atacante-dir','atacante-esq',
 'vitima-dir','vitima-esq'];
function cartasHomeNaTela(){
 return document.querySelectorAll('.flutuantes .flutua');}
function movimentoReduzidoHome(){
 return !!(window.matchMedia&&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
function limparEmpurraoHome(){
 var cartas=cartasHomeNaTela();
 for(var i=0;i<cartas.length;i++)
  for(var j=0;j<CLASSES_EMPURRAO.length;j++)
   cartas[i].classList.remove(CLASSES_EMPURRAO[j]);}
function aplicarEmpurraoHome(){
 var fase=ui.empurraoHomeFase,cartas=cartasHomeNaTela();
 if(!fase||cartas.length<2)return false;
 limparEmpurraoHome();
 var dir=fase.vitima>fase.atacante;
 cartas[fase.atacante].classList.add(
  dir?'atacante-dir':'atacante-esq');
 cartas[fase.vitima].classList.add(dir?'vitima-dir':'vitima-esq');
 return true;}
function cancelarEmpurraoHome(){
 clearTimeout(ui.empurraoHomeTimer);
 ui.empurraoHomeTimer=null;ui.empurraoHomeFase=null;
 ui.empurraoHomeOcupado=false;ui.ultimoAtacanteHome=-1;}
function agendarEmpurraoHome(primeiro){
 if(ui.empurraoHomeTimer||ui.empurraoHomeOcupado||
    movimentoReduzidoHome()||!cartasHomeNaTela().length)return;
 ui.empurraoHomeTimer=setTimeout(iniciarEmpurraoHome,
  primeiro?1200:3500+Math.random()*4000);}
function iniciarEmpurraoHome(){
 ui.empurraoHomeTimer=null;
 var cartas=cartasHomeNaTela();
 if(cartas.length<2||movimentoReduzidoHome()){
  cancelarEmpurraoHome();return;}
 ui.empurraoHomeOcupado=true;
 ui.empurraoHomeFase=sortearEmpurraoHome(
  cartas.length,ui.ultimoAtacanteHome);
 ui.ultimoAtacanteHome=ui.empurraoHomeFase.atacante;
 if(!aplicarEmpurraoHome()){cancelarEmpurraoHome();return;}
 ui.empurraoHomeTimer=setTimeout(revancheEmpurraoHome,1600);}
function revancheEmpurraoHome(){
 ui.empurraoHomeTimer=null;
 var fase=ui.empurraoHomeFase,cartas=cartasHomeNaTela();
 if(!fase||cartas.length<2){cancelarEmpurraoHome();return;}
 ui.empurraoHomeFase=sortearRevancheHome(
  fase.atacante,fase.vitima,cartas.length);
 if(!aplicarEmpurraoHome()){cancelarEmpurraoHome();return;}
 ui.empurraoHomeTimer=setTimeout(finalizarEmpurraoHome,1600);}
function finalizarEmpurraoHome(){
 ui.empurraoHomeTimer=null;ui.empurraoHomeFase=null;
 limparEmpurraoHome();ui.empurraoHomeOcupado=false;
 agendarEmpurraoHome(false);}
function prepararEmpurraoHome(){
 /* redesenho da home (abrir painel) não reinicia nem duplica:
    reaplica a fase em curso ou mantém o agendamento */
 if(ui.empurraoHomeFase)aplicarEmpurraoHome();
 else agendarEmpurraoHome(true);}
function avatarAtualInicio(){
 var salvo=avatarInicio(ui.avatarInicial);if(salvo)return salvo;
 var cor=corParaEntrar();
 for(var i=0;i<AVATARES_INICIO.length;i++)
  if(AVATARES_INICIO[i].cor===cor)return AVATARES_INICIO[i];
 /* cor antiga sem avatar (amarelo/roxo/cinza): vale o avatar
    padrao e a cor dele, pra resumo e entrada baterem */
 ui.avatarInicial='capuz';ui.corInicial='rosa';
 ui.corInicialManual=true;return avatarInicio('capuz');}
function avataresInicioHtml(){
 var atual=avatarAtualInicio();
 return '<div class="ini-avatars" role="group" '+
  'aria-label="Escolha seu avatar e sua cor">'+
  AVATARES_INICIO.map(function(av){
   var sel=av.id===atual.id;
   return '<button type="button" class="ini-avatar ini-avatar-'+av.id+
    (sel?' selected':'')+'" data-action="escolher-avatar" data-avatar="'+
    av.id+'" style="--cor:'+av.hex+'" aria-pressed="'+sel+
    '" aria-label="Avatar '+esc(av.nome)+', cor '+esc(av.corNome)+'">'+
    av.arte+
    '<span class="ini-avatar-label"><i></i>'+esc(av.nome)+
    '</span></button>';}).join('')+'</div>';}
function resumoInicioHtml(){
 var nome=ui.nomeDigitado!=null?ui.nomeDigitado:myName();
 var av=avatarAtualInicio();
 return '<div class="ini-summary" id="ini-summary" style="--sel:'+av.hex+
  '"><span class="ini-dot"></span><span id="ini-summary-text">'+
  esc(String(nome||'').trim()||'Você')+' · '+esc(av.nome)+
  '</span></div>';}
function atualizarResumoInicio(){
 var el=document.getElementById('ini-summary-text');if(!el)return;
 var av=avatarAtualInicio();
 var nome=ui.nomeDigitado!=null?ui.nomeDigitado:myName();
 el.textContent=(String(nome||'').trim()||'Você')+' · '+av.nome;
 document.getElementById('ini-summary').style.setProperty('--sel',av.hex);}
function logoInicioHtml(){
 if(global.ODIN_LOGO)
  return '<div class="ini-logo-azul" role="img" aria-label="ODIN" '+
   'style="--logo:url('+global.ODIN_LOGO+')"></div>';
 return '<div class="ini-logo-texto" role="img" aria-label="ODIN">ODIN</div>';}
function manualVideoHtml(){
 return '<div class="ini-row">'+
  '<button type="button" class="ini-btn ini-small ini-manual" '+
  'data-action="ver-manual"><svg viewBox="0 0 24 24" fill="none" '+
  'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" '+
  'stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 '+
  '6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z"/><path d="M4 19.5A2.5 2.5 0 0 0 '+
  '6.5 22H20v-5"/></svg>Ver manual</button>'+
  '<button type="button" class="ini-btn ini-small ini-video" '+
  'data-action="ver-video"><svg viewBox="0 0 24 24" fill="currentColor" '+
  'aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" '+
  'stroke="currentColor" stroke-width="2.2"/><path d="M10 8.2v7.6L16.5 12Z"/></svg>'+
  'Ver vídeo explicativo</button></div>';}
/* v87: tela inicial da previa aprovada — fundo de montanhas enviado
   por Eduardo, logo azul menor, nickname, nove avatares animados
   cada um na sua cor, fonte Norse. Sem cartas flutuantes no fundo.
   v88: previa do corvo — fundo mais claro, sem elementos nas
   bordas, botoes azul pastel, nickname azul e corvo no nickname. */
function inicioHtml(acoes){
 var nome=ui.nomeDigitado!=null?ui.nomeDigitado:myName();
 return '<main class="tela inicio inicio-nova-tela">'+
  logoInicioHtml()+
  '<section class="ini-panel" aria-label="Apelido, avatar e cor">'+
  '<h1 class="ini-h1">Digite seu <span>apelido</span></h1>'+
  '<div class="ini-nickname-wrap">'+
  '<i class="ini-corvo-nickname" aria-hidden="true"></i>'+
  '<input id="nome" class="ini-nickname" type="text" '+
  'autocomplete="nickname" maxlength="30" aria-label="Seu apelido" '+
  'placeholder="Seu apelido" value="'+esc(nome)+'">'+'</div>'+
  '<p id="aviso-nome" class="aviso-nome ini-aviso-nome'+
  (nomePreenchido(nome)?' oculta':'')+
  '">Preencha seu nome para entrar</p>'+
  resumoInicioHtml()+avataresInicioHtml()+'</section>'+
  '<nav class="ini-actions" aria-label="Ações">'+acoes+'</nav>'+
  '<footer class="ini-version ini-rodape">'+
  '<span class="ini-arquetipos">os personagens do jogo são inspirados '+
  'em nove arquétipos da sociedade viking</span>'+
  '<strong class="ini-versao-numero">versão '+VERSAO_ATUAL+
  '</strong></footer></main>';}
function renderHome(){removerPopupFimPreservado();
 marcarTelaInicio(true);marcarTelaMesa(false);cancelarProximaMaoAutomatica();
 var salva=savedGame();
 var entrarAberto=ui.inicioAberto==='entrar';
 /* Criar e Continuar diretos; Entrar abre codigo+QR ao lado, mesma linha/altura (v97) */
 $app.innerHTML=inicioHtml(
  (salva?'<button type="button" class="ini-btn ini-continuar" '+
   'data-action="continuar-salva">Continuar partida salva</button>':'')+
  '<button type="button" class="ini-btn ini-create" data-action="criar"'+
  attrsExigeNome()+(ui.criandoSala?' disabled':'')+'>'+
  (ui.criandoSala?'Criando…':'Criar uma sala')+'</button>'+
  '<section class="inicio-bloco'+(entrarAberto?' aberto':'')+'">'+
  '<div class="ini-entrar-linha'+
  (entrarAberto&&codigoCompleto(ui.codigoDigitado)?' pronto':'')+
  '" id="ini-entrar-linha">'+
  '<button type="button" class="ini-btn ini-enter" data-action="'+
  (entrarAberto?'entrar-com-codigo':'inicio-entrar')+'"'+attrsExigeNome()+
  ' aria-expanded="'+entrarAberto+'">Entrar numa sala</button>'+
  (entrarAberto?
   '<input id="codigo" class="ini-codigo-ao-lado" type="text" '+
   'inputmode="text" autocomplete="off" autocapitalize="characters" '+
   'maxlength="3" aria-label="Código da sala, 3 letras" '+
   'placeholder="ABC" value="'+esc(ui.codigoDigitado||'')+'">'+
   '<button type="button" class="ini-btn ini-qr ini-qr-icone" '+
   'data-action="ler-qr"'+attrsExigeNome()+
   ' aria-label="Ler QR Code" title="Ler QR Code">'+
   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '+
   'stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" '+
   'height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" '+
   'rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>'+
   '<path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z"/>'+
   '</svg></button>':'')+
  '</div></section>'+manualVideoHtml());
 ligarCamposInicio();atualizarBotoesNome();}
function renderInviteLanding(){removerPopupFimPreservado();
 marcarTelaInicio(true);marcarTelaMesa(false);
 $app.innerHTML=inicioHtml(
  '<button type="button" class="ini-btn ini-enter" '+
  'data-action="aceitar-convite"'+attrsExigeNome()+'>Entrar na sala</button>'+
  manualVideoHtml());
 ligarCamposInicio();atualizarBotoesNome();}
/* v104: sobe a tela inicial so enquanto o campo do codigo
   esta focado e o teclado cobre ele; ao sair do campo volta
   pro lugar. Recalcula no foco, em tempos curtos depois dele
   (o teclado do iPhone abre animado e a area visivel muda
   durante a abertura) e a cada mudanca da area visivel, pra
   nao depender do empurrao intermitente do navegador. */
var timersTecladoCodigo=[];
function telaInicioEl(){
 return document.querySelector('.tela.inicio-nova-tela');}
function deslocamentoAtualInicio(tela){
 if(!tela||!window.getComputedStyle)return 0;
 var tr=window.getComputedStyle(tela).transform;
 if(!tr||tr==='none')return 0;
 var m=tr.match(/matrix\(([^)]+)\)/);
 if(m)return Number(m[1].split(',')[5])||0;
 m=tr.match(/matrix3d\(([^)]+)\)/);
 if(m)return Number(m[1].split(',')[13])||0;
 return 0;}
function limparDeslocamentoCodigo(){
 timersTecladoCodigo.forEach(function(t){clearTimeout(t);});
 timersTecladoCodigo=[];
 var tela=telaInicioEl();
 if(tela)tela.style.removeProperty('--ini-teclado-deslocamento');
 document.body.classList.remove('codigo-teclado-aberto');}
function ajustarCodigoAcimaTeclado(){
 var campo=document.getElementById('codigo'),tela=telaInicioEl();
 if(!campo||!tela||document.activeElement!==campo)return;
 var vv=window.visualViewport;
 var baseVisivel=vv?(vv.offsetTop||0)+vv.height:window.innerHeight;
 var r=campo.getBoundingClientRect();
 var desloc=deslocamentoTecladoCodigo(r.top,r.bottom,baseVisivel,
  deslocamentoAtualInicio(tela));
 tela.style.setProperty('--ini-teclado-deslocamento',desloc+'px');
 document.body.classList.toggle('codigo-teclado-aberto',desloc<0);}
function agendarAjusteCodigoTeclado(){
 timersTecladoCodigo.forEach(function(t){clearTimeout(t);});
 timersTecladoCodigo=[0,60,180,360,650].map(function(ms){
  return setTimeout(ajustarCodigoAcimaTeclado,ms);});}
function focarCodigo(campo){
 if(!campo)return;
 try{campo.focus({preventScroll:true});}
 catch(e){campo.focus();}
 agendarAjusteCodigoTeclado();}
function ligarCamposInicio(){
 var nome=document.getElementById('nome');
 if(nome)nome.addEventListener('input',function(){
  ui.nomeDigitado=nome.value;atualizarBotoesNome();
  atualizarResumoInicio();});
 var codigo=document.getElementById('codigo');
 if(codigo)codigo.addEventListener('input',function(){
  codigo.value=codigo.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);
  ui.codigoDigitado=codigo.value;atualizarBotaoEntrarCodigo();});
  codigo.addEventListener('keydown',function(ev){
   if(ev.key!=='Enter')return;ev.preventDefault();
   var btn=document.querySelector('[data-action="entrar-com-codigo"]');
   if(btn)btn.click();});}
function aceitarConviteTela(){
 if(!nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName())){
  avisarFaltaNome();return;}
 if(ui.pendingInvite)acceptInvite(ui.pendingInvite);}
function limiteTexto(l){return l==='1mao'?'Apenas uma rodada':l+' pontos';}
/* v95: descricao muda com a selecao (previa v6 aprovada);
   padrao ao entrar e Apenas uma rodada, limite em vermelho */
function explicacaoLimiteHtml(limite){
 if(limite==='1mao')
  return '<p class="sala-explicacao">'+
   '<span class="sala-explicacao-linha">Vocês vão jogar '+
   '<b>apenas uma rodada</b>.</span>'+
   '<span class="sala-explicacao-linha sala-explicacao-ouro">'+
   'Ganha quem tiver menos pontos.</span></p>';
 return '<p class="sala-explicacao">'+
  '<span class="sala-explicacao-linha">Cada carta que sobra pra você '+
  'no final da rodada é <b>um ponto negativo</b>.</span>'+
  '<span class="sala-explicacao-linha">Quando alguém do time chegar no '+
  '<b class="sala-limite-vermelho">limite de '+limite+' pontos</b>, '+
  'a rodada acaba.</span>'+
  '<span class="sala-explicacao-linha sala-explicacao-ouro">'+
  'Ganha quem tiver menos pontos.</span></p>';}
function renderLobby(){removerPopupFimPreservado();
 limparDeslocamentoCodigo();
 /* v93/v95: pagina de criar sala (previa v6) — mesmo fundo claro,
    fonte Norse e cores da paleta da tela inicial. So visual e
    texto: codigo, QR, jogadores, sair, limite e comecar iguais. */
 marcarTelaInicio(true);marcarTelaMesa(false);cancelarEmpurraoHome();
 cancelarProximaMaoAutomatica();
 ui.cartasHome=null;
 var v=ui.view;if(!v)return renderHome();
 var desconectado=v.players.some(function(p){return !p.connected;});
 var pode=v.players.length>=2&&!desconectado;
 var titulo=ehSalaTeste()?'Sala <span>teste</span>'
  :(ui.peer&&ui.peer.souAnfitriao&&ui.peer.souAnfitriao()
   ?'Sala <span>criada</span>':'Sala');
 $app.innerHTML='<main class="tela sala sala-nova-tela">'+
  '<div class="sala-topo">'+logoInicioHtml()+
  '<span class="sala-topo-acoes">'+
  '<span id="status-bolinha" class="status-bolinha oculta"></span>'+
  '<button type="button" class="sala-sair" data-action="sair">Sair</button>'+
  '</span></div>'+
  '<h1 class="sala-titulo">'+titulo+'</h1>'+
  '<section class="sala-caixa sala-nova-caixa">'+inviteBlockHtml()+
  '<div class="limite-linha"><span class="sala-rotulo">A partida vai até</span>'+
  '<div class="limites" role="group" aria-label="Limite da partida">'+
  LIMITES.map(function(l){
   return '<button type="button" class="limite'+
    (l==='1mao'?' limite-uma':'')+
    (v.limit===l?' atual':'')+'" data-action="limite" data-limite="'+l+
    '" aria-pressed="'+(v.limit===l)+'">'+limiteTexto(l)+'</button>';
  }).join('')+'</div></div>'+
  explicacaoLimiteHtml(v.limit)+
  '<button type="button" class="sala-comecar" data-action="comecar"'+
  (pode?'':' disabled')+'>Começar</button>'+
  '</section><footer class="ini-version sala-versao">versão '+
  VERSAO_ATUAL+'</footer></main>';
 if(ui.qrAberto)showQr(inviteQrText());
 atualizarBolinhaStatus();}
/* v103: bolinha com o avatar escolhido pela pessoa, aro na cor
   dela (previa aprovada): primeiro o avatar, depois o icone
   de quantidade que ja existia */
function avatarBolinhaHtml(p,classe){
 var av=avatarDoJogador(p),info=playerColorInfo(p.color);
 return '<span class="'+classe+' ini-avatar-'+av.id+
  '" style="--cor:'+info.hex+'" aria-hidden="true">'+
  av.arte.replace('<span class="ini-check">✓</span>','')+'</span>';}
function contagensHtml(v){
 /* só oponentes: avatar + leque + número, borda e número na
    cor da pessoa; tocar mostra só o nome */
 var oponentes=v.players.filter(function(p){return p.id!==v.youId;});
 return '<div class="contagens'+(oponentes.length>=4?' muitos':'')+'">'+oponentes
  .map(function(p){
  var vez=v.phase==='playing'&&v.currentId===p.id;
  var info=playerColorInfo(p.color);
  /* v64: nome bem pequeno embaixo da contagem, escondido;
     so aparece ao clicar e recolhe sozinho (quem-contagem) */
  return '<span class="contagem-item" '+
   'style="--cor:'+info.hex+';--cor-texto:'+info.texto+'">'+
   '<button type="button" class="contagem-conjunto'+
   (p.connected?'':' fora')+'" '+
   'data-action="quem-contagem" data-id="'+p.id+'" '+
   'aria-label="'+esc(p.name)+': '+p.handCount+' cartas">'+
   avatarBolinhaHtml(p,'contagem-avatar')+
   '<span class="contagem'+(vez?' vez':'')+
   '" data-contagem="'+p.id+'">'+
   '<span class="contagem-leque" aria-hidden="true"><i></i><i></i><i></i></span>'+
   '<strong>'+p.handCount+'</strong></span></button>'+
   '<span class="contagem-nome" aria-hidden="true">'+esc(p.name)+'</span></span>';
 }).join('')+'</div>';}
function selecaoCartas(v){
 if(!v.you)return [];
 return v.you.hand.filter(function(c){
  return ui.selecionadas.indexOf(c.uid)>=0;});}
function selecaoValida(v){
 if(!v.you||v.phase!=='playing'||v.pending||
    v.currentId!==v.youId)return false;
 var cards=selecaoCartas(v);
 return cards.length===ui.selecionadas.length&&
  jogadaValida({active:v.active},{hand:v.you.hand},cards);}
/* v47: carta em voo fica oculta no fundo ate pousar, mesmo
   se a tela redesenhar durante a animacao (entrada da mao:
   o fundo nao tem cartas previas; jogada: some da mao) */
var cartasOcultasAnimacao={},timersOcultasAnimacao={};
function revelarCartaAnimacao(uid){
 delete cartasOcultasAnimacao[uid];
 if(timersOcultasAnimacao[uid]){clearTimeout(timersOcultasAnimacao[uid]);
  delete timersOcultasAnimacao[uid];}
 if(typeof document!=='undefined')
  document.querySelectorAll('[data-uid="'+uid+'"]').forEach(function(el){
   el.style.visibility='';});}
function ocultarCartaAnimacao(uid,ms){
 if(!uid)return;cartasOcultasAnimacao[uid]=Date.now()+(ms||900);
 if(timersOcultasAnimacao[uid])clearTimeout(timersOcultasAnimacao[uid]);
 timersOcultasAnimacao[uid]=setTimeout(function(){
  revelarCartaAnimacao(uid);},(ms||900)+80);
 if(typeof document!=='undefined')
  document.querySelectorAll('[data-uid="'+uid+'"]').forEach(function(el){
   el.style.visibility='hidden';});}
function estiloOcultaAnimacao(uid){
 if(cartasOcultasAnimacao[uid]&&cartasOcultasAnimacao[uid]>Date.now())
  return ';visibility:hidden';
 return '';}
var sacodeChave='',sacodeInicio=0;
/* v81: pouso fluido da minha jogada (posicao real ao soltar).
   v84: na superacao, as cartas superadas nao reaparecem em
   nenhum momento da sobreposicao: so a jogada nova fica na
   mesa, pros dois. A escolha das superadas so aparece no
   fechamento, depois do pouso, e so pra quem vai pegar. */
var pousoMesa=null,coletaSobreChave='',coletaSobreInicio=0,coletaSobreTimer=null;
function coletaSobrepondo(v,seq){
 if(!v.pending||!v.lastEvent||v.lastEvent.kind!=='escolherCarta')return false;
 var chave=seq+'@'+v.youId;
 if(chave!==coletaSobreChave){coletaSobreChave=chave;coletaSobreInicio=Date.now();}
 return Date.now()-coletaSobreInicio<950;}
function prepararColetaSobre(v){
 if(!v||typeof document==='undefined')return;
 var seq=ui.state?ui.state.seq:0;
 if(!coletaSobrepondo(v,seq))return;
 if(coletaSobreTimer)return;
 var chave=coletaSobreChave;
 coletaSobreTimer=setTimeout(function(){coletaSobreTimer=null;
  if(ui.view&&coletaSobreChave===chave)renderMesa();},970);}

/* v95: fim de rodada da previa aprovada — dentro do circulo
   exatamente o avatar escolhido no inicio, nome pequenininho
   embaixo na cor da pessoa; vencedor com trofeu e confetes,
   perdedores com polegar pra baixo; pontos negativos e
   barrinha ate o limite escolhido */
function avatarDoJogador(p){
 var av=avatarInicio(p&&p.avatar);if(av)return av;
 for(var i=0;i<AVATARES_INICIO.length;i++)
  if(AVATARES_INICIO[i].cor===(p&&p.color))return AVATARES_INICIO[i];
 return avatarInicio('capuz');}
function confetesHtml(){
 var cores=['#f5c400','#ec2f8f','#1565c0','#0b7a43','#ef6c00','#e5392e'];
 var out='';
 for(var i=0;i<18;i++)
  out+='<i style="left:'+(4+i*5.3)+'%;background:'+cores[i%6]+
   ';animation-delay:'+((i%9)*0.28).toFixed(2)+'s;animation-duration:'+
   (2.1+(i%6)*0.35).toFixed(2)+'s;--giro:'+(140+(i%4)*90)+'deg"></i>';
 return '<span class="fim-confetes" aria-hidden="true">'+out+'</span>';}
var FIM_TROFEU_SVG='<svg class="fim-trofeu" viewBox="0 0 48 48" '+
 'aria-hidden="true"><path d="M14 5h20v7c0 7-4.5 12-10 12S14 19 14 12z" '+
 'fill="#f5c400" stroke="#a87400" stroke-width="2"/>'+
 '<path d="M14 8H7c0 7 3.5 11 9 12M34 8h7c0 7-3.5 11-9 12" fill="none" '+
 'stroke="#c99700" stroke-width="3.4" stroke-linecap="round"/>'+
 '<path d="M24 24v7M16 38h16M19 31h10l2 7H17z" fill="#f5c400" '+
 'stroke="#a87400" stroke-width="2" stroke-linejoin="round"/>'+
 '<path d="M24 9l1.7 3.6 3.9.5-2.9 2.7.8 3.9L24 18.1l-3.5 1.6.8-3.9'+
 '-2.9-2.7 3.9-.5z" fill="#fff3c4"/></svg>';
var FIM_POLEGAR_SVG='<svg class="fim-polegar" viewBox="0 0 48 48" '+
 'aria-hidden="true"><rect x="5" y="6" width="9" height="17" rx="3" '+
 'fill="#3B94BE" stroke="#06384a" stroke-width="2"/>'+
 '<path d="M14 9h13c3 0 5 2 5 5v4h6c2.4 0 4 1.6 4 4l-1.2 8.2C40.3 33.4 '+
 '37.8 36 34.6 36H25l-1.8 6.2c-.5 1.7-2.2 2.8-4 2.8-2.4 0-4.2-2-4-4.4'+
 'L16 30V9z" fill="#f2c29b" stroke="#06384a" stroke-width="2" '+
 'stroke-linejoin="round"/><path d="M32 18v13M25 18v13" stroke="#c98d5f" '+
 'stroke-width="2" stroke-linecap="round"/></svg>';
/* v112: bomba antiga redonda de ferro com pavio aceso
   depois da linha vermelha do limite: chegou ali,
   estourou e a partida acaba pra todos (Eduardo nao
   gostou da dinamite: tem que dar ideia de bomba) */
var FIM_BOMBA_SVG='<svg class="fim-bomba" viewBox="0 0 48 48" '+
 'aria-hidden="true"><path d="M24 11c1-5 5-7 9-6" fill="none" '+
 'stroke="#b07a3f" stroke-width="2.6" stroke-linecap="round"/>' +
 '<path class="fim-bomba-faisca" d="M36 0l1.6 3.8L41.5 5l-3.9 1.6L36 10.5'+
 'l-1.6-3.9L30.5 5l3.9-1.2z" fill="#f5c400" stroke="#ef6c00" '+
 'stroke-width="1.2" stroke-linejoin="round"/>' +
 '<rect x="18.5" y="9" width="11" height="7" rx="2" fill="#546e7a" '+
 'stroke="#263238" stroke-width="2"/>' +
 '<circle cx="24" cy="30" r="16" fill="#22303c" stroke="#0d1b24" '+
 'stroke-width="2"/>' +
 '<ellipse cx="17.5" cy="23.5" rx="6" ry="3.6" '+
 'transform="rotate(-32 17.5 23.5)" fill="#7fa3b5" opacity=".85"/>' +
 '<circle cx="15" cy="21" r="1.7" fill="#fff" opacity=".9"/>' +
 '<path d="M10 36c4 4 9 6 14 6s10-2 14-6" fill="none" '+
 'stroke="#3d5666" stroke-width="2.4" stroke-linecap="round"/></svg>';
function fimAvataresHtml(v,vencedores){
 /* v106: vencedores null = placar durante a partida, mesmo
    modelo do popup sem trofeu/confetes/polegar de ninguem */
 var neutro=!vencedores;
 return '<div class="fim-avatares'+(v.players.length>3?' muitos':'')+'">'+
  v.players.map(function(p){
   var av=avatarDoJogador(p),info=playerColorInfo(p.color);
   var venceu=!neutro&&vencedores.indexOf(p.id)>=0;
   return '<div class="fim-avatar ini-avatar ini-avatar-'+av.id+' '+
    (neutro?'neutro':(venceu?'vencedor':'perdedor'))+
    '" style="--cor:'+info.hex+'">'+
    (neutro?'':(venceu?confetesHtml()+FIM_TROFEU_SVG:FIM_POLEGAR_SVG))+
    av.arte.replace('<span class="ini-check">✓</span>','')+
    '<span class="fim-nome" style="color:'+info.texto+'">'+
    esc(p.name)+'</span></div>';}).join('')+'</div>';}
function fimLinhasHtml(v,ultima){
 var limite=typeof v.limit==='number'?v.limit:null;
 return v.players.map(function(p,i){
  var info=playerColorInfo(p.color);
  var nesta=ultima&&ultima.points?ultima.points[p.id]:0;
  var total=p.score+(p.score===1?' ponto negativo':' pontos negativos');
  var barra='';
  if(limite){
   var pct=Math.min(100,Math.round(p.score/limite*100));
   /* v112: posicao no momento (menos pontos = primeiro;
      empate divide a posicao) em etiqueta "1o LUGAR"
      apontando pra pontinha da barrinha (o º pequeno e
      levantado, pra nao ler 10/20), e bomba antiga
      depois da linha vermelha do limite. Vale pro
      placar e pro fim, que usam esta mesma funcao. */
   var posicao=1+v.players.filter(function(q){
    return q.score<p.score;}).length;
   barra='<div class="fim-barra" role="img" aria-label="'+esc(p.name)+
    ': '+posicao+'\u00ba lugar, '+p.score+' de '+limite+
    ' pontos negativos">'+
    '<span class="fim-barra-preenche" style="width:'+pct+'%"></span>'+
    '<span class="fim-barra-posicao pos-'+Math.min(posicao,4)+
    '" style="left:max(40px,min(calc(100% - 40px),'+pct+'%))">'+
    posicao+'<sup>\u00ba</sup> lugar</span>'+
    '<span class="fim-barra-limite"></span>'+FIM_BOMBA_SVG+'</div>'+
    '<div class="fim-barra-numero"><span>'+p.score+' de '+limite+
    '</span><span class="chegando">Limite: '+limite+'</span></div>';}
  return '<div class="fim-linha" style="--i:'+i+';--cor:'+info.hex+
   ';--cor-clara:'+clarear(info.hex,.45)+'">'+
   '<div class="fim-linha-topo"><span class="fim-linha-nome" '+
   'style="color:'+info.texto+'">'+esc(p.name)+'</span>'+
   '<span class="fim-linha-rodada">+'+nesta+' nesta rodada</span>'+
   '<strong class="fim-linha-total">'+total+'</strong></div>'+
   barra+'</div>';}).join('');}
function mesaHtml(v){
 var dono=v.active?jogadorDaView(v,v.active.ownerId):null;
 var minhaVez=v.phase==='playing'&&v.currentId===v.youId;
 var atual=jogadorDaView(v,v.currentId);
 var seq=ui.state?ui.state.seq:0;
 var entra=''; /* v44: entrada da mesa e por clones animados
    (esquerda->mesa do oponente), sem classe no leque inteiro */
 /* v77/v79: a minha carta ja foi arrastada ate a mesa; ao
    pousar, ela so da uma leve sacudida, sem repetir mao->mesa.
    A sacudida tem janela propria de 450ms: no anfitriao/teste,
    onPeerChange redesenha e doAction redesenha de novo na mesma
    hora; a segunda tela nao pode apagar a animacao antes de ela
    aparecer. O atraso negativo mantem a fase se redesenhar. */
 var evMesa=v.lastEvent||{};
 var chaveSacode=seq+'@'+v.youId;
 var podeSacudir=!!(v.active&&evMesa.actorId===v.youId&&
  ['jogou','jogouPegou','escolherCarta','fimMao','fimPartida']
   .indexOf(evMesa.kind)>=0);
 if(podeSacudir&&chaveSacode!==sacodeChave){
  sacodeChave=chaveSacode;sacodeInicio=Date.now();}
 var decorridoSacode=Date.now()-sacodeInicio;
 var sacode=podeSacudir&&chaveSacode===sacodeChave&&
  decorridoSacode<800?' sacode':'';
 var atrasoPouso=(pousoMesa&&Date.now()-pousoMesa.ts<3000)?320:0;
 var estiloSacode=sacode?
  ' style="animation-delay:'+(atrasoPouso-decorridoSacode)+'ms"':'';
 var centro='';
 var fimVisivel=(v.phase==='handEnd'||v.phase==='matchEnd')&&
  ui.celebracaoFimVisivelChave===chaveCelebracaoFim(v);
 if(v.active&&!fimVisivel){
  var cartasCentro=ordenadasDesc(v.active.cards);
  var nCentro=cartasCentro.length;
  var angCentro=nCentro>1?Math.min(5,36/(nCentro-1)):0;
  centro='<div class="centro-jogada'+entra+sacode+'" data-seq="'+seq+'"'+estiloSacode+'>'+
   '<div class="rotulo-dono">'+nomeDeHtml(dono)+'</div>'+
   '<div class="leque centro-leque">'+cartasCentro.map(function(c,i){
    return cartaHtml(c,{classe:'centro-carta',attrs:'data-uid="'+c.uid+'"',
     estilo:'--i:'+i+';--n:'+nCentro+';--ang:'+angCentro+'deg'+estiloOcultaAnimacao(c.uid)});
    }).join('')+
   '</div></div>';
 }
 /* centro vazio fica vazio: sem verso, sem retângulo */
 var podePassar=minhaVez&&!v.pending&&!!v.active;
 /* v107: monte de descarte nao abre nem resgata carta; ele
    so e um dos dois lugares de passar a vez (o outro e o
    botao PASSAR A VEZ). Fora da vez, continua intocavel. */
 var descarte='<div class="descarte'+(podePassar?' pode-passar-monte':'')+'"'+
  (podePassar?' data-action="passar-vez" role="button" '+
   'aria-label="Passar a vez tocando no monte de descarte"'
   :' role="img" aria-label="Monte de descarte"')+'>'+
  '<span class="descarte-pilha" aria-hidden="true">'+
  cartaHtml(null,{classe:'descarte-carta d1'})+
  cartaHtml(null,{classe:'descarte-carta d2'})+
  cartaHtml(null,{classe:'descarte-carta d3'})+'</span>'+
  '</div>';
 var avisoPassar='';
 var pendente='';
 var sobrepondo=coletaSobrepondo(v,seq);
 /* v84: superadas fora da tela (nem atras, nem esmaecidas):
    durante o pouso so a jogada nova aparece, pros dois; as
    opcoes so nascem no fechamento e so pra quem pega. Quem
    nao pega nunca ve as superadas de novo. */
 if(v.pending&&v.pending.playerId===v.youId&&!sobrepondo){
  var quem=jogadorDaView(v,v.pending.playerId);
  pendente='<div class="pendente minha-coleta'+(v.lastEvent&&v.lastEvent.kind==='escolherCarta'&&Date.now()-coletaSobreInicio<1600?' surge':'')+'">'+
   '<div class="rotulo-dono pendente-dono">'+nomeDeHtml(quem)+'</div>'+
   '<div class="leque pendente-leque">'+
   ordenadasDesc(v.pending.cards).map(function(c,i){
    return cartaHtml(c,{classe:'pendente-carta tocavel',
     attrs:'data-uid="'+c.uid+'" data-action="pegar-carta" data-pendente-uid="'+c.uid+
      '" role="button" aria-label="Pegar '+c.value+' '+c.color+'"',
     estilo:'--i:'+i+';--n:'+v.pending.cards.length+estiloOcultaAnimacao(c.uid)});
   }).join('')+'</div>'+
   '<div class="rotulo-coleta">ESCOLHA 1 CARTA PRA PEGAR</div>'+
   '</div>';}
 var fim='';
 /* v78: primeiro todo mundo ve, com tempo, as cartas que
    fecharam a rodada; so depois elas saem e entra a
    comemoracao com os personagens (sem repetir as cartas
    inteiras) e o placar animado */
 if(fimVisivel){
  var vencedor=jogadorDaView(v,v.handWinnerId);
  var ultima=v.history[v.history.length-1];
  var vencedores=v.phase==='matchEnd'?v.matchWinnerIds.slice()
   :(v.handWinnerId?[v.handWinnerId]:[]);
  function nomeDourado(p){
   return '<span class="fim-vencedor-dourado">'+esc(p?p.name:'?')+'</span>';}
  var titulo=v.phase==='matchEnd'
   ?v.matchWinnerIds.map(function(id){
      return nomeDourado(jogadorDaView(v,id));}).join(' e ')+
     (v.matchWinnerIds.length>1?' vencem a partida!':' venceu a partida!')
   :nomeDourado(vencedor)+' ganhou a rodada!';
  var placarLiberado=v.phase!=='handEnd'||
   ui.placarFimLiberadoChave===chaveCelebracaoFim(v);
  /* v107: placar final entra animado uma vez so; redesenhos
     seguintes (liberar botao, presenca, sincronizacao) nao
     reiniciam a animacao, pra nao piscar/recarregar */
  var chaveFim=chaveCelebracaoFim(v);
  var entraPlacar=ui.placarFimAnimadoChave!==chaveFim;
  if(entraPlacar)ui.placarFimAnimadoChave=chaveFim;
  /* v108: o popup ja aberto mora fora da mesa (ver
     sincronizarPopupFimPreservado); redesenho da mesa nao
     gera outro igual por baixo dele, pra nao piscar */
  var popupPreservado=popupFimPreservadoEl();
  if(popupPreservado&&
     popupPreservado.getAttribute('data-fim-chave')===chaveFim&&
     ui.popupFimAssinatura===assinaturaPopupFim(v))fim='';
  else fim='<section class="fim-caixa celebracao'+
   (v.players.length>3?' muitos-jogadores':'')+
   (entraPlacar?' entra-uma-vez':'')+
   '" data-fim-chave="'+chaveFim+'"><h2>'+titulo+'</h2>'+
   fimAvataresHtml(v,vencedores)+
   '<h3 class="fim-placar-titulo">Placar</h3>'+
   (typeof v.limit==='number'
    ?'<p class="fim-limite-legenda">O primeiro que chegar em '+v.limit+
     ' pontos negativos encerra a partida para todos.</p>':'')+
   '<div class="fim-linhas">'+fimLinhasHtml(v,ultima)+'</div>'+
   (v.phase==='handEnd'
    ?'<button type="button" class="botao grande criar" '+
     'data-action="proxima-mao"'+(placarLiberado?'':' disabled')+
     '>Próxima rodada</button>'
    :'<button type="button" class="botao grande criar" '+
     'data-action="nova-partida">Nova partida</button>')+'</section>';}
 var sel=selecaoCartas(v);
 var mao=v.you?v.you.hand:[];
 var coletando=!!(v.pending&&v.pending.playerId===v.youId&&!sobrepondo);
 var maoTravada=v.phase==='handEnd'||v.phase==='matchEnd';
 var maoHtml='<div class="mao-area'+(coletando?' coletando':'')+(maoTravada?' mao-travada':'')+'"'+(maoTravada?' aria-disabled="true"':'')+'>'+
  '<div class="mao" id="mao">'+mao.map(function(c,i){
   var on=ui.selecionadas.indexOf(c.uid)>=0;
   return cartaHtml(c,{classe:'mao-carta'+(on?' selecionada':''),
    attrs:'data-uid="'+c.uid+'" data-indice="'+i+'" role="button" aria-pressed="'+on+
     '" aria-label="'+c.value+' '+c.color+'"',
    estilo:'--i:'+i+';--n:'+mao.length+estiloOcultaAnimacao(c.uid)});}).join('')+'</div>'+
  '</div>';
 /* v38: topo so visual na diagramacao do Pipoca (tamanhos,
    lugares e forma de la, cores do Odin): bolinha, logo,
    Rodada em dentinho abaixo do cabecalho, dia/noite,
    Convite, Placar; linha da vez com oponentes e PASSAR
    A VEZ no canto direito. Funcoes as mesmas de antes. */
 var noite=fundoAtual()==='noite';
 return '<main class="tela mesa">'+
  '<header class="cabecalho">'+circuloTesteHtml()+
  '<span id="status-bolinha" class="status-bolinha oculta"></span>'+
  logoHtml()+
  '<span class="rodada-info fonte-norse-super-bold">Rodada '+v.hand+'</span>'+
  '<button type="button" class="cabecalho-botao tema-botao '+
   (noite?'arte-sol':'arte-lua')+'" '+
   'data-action="alternar-fundo-topo" aria-label="'+
   (noite?'Modo dia':'Modo noite')+'">'+(noite?'☀':'☾')+'</button>'+
  '<button type="button" class="cabecalho-botao fonte-norse-super-bold botao-convite" '+
   'data-action="convite">Convite</button>'+
  '<button type="button" class="cabecalho-botao fonte-norse-super-bold botao-placar" '+
   'data-action="placar">Placar</button></header>'+
  '<div class="linha-vez">'+
  '<div class="vez-linha'+(minhaVez?' minha':'')+'">'+
  (v.phase==='playing'
   ?(v.pending
     ?(v.pending.playerId===v.youId?'Sua vez':'Vez de '+
       nomeDeHtml(jogadorDaView(v,v.pending.playerId)))
     :(minhaVez?'Sua vez':'Vez de '+nomeDeHtml(atual)))
   :'')+'</div>'+
  contagensHtml(v)+
  '<button type="button" '+
   'class="pilula passar-vez fonte-norse-super-bold'+(podePassar?' pode':'')+'" '+
   'data-action="passar-vez" aria-label="PASSAR A VEZ"'+(podePassar?'':' disabled')+
   '>PASSAR A VEZ</button></div>'+
   '<section class="centro'+(v.pending&&v.pending.playerId===v.youId&&!sobrepondo?' com-coleta':'')+'">'+descarte+
   '<div class="mesa-sombras" id="mesa-sombras" aria-hidden="true"></div>'+
   centro+pendente+avisoPassar+fim+'</section>'+
  maoHtml+'</main>';}
function cancelarProximaMaoAutomatica(){
 clearTimeout(ui.proximaMaoTimer);
 ui.proximaMaoTimer=null;ui.proximaMaoChave=null;}
function chaveCelebracaoFim(v){
 return v.phase+'@'+v.hand+'@'+(ui.state?ui.state.seq:0);}
/* v108: popup de fim preservado de verdade. Na v107 ele so
   nao reanimava, mas continuava sendo destruido e recriado a
   cada redesenho da mesa (liberar o botao aos 6s, presenca,
   sincronizacao): avatares/confetes/fundo repintavam e a tela
   piscava segundos depois do fim. Agora, ao aparecer, o
   popup sai da mesa e mora direto no body (ele ja e fixo e
   centrado na tela, z-index 55 abaixo de modal/aviso/manual);
   redesenho nenhum da mesa o toca. So sai quando a fase muda,
   quando o conteudo muda (assinatura: jogadores/cor/avatar/
   pontos/vencedores/limite) ou ao sair pra inicial/sala.
   Liberar a proxima rodada so habilita o botao no lugar. */
function popupFimPreservadoEl(){
 return document.querySelector(
  'body>.fim-caixa.celebracao[data-fim-chave]');}
function removerPopupFimPreservado(){
 var popup=popupFimPreservadoEl();if(popup)popup.remove();
 ui.popupFimAssinatura=null;}
function assinaturaPopupFim(v){
 var ultima=v.history&&v.history[v.history.length-1];
 return [chaveCelebracaoFim(v),v.limit,v.handWinnerId||'',
  (v.matchWinnerIds||[]).join(','),
  v.players.map(function(p){return [p.id,p.name,p.color,
   p.avatar||'',p.score,
   ultima&&ultima.points?ultima.points[p.id]:0].join(':');
  }).join('|')].join('@');}
function atualizarBotaoPopupFim(popup,v){
 if(!popup||!v)return;
 var botao=popup.querySelector('[data-action="proxima-mao"]');
 if(botao)botao.disabled=v.phase==='handEnd'&&
  ui.placarFimLiberadoChave!==chaveCelebracaoFim(v);}
function liberarProximaRodada(chave){
 ui.placarFimLiberadoChave=chave;
 var popup=popupFimPreservadoEl();
 if(popup&&popup.getAttribute('data-fim-chave')===chave){
  atualizarBotaoPopupFim(popup,ui.view);return;}
 renderMesa();}
function sincronizarPopupFimPreservado(v){
 var popup=popupFimPreservadoEl();
 var visivel=!!(v&&(v.phase==='handEnd'||v.phase==='matchEnd')&&
  ui.celebracaoFimVisivelChave===chaveCelebracaoFim(v));
 if(!visivel){removerPopupFimPreservado();return;}
 var chave=chaveCelebracaoFim(v);
 if(popup&&popup.getAttribute('data-fim-chave')===chave&&
    ui.popupFimAssinatura===assinaturaPopupFim(v)){
  atualizarBotaoPopupFim(popup,v);return;}
 var novo=$app.querySelector(
  '.centro .fim-caixa.celebracao[data-fim-chave]');
 if(popup)popup.remove();
 if(novo&&novo.getAttribute('data-fim-chave')===chave){
  document.body.appendChild(novo);
  ui.popupFimAssinatura=assinaturaPopupFim(v);
  atualizarBotaoPopupFim(novo,v);}
 else ui.popupFimAssinatura=null;}
function prepararCelebracaoFim(v){
 if(!v||(v.phase!=='handEnd'&&v.phase!=='matchEnd')){
  clearTimeout(ui.celebracaoFimTimer);ui.celebracaoFimTimer=null;
  clearTimeout(ui.placarFimTimer);ui.placarFimTimer=null;
  ui.celebracaoFimChave=null;ui.celebracaoFimVisivelChave=null;
  ui.placarFimLiberadoChave=null;ui.placarFimAnimadoChave=null;
  removerPopupFimPreservado();return;}
 var chave=chaveCelebracaoFim(v);
 if(ui.celebracaoFimVisivelChave===chave){
  /* placar fica tempo suficiente pra todo mundo ver antes
     de liberar a proxima mao (botao e automatico) */
  if(v.phase==='handEnd'&&ui.placarFimLiberadoChave!==chave&&
     !ui.placarFimTimer){
   ui.placarFimTimer=setTimeout(function(){
    ui.placarFimTimer=null;
    if(!ui.view||chaveCelebracaoFim(ui.view)!==chave)return;
    liberarProximaRodada(chave);},6000);}
  return;}
 if(ui.celebracaoFimChave===chave&&ui.celebracaoFimTimer)return;
 clearTimeout(ui.celebracaoFimTimer);
 clearTimeout(ui.placarFimTimer);ui.placarFimTimer=null;
 ui.placarFimLiberadoChave=null;
 ui.celebracaoFimChave=chave;
 ui.celebracaoFimTimer=setTimeout(function(){
  ui.celebracaoFimTimer=null;
  if(!ui.view||chaveCelebracaoFim(ui.view)!==chave)return;
  ui.celebracaoFimVisivelChave=chave;renderMesa();},4500);}
/* v80: fim da rodada nunca avanca sozinho; so o toque em
   Proxima rodada chama nextHand */
/* v45: posicao original sem o transform do arrasto/selecao,
   pra animacao sair da mao/coleta de verdade, nao de perto
   do destino onde o dedo ja estava */
function posicaoOriginal(el){
 var r=el.getBoundingClientRect(),dx=0,dy=0;
 try{var cs=getComputedStyle(el);
  if(cs.transform&&cs.transform!=='none'){
   var m=cs.transform.match(/matrix\(([^)]+)\)/);
   if(m){var p=m[1].split(',');dx+=parseFloat(p[4])||0;dy+=parseFloat(p[5])||0;}}
  if(cs.translate&&cs.translate!=='none'){
   var t=cs.translate.split(/\s+/);
   dx+=parseFloat(t[0])||0;dy+=parseFloat(t[1])||0;}
 }catch(e){}
 return {left:r.left-dx,top:r.top-dy,width:r.width,height:r.height};}
var descarteAnimadoSeq=-1,entraAnimadoSeq=-1;
function capturarDescarte(v){
 var ev=v&&v.lastEvent,seq=ui.state?ui.state.seq:0;
 var chaveDesc=seq+'@'+(v?v.youId:'');
 if(!ev||!ev.descartadas||!ev.descartadas.length||chaveDesc===descarteAnimadoSeq)
  return null;
 var fontes=[];
 ev.descartadas.forEach(function(uid){
  var el=document.querySelector('.pendente-carta[data-uid="'+uid+'"],'+
   '.centro-carta[data-uid="'+uid+'"]');
  if(!el)return;var r=posicaoOriginal(el),img=el.querySelector('img');
  fontes.push({left:r.left,top:r.top,width:r.width,height:r.height,
   src:img?img.src:''});});
 if(!fontes.length)return null;
 descarteAnimadoSeq=chaveDesc;return fontes;}
function animarDescarte(fontes){
 if(!fontes||!fontes.length)return;
 var pilha=document.querySelector('.descarte-pilha');
 if(!pilha)return;var alvo=pilha.getBoundingClientRect();
 fontes.forEach(function(f,i){
  vooClone(f,alvo,{virar:true,atraso:i*90,dur:680,arco:20,
   giro:9,sumir:true});});}
/* v44 animacoes suaves de todas as acoes: nada aparece do
   nada. Captura posicoes antes de redesenhar e anima clones:
   oponente esquerda->mesa (uma a uma, leve arco),
   coleta escolhida -> mao (ou -> contagem do oponente),
   restantes virando -> descarte, pendente vindo do centro,
   mao fechando o espaco deslizando, nova mao distribuindo. */
var ultimoSeqAnimado=-1,ultimaOrdemMao='',seqSurgeVisto=-1;
/* v83: maior seq ja animado por quem esta vendo; redesenho,
   snapshot repetido ou seq antigo nao reexecuta a entrada */
var maiorSeqAnimadoPorJogador={};
function movimentoReduzido(){try{return window.matchMedia&&
 window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}}
function capturarTela(){
 var cap={mao:{},centro:{},pendente:{}};
 if(typeof document==='undefined')return cap;
 function guardar(sel,mapa){
  document.querySelectorAll(sel).forEach(function(el){
   var uid=el.getAttribute('data-uid')||
    el.getAttribute('data-pendente-uid');if(!uid)return;
   var r=posicaoOriginal(el),img=el.querySelector('img');
   mapa[uid]={left:r.left,top:r.top,width:r.width,
    height:r.height,src:img?img.src:''};});}
 guardar('#mao .mao-carta',cap.mao);
 guardar('.centro-carta',cap.centro);
 guardar('.pendente-carta',cap.pendente);
 return cap;}
function vooClone(f,alvo,op){
 op=op||{};if(!f||!alvo||movimentoReduzido())return;
 var r=alvo.getBoundingClientRect?alvo.getBoundingClientRect():alvo;
 var el=document.createElement('div');el.className='voo-carta';
 el.setAttribute('aria-hidden','true');
 el.style.left=f.left+'px';el.style.top=f.top+'px';
 el.style.width=f.width+'px';el.style.height=f.height+'px';
 var frente=document.createElement('img');frente.src=f.src;frente.alt='';
 frente.className='voo-frente';el.appendChild(frente);
 if(op.virar){var verso=document.createElement('img');
  verso.src=cartaSrc(null);verso.alt='';verso.className='voo-verso';
  el.appendChild(verso);}
 document.body.appendChild(el);
 var dx=(r.left+r.width/2)-(f.left+f.width/2);
 var dy=(r.top+r.height/2)-(f.top+f.height/2);
 var esc=op.escala!=null?op.escala:
  Math.max(.2,Math.min(1.6,r.width/Math.max(1,f.width)));
 var arco=op.arco||0,dur=op.dur||600,atraso=op.atraso||0;
 var uidAlvo=alvo.getAttribute?alvo.getAttribute('data-uid'):null;
 if(alvo.style&&!op.naoEsconder){
  if(uidAlvo)ocultarCartaAnimacao(uidAlvo,dur+atraso);
  else alvo.style.visibility='hidden';}
 var anim=el.animate([
  {transform:'translate(0,0) scale(1) rotate(0deg)',opacity:1},
  {transform:'translate('+(dx/2)+'px,'+(dy/2-arco)+'px) scale('+
   ((1+esc)/2)+') rotate('+(op.giro||0)/2+'deg)',opacity:1,offset:.55},
  {transform:'translate('+dx+'px,'+dy+'px) scale('+esc+
   ') rotate('+(op.giro||0)+'deg)',opacity:op.sumir?0:1}],
  {duration:dur,delay:atraso,easing:'cubic-bezier(.22,1,.36,1)',
   fill:'backwards'});
 if(op.virar)requestAnimationFrame(function(){
  el.classList.add('virando');});
 function fim(){el.remove();
  if(uidAlvo&&!op.naoEsconder)revelarCartaAnimacao(uidAlvo);
  else if(alvo.style)alvo.style.visibility='';}
 if(anim&&anim.finished)anim.finished.then(fim).catch(fim);
 else setTimeout(fim,dur+atraso+50);}
function animarTransicoes(antes,v,seq){
 if(movimentoReduzido())return;
 var ev=v.lastEvent||{},chaveAnim=seq+'@'+v.youId;
 var maiorSeqAnimado=maiorSeqAnimadoPorJogador[v.youId];
 var novoSeq=maiorSeqAnimado==null||seq>maiorSeqAnimado;
 var ordem=v.you?v.you.hand.map(function(c){return c.uid;}).join(','):'';
 var ordemMudou=ordem!==ultimaOrdemMao;
 if(novoSeq)maiorSeqAnimadoPorJogador[v.youId]=seq;
 ultimoSeqAnimado=chaveAnim;seqSurgeVisto=seq;ultimaOrdemMao=ordem;
 if(!novoSeq&&!ordemMudou)return;
 var jogou=['jogou','jogouPegou','escolherCarta','fimMao',
  'fimPartida'].indexOf(ev.kind)>=0;
 /* v77 mesa: oponente vem da esquerda, uma a uma; a minha
    jogada nao voa de novo (eu ja arrastei ate la), so sacode */
 if(novoSeq&&jogou&&v.active&&ev.actorId!==v.youId){
  pousoMesa=null; /* v83: so as cartas do oponente entram */
  ordenadasDesc(v.active.cards).forEach(function(c,i){
   var alvo=document.querySelector('.centro-carta[data-uid="'+c.uid+'"]');
   if(!alvo)return;var r=alvo.getBoundingClientRect();
   var fonte={left:-r.width-10,top:r.top,width:r.width,
    height:r.height,src:cartaSrc(c)};
   vooClone(fonte,alvo,{atraso:i*90,arco:26,dur:620});});}
 /* v81: minha carta nao some nem repete: ela mesma desliza
    da posicao real em que soltei ate o pouso na mesa (FLIP,
    sempre visivel), e a leve sacudida vem logo depois */
 if(novoSeq&&jogou&&v.active&&ev.actorId===v.youId&&pousoMesa&&
    Date.now()-pousoMesa.ts<3000){
  var cartasPouso=ordenadasDesc(v.active.cards);
  cartasPouso.forEach(function(c,i){
   var f=pousoMesa.rects[c.uid];if(!f)return;
   var alvo=document.querySelector('.centro-carta[data-uid="'+c.uid+'"]');
   if(!alvo||!alvo.animate)return;var r=alvo.getBoundingClientRect();
   var dx=(f.left+f.width/2)-(r.left+r.width/2);
   var dy=(f.top+f.height/2)-(r.top+r.height/2);
   var esc=f.width/Math.max(1,r.width);
   var angFinal=(i-(cartasPouso.length-1)/2)*
    (cartasPouso.length>1?Math.min(5,36/(cartasPouso.length-1)):0);
   alvo.animate([
    {transform:'translate('+dx+'px,'+dy+'px) scale('+esc+') rotate(0deg)'},
    {transform:'translate(0,0) scale(1) rotate('+angFinal+'deg)'}],
    {duration:320,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});});
  pousoMesa=null;}
 /* v84: opcoes da minha escolha so surgem no fechamento
    (surge), sem voo das superadas; se quem escolhe e o
    oponente, elas nem entram na tela */
 if(novoSeq&&ev.kind==='escolherCarta'&&v.pending&&
    v.pending.playerId===v.youId&&!coletaSobrepondo(v,seq))
  v.pending.cards.forEach(function(c,i){
   var alvo=document.querySelector(
    '.pendente-carta[data-uid="'+c.uid+'"]');
   if(alvo&&antes.centro[c.uid])
    vooClone(antes.centro[c.uid],alvo,{atraso:i*60,dur:520});});
 /* escolhida vem pra mao; do oponente, voa pra contagem dele */
 if(novoSeq&&(ev.kind==='pegou'||ev.kind==='jogouPegou')&&ev.pegou){
  var fonteP=antes.pendente[ev.pegou]||antes.centro[ev.pegou];
  if(fonteP){
   if(ev.actorId===v.youId){
    var alvoM=document.querySelector('#mao [data-uid="'+ev.pegou+'"]');
    if(alvoM)vooClone(fonteP,alvoM,{dur:600,arco:18});}
   else{var cont=document.querySelector(
     '[data-contagem="'+ev.actorId+'"]');
    if(cont)vooClone(fonteP,cont,{dur:600,arco:18,sumir:true,naoEsconder:true});}}}
 /* v48 nova mao: cartas vem de fora da tela (esquerda),
    uma a uma, nunca de uma pilha no centro da mesa */
 if(novoSeq&&(ev.kind==='novaMao'||ev.kind==='sorteio')&&v.you)
  v.you.hand.forEach(function(c,i){
   var alvo=document.querySelector('#mao [data-uid="'+c.uid+'"]');
   if(!alvo)return;var r=alvo.getBoundingClientRect();
   vooClone({left:-r.width-10,
    top:r.top,width:r.width,height:r.height,
    src:cartaSrc(c)},alvo,{atraso:i*70,dur:560,arco:14});});
 /* mao fecha/abre espaco deslizando (FLIP das que ficaram) */
 if(v.you&&!(novoSeq&&(ev.kind==='novaMao'||ev.kind==='sorteio')))
  v.you.hand.forEach(function(c){
   var f=antes.mao[c.uid];if(!f)return;
   if((ev.kind==='pegou'||ev.kind==='jogouPegou')&&
      ev.pegou===c.uid&&novoSeq)return;
   var alvo=document.querySelector('#mao [data-uid="'+c.uid+'"]');
   if(!alvo)return;var r=alvo.getBoundingClientRect();
   if(Math.abs(r.left-f.left)>2||Math.abs(r.top-f.top)>2)
    vooClone(f,alvo,{dur:480});});}
function renderMesa(){limparDeslocamentoCodigo();marcarTelaInicio(false);marcarTelaMesa(true);cancelarEmpurraoHome();
 ui.cartasHome=null;var v=ui.view;if(!v)return renderHome();
 var voo=capturarDescarte(v);var antes=capturarTela();
 var seqAnim=ui.state?ui.state.seq:0;
 prepararCelebracaoFim(v);prepararColetaSobre(v);
 $app.innerHTML=mesaHtml(v);sincronizarPopupFimPreservado(v);
 atualizarBolinhaStatus();ligarMao();ligarPendente();
 animarTransicoes(antes,v,seqAnim);
 animarDescarte(voo);
}
function aplicarEscala(){
 var largura=window.innerWidth||393,altura=window.innerHeight||852;
 var tipo=tipoAparelhoTela(Math.min(screen.width||largura,screen.height||altura),
  'ontouchstart' in window,navigator.userAgent,navigator.maxTouchPoints);
 var focado=document.activeElement;
 var digitando=!!(focado&&focado.matches&&
  focado.matches('input,textarea'))||
  document.body.classList.contains('teclado-aberto');
 var tipoOrientacao=window.screen&&window.screen.orientation&&
  window.screen.orientation.type;
 var virar=deveVirarAparelho(tipo,largura,altura,tipoOrientacao,
  digitando)&&tipo==='celular';
 document.body.classList.toggle('virar',!!virar);
 var esc2=escalaTela(Math.min(largura,900),altura);
 document.documentElement.style.setProperty('--esc',esc2);}
function render(){
 aplicarEscala();
 if(ui.pendingInvite&&!ui.role)return renderInviteLanding();
 if(!ui.view)return renderHome();
 if(ui.view.phase==='lobby')return renderLobby();
 return renderMesa();}
/* v94: menu do logo da previa aprovada — fonte/cores padrao
   das outras telas, logo azul, sem fundo da mesa dia/noite,
   Como jogar abre o manual, Sair da sala e fechar so no X
   do canto superior direito (sem botao Fechar) */
function openMenuLogo(){
 var v=ui.view;
 var cores=v&&v.players?'<div class="menu-cores">'+v.players.map(function(p){
  /* v103: avatar + bolinha da cor + nome (previa aprovada);
     a bolinha da propria cor continua tocavel pra trocar */
  return '<span class="menu-cor">'+avatarBolinhaHtml(p,'menu-avatar')+
   colorDotHtml(p,v)+nomeDeHtml(p,true)+'</span>';
 }).join('')+'</div>':'';
 openModal('<button type="button" class="menu-logo-fechar" '+
  'data-action="fechar-modal" aria-label="Fechar">×</button>'+
  logoInicioHtml()+cores+
  '<button type="button" class="menu-logo-btn menu-logo-manual" '+
  'data-action="ver-manual">Como jogar</button>'+
  (ui.role?'<button type="button" class="menu-logo-btn menu-logo-sair" '+
  'data-action="sair">Sair da sala</button>':''),
  'menu-logo');}
function openPlacar(){
 /* v106: botao Placar reflete exatamente o modelo do popup
    de fim de rodada/partida: avatares escolhidos com nome,
    Placar dourado, legenda do limite, linhas com +nesta
    rodada, total em pontos negativos e barrinha ate o
    limite. Durante a partida ninguem e vencedor/perdedor
    (sem trofeu, confetes nem polegar) e o +nesta rodada e
    o da ultima rodada fechada (0 antes da primeira). */
 var v=ui.view;if(!v)return;
 var ultima=v.history[v.history.length-1];
 openModal('<section class="fim-caixa celebracao placar-modelo entra-uma-vez'+
  (v.players.length>3?' muitos-jogadores':'')+'">'+
  fimAvataresHtml(v,null)+
  '<h3 class="fim-placar-titulo">Placar</h3>'+
  (typeof v.limit==='number'
   ?'<p class="fim-limite-legenda">O primeiro que chegar em '+v.limit+
    ' pontos negativos encerra a partida para todos.</p>':'')+
  '<div class="fim-linhas">'+fimLinhasHtml(v,ultima)+'</div>'+
  '<button type="button" class="botao fantasma" '+
  'data-action="fechar-modal">Fechar</button></section>',
  'placar');}
/* v92: manual do PDF recriado em telas dentro do botao Ver
   manual (sem PDF): fonte padrao Norse em todo o manual, logo
   Odin onde estava o nome, cores do Odin e cartas reais. */
var manualPagina=0;
function manualCartaReal(cor,valor,classe){
 return '<img class="manual-carta-real '+(classe||'')+'" src="'+
  esc(cartaSrc({color:cor,value:valor})||'')+'" alt="Carta real '+
  cor+' '+valor+'" draggable="false">';}
function manualLogoHtml(classe){
 if(global.ODIN_LOGO)
  return '<span class="'+classe+'" role="img" aria-label="ODIN" '+
   'style="--logo:url('+global.ODIN_LOGO+')"></span>';
 return '<span class="'+classe+' manual-logo-texto" role="img" '+
  'aria-label="ODIN">ODIN</span>';}
function manualOndasHtml(){
 return '<div class="manual-ondas" aria-hidden="true">'+
  '<svg viewBox="0 0 430 90" preserveAspectRatio="none">'+
  '<path d="M0 28 C70 8 130 42 205 28 C285 13 350 40 430 22 L430 90 L0 90Z" fill="#c4e4f3"/>'+
  '<path d="M0 48 C80 28 145 62 225 46 C305 30 365 58 430 42 L430 90 L0 90Z" fill="#92d2eb"/>'+
  '<path d="M0 68 C90 50 160 82 245 66 C325 52 380 76 430 62 L430 90 L0 90Z" fill="#3B94BE"/>'+
  '</svg></div>';}
function manualPaginasHtml(){
 return '<section class="manual-pagina ativa">'+
  '<p class="manual-kicker">Guia de regras</p>'+
  manualLogoHtml('manual-logo-img')+
  '<p class="manual-tag">Livre-se das suas cartas antes de todo mundo.</p>'+
  '<div class="manual-hero-cartas">'+
  manualCartaReal('azul',9,'grande inclina-e')+
  manualCartaReal('verde',4,'grande')+
  manualCartaReal('laranja',2,'grande inclina-d')+'</div>'+
  '<p class="manual-meta">54 cartas · 6 cores · números de 1 a 9</p>'+
  '<div class="manual-caixa"><h2>Objetivo</h2><p>Esvazie a mão primeiro. '+
  'Cada carta que sobra vale ponto, e ponto aqui é ruim: '+
  '<b>vence quem terminar com menos.</b></p></div>'+
  '<div class="manual-caixa"><h2>Preparação</h2><ol>'+
  '<li>Embaralhe as 54 cartas.</li>'+
  '<li>Dê 9 cartas fechadas a cada pessoa. Cada um olha só as suas.</li>'+
  '<li>Sorteiem quem começa. A vez passa pela esquerda, em sentido horário.</li>'+
  '</ol></div>'+
  '<div class="manual-nota"><b>Só duas pessoas?</b> Tirem duas cores '+
  'inteiras do baralho antes de embaralhar. A partida fica mais rápida '+
  'e disputada.</div>'+manualOndasHtml()+'</section>'+
 '<section class="manual-pagina">'+
  '<h1 class="manual-titulo">Como jogar</h1>'+
  '<p class="manual-intro">A partida tem várias <b>rodadas</b>. '+
  'Quem abre a rodada coloca <b>uma única carta</b> aberta no centro. '+
  'Depois, na sua vez, você escolhe: jogar ou passar.</p>'+
  '<div class="manual-caixa"><h2>Jogar cartas</h2>'+
  '<p>A sua jogada precisa cumprir três condições:</p><ol>'+
  '<li><b>Valor maior</b> que o da mesa. Se há um 3, jogue 4 ou mais.</li>'+
  '<li><b>Mesma quantidade</b> de cartas da mesa, ou <b>uma a mais</b>.</li>'+
  '<li>Com duas ou mais cartas, todas da <b>mesma cor</b> ou do '+
  '<b>mesmo número</b>.</li></ol></div>'+
  '<div class="manual-caixa"><h2>Quanto vale um conjunto</h2>'+
  '<p>Junte os números para formar o maior valor possível.</p>'+
  '<div class="manual-exemplo"><div class="manual-exemplo-linha">'+
  manualCartaReal('azul',2,'pequena')+manualCartaReal('azul',8,'pequena')+
  '<span class="manual-seta">→</span>'+
  manualCartaReal('azul',8,'pequena')+manualCartaReal('azul',2,'pequena')+
  '</div><b class="manual-exemplo-valor">82</b></div>'+
  '<div class="manual-exemplo"><div class="manual-exemplo-linha">'+
  manualCartaReal('azul',2,'pequena')+manualCartaReal('azul',9,'pequena')+
  manualCartaReal('azul',4,'pequena')+
  '<span class="manual-seta">→</span>'+
  manualCartaReal('azul',9,'pequena')+manualCartaReal('azul',4,'pequena')+
  manualCartaReal('azul',2,'pequena')+
  '</div><b class="manual-exemplo-valor">942</b></div>'+
  '<div class="manual-exemplo"><div class="manual-exemplo-linha">'+
  manualCartaReal('laranja',5,'pequena')+manualCartaReal('verde',5,'pequena')+
  '<span class="manual-exemplo-nota">cores diferentes, mesmo número</span>'+
  '</div><b class="manual-exemplo-valor">55</b></div></div>'+
  '<div class="manual-nota"><b>Exemplo de quantidade:</b> com duas cartas '+
  'na mesa, você pode jogar duas de valor maior ou três. Uma só ou '+
  'quatro, não — <b>exceto para bater</b>: se as quatro forem todas as '+
  'cartas da sua mão, todas da mesma cor ou do mesmo número, você pode '+
  'jogar todas de uma vez, fora da escalada.</div>'+manualOndasHtml()+'</section>'+
 '<section class="manual-pagina">'+
  '<div class="manual-caixa"><h2>Depois de jogar, pegue uma carta</h2>'+
  '<p>Você sempre leva para a mão uma carta da jogada que acabou de '+
  'superar:</p><ul><li>Se era <b>uma carta</b>, ela é sua.</li>'+
  '<li>Se era <b>um conjunto</b>, escolha uma e descarte as outras.</li>'+
  '</ul></div>'+
  '<div class="manual-caixa"><h2>Passar</h2><p>Não pode ou não quer '+
  'jogar? Passe a vez. Você continua na rodada e pode jogar normalmente '+
  'quando chegar a sua vez de novo.</p></div>'+
  '<div class="manual-caixa"><h2>Quando todos passam</h2><p>Se todos '+
  'passarem e a vez voltar para quem fez a última jogada, as cartas do '+
  'centro vão para o descarte, e cada um fica com a mão que tem. Quem '+
  'fez essa última jogada abre de novo, com uma única carta.</p></div>'+
  '<div class="manual-caixa"><h2>Fim da rodada</h2><p>A rodada termina '+
  'na hora em que alguém fica sem cartas. Isso acontece de dois '+
  'jeitos:</p><ul>'+
  '<li><b>Última jogada:</b> você joga e a mão fica vazia. Nesse caso, '+
  'não pega carta do centro.</li>'+
  '<li><b>Tudo de uma vez (bater):</b> se todas as cartas da sua mão '+
  'forem da mesma cor ou do mesmo número, você pode baixar todas juntas '+
  'de uma vez — ao abrir a rodada ou sobre a jogada da mesa, fora da '+
  'escalada. É o único momento fora da escalada.</li></ul></div>'+manualOndasHtml()+'</section>'+
 '<section class="manual-pagina">'+
  '<h1 class="manual-titulo">Pontos e vitória</h1>'+
  '<div class="manual-caixa"><h2>Contagem</h2><p>Ao fim de cada rodada, '+
  'some <b>1 ponto por carta</b> que sobrou com você, não importa o '+
  'número dela. Anotem os totais.</p></div>'+
  '<div class="manual-caixa"><h2>Nova rodada</h2><p>Juntem e embaralhem '+
  'tudo, e deem 9 cartas a cada um. Começa quem está à esquerda de quem '+
  'começou a rodada anterior.</p></div>'+
  '<div class="manual-caixa"><h2>Fim da partida</h2><p>O primeiro que '+
  'chegar ao limite combinado encerra a partida para todos, e vence '+
  'quem tem menos pontos. No empate, a vitória é dividida.</p>'+
  '<div class="manual-chips">'+
  '<div class="manual-chip"><b>Apenas uma rodada</b><span>relâmpago</span></div>'+
  '<div class="manual-chip"><b>10</b><span>curta</span></div>'+
  '<div class="manual-chip quente"><b>15</b><span>primeira partida</span></div>'+
  '<div class="manual-chip"><b>20</b><span>longa</span></div>'+
  '</div></div>'+
  '<div class="manual-nota"><h2>Resumo da sua vez</h2><ol>'+
  '<li>Jogue um valor maior, com a mesma quantidade de cartas ou uma a '+
  'mais, <b>ou</b> passe.</li>'+
  '<li>Se jogou, pegue uma carta da jogada anterior.</li>'+
  '<li>Ficou sem cartas? A rodada acabou.</li></ol></div>'+
  '<p class="manual-credito">Guia não oficial, para uso pessoal. '+
  manualLogoHtml('manual-logo-mini')+
  ' é um jogo de Gary Kim, Hope S. Hwang e Yohan Goh, publicado pela '+
  'Helvetiq e, no Brasil, pela PaperGames. Regras oficiais: '+
  'papergames.com.br</p>'+manualOndasHtml()+'</section>';}
function mostrarPaginaManual(i){
 var overlay=document.getElementById('manual-overlay');if(!overlay)return;
 var paginas=overlay.querySelectorAll('.manual-pagina');
 manualPagina=Math.max(0,Math.min(paginas.length-1,i));
 paginas.forEach(function(p,j){
  p.classList.toggle('ativa',j===manualPagina);});
 overlay.querySelectorAll('.manual-pontos button').forEach(function(d,j){
  d.classList.toggle('ativo',j===manualPagina);});
 var contagem=document.getElementById('manual-contagem');
 if(contagem)contagem.textContent=(manualPagina+1)+'/'+paginas.length;
 var anterior=document.getElementById('manual-anterior');
 if(anterior)anterior.disabled=manualPagina===0;
 var proxima=document.getElementById('manual-proxima');
 if(proxima)proxima.textContent=
  manualPagina===paginas.length-1?'Entendi':'Próxima';
 var rolagem=document.getElementById('manual-paginas');
 if(rolagem)rolagem.scrollTop=0;}
function fecharManual(){
 var overlay=document.getElementById('manual-overlay');
 if(overlay)overlay.remove();}
function openManual(){
 fecharManual();
 var overlay=document.createElement('div');
 overlay.id='manual-overlay';overlay.className='manual-overlay';
 overlay.setAttribute('role','dialog');
 overlay.setAttribute('aria-modal','true');
 overlay.setAttribute('aria-label','Manual do Odin');
 var pontos='';
 for(var i=0;i<4;i++)
  pontos+='<button type="button" data-action="manual-pagina" data-pagina="'+
   i+'" aria-label="Ir para a tela '+(i+1)+' do manual"></button>';
 overlay.innerHTML='<div class="manual-shell">'+
  '<header class="manual-topo">'+
  '<button type="button" class="manual-fechar" data-action="manual-fechar" '+
  'aria-label="Fechar manual">×</button><strong>Manual</strong>'+
  '<span class="manual-contagem" id="manual-contagem">1/4</span></header>'+
  '<div class="manual-paginas" id="manual-paginas">'+
  manualPaginasHtml()+'</div>'+
  '<nav class="manual-nav" aria-label="Páginas do manual">'+
  '<button type="button" id="manual-anterior" data-action="manual-anterior">Anterior</button>'+
  '<div class="manual-pontos">'+pontos+'</div>'+
  '<button type="button" id="manual-proxima" data-action="manual-proxima">Próxima</button>'+
  '</nav></div>';
 document.body.appendChild(overlay);
 var rolagem=document.getElementById('manual-paginas'),toqueX=null;
 rolagem.addEventListener('touchstart',function(ev){
  toqueX=ev.changedTouches[0].clientX;},{passive:true});
 rolagem.addEventListener('touchend',function(ev){
  if(toqueX===null)return;
  var dx=ev.changedTouches[0].clientX-toqueX;
  if(Math.abs(dx)>55)mostrarPaginaManual(manualPagina+(dx<0?1:-1));
  toqueX=null;},{passive:true});
 mostrarPaginaManual(0);}
document.addEventListener('keydown',function(ev){
 if(!document.getElementById('manual-overlay'))return;
 if(ev.key==='Escape')fecharManual();
 else if(ev.key==='ArrowRight')mostrarPaginaManual(manualPagina+1);
 else if(ev.key==='ArrowLeft')mostrarPaginaManual(manualPagina-1);});
function openComoJogar(aba){
 aba=aba||'regras';
 var regras='<ul class="como-lista">'+
  '<li>54 cartas: 6 cores, números de 1 a 9. Cada pessoa recebe 9. Com 2 pessoas, o marrom escuro e o vermelho saem do baralho antes de embaralhar.</li>'+
  '<li>Quem abre a rodada joga <strong>uma carta</strong> no centro.</li>'+
  '<li>Na sua vez, jogue valor <strong>maior</strong> que o da mesa, com a <strong>mesma quantidade</strong> de cartas ou <strong>uma a mais</strong>. Com duas ou mais, todas da <strong>mesma cor</strong> ou do <strong>mesmo número</strong>.</li>'+
  '<li>O valor junta os números do maior para o menor: 2 e 8 valem <strong>82</strong>; 2, 9 e 4 valem <strong>942</strong>.</li>'+
  '<li>Depois de jogar, <strong>pegue uma carta</strong> da jogada que você superou; as outras vão para o descarte.</li>'+
  '<li>Não pode ou não quer? <strong>Passe</strong>. Você continua na rodada.</li>'+
  '<li>Se todos passarem, o centro vai para o descarte e quem fez a última jogada abre de novo.</li>'+
  '<li>A rodada acaba quando alguém fica sem cartas — jogando a última (sem pegar do centro) ou batendo com a mão inteira, se ela for toda da mesma cor ou do mesmo número: bater é o único momento fora da escalada, sem precisar mesma quantidade nem valor maior.</li>'+
  '<li>Cada carta que sobrou vale <strong>1 ponto</strong>, e ponto é ruim. A próxima rodada começa por quem está à esquerda de quem começou a anterior.</li>'+
  '<li>O primeiro que chegar no limite escolhido (apenas uma rodada, 10, 15 ou 20 pontos) encerra a partida para todos, e vence quem tiver <strong>menos</strong> pontos. Empate divide a vitória.</li></ul>';
 var mexer='<ul class="como-lista">'+
  '<li>Toque em cada carta para escolher o conjunto, mesmo fora da sua vez. Deslizar o dedo nao seleciona as outras.</li>'+
  '<li>Arraste o conjunto escolhido para a mesa e solte: jogou. Se não valer, ele volta com um aviso.</li>'+
  '<li>Segure uma ou mais cartas e arraste para qualquer lado: elas se juntam acima das outras e a linha dourada marca onde encaixam na mão; solte para encaixar. Arraste bem mais para cima, até aparecerem as silhuetas na mesa, e solte para jogar.</li>'+
  '<li>Quando superar um conjunto, toque na carta dele que você quer pegar — ou arraste para a posição que quiser na sua mão; as outras viram e vão para o monte de descarte, que não abre nem devolve carta.</li>'+
  '<li>Para passar a vez, toque em <strong>PASSAR A VEZ</strong> no canto superior direito ou no monte de descarte. Clicar em outro lugar não passa a vez.</li>'+
  '<li>O leque com número no topo é quantas cartas cada pessoa tem; toque nele para ver o nome dela.</li>'+
  '<li>Quando a rodada acaba, ela só continua quando alguém toca; toque em <strong>Próxima rodada</strong> quando quiser continuar.</li>'+
  '<li>Para testar sozinho, sem outro celular: em <strong>Entrar numa sala</strong>, digite o código <strong>XXX</strong>. Abre a sala teste com Jogador 1 e Jogador 2 neste aparelho; o círculo no canto superior esquerdo troca de jogador.</li>' +
  '<li>Toque no logo ODIN para o menu e nas bolinhas para trocar de cor.</li><li>O fundo da mesa tem modo dia e modo noite, conforme o aparelho; dá para trocar no botão de sol/lua no topo ou no menu do logo.</li></ul>';
 openModal('<h2>Como jogar</h2><div class="abas">'+
  '<button type="button" class="aba'+(aba==='regras'?' atual':'')+
  '" data-action="como-aba" data-aba="regras">Regras do jogo</button>'+
  '<button type="button" class="aba'+(aba==='mexer'?' atual':'')+
  '" data-action="como-aba" data-aba="mexer">Como mexer na tela</button></div>'+
  '<div class="como-corpo">'+(aba==='regras'?regras:mexer)+'</div>'+
  '<button type="button" class="botao fantasma" data-action="fechar-modal">Fechar</button>',
  'como');}
/* ---------------- Ações e gestos ---------------- */
function tocarCarta(i){
 var v=ui.view;if(!v||!v.you||v.phase==='handEnd'||v.phase==='matchEnd')return;
 var uid=v.you.hand[i]&&v.you.hand[i].uid;if(!uid)return;
 var pos=ui.selecionadas.indexOf(uid);
 if(pos>=0)ui.selecionadas.splice(pos,1);
 else ui.selecionadas.push(uid);
 /* alterna no proprio no, sem redesenhar: a carta sobe/desce
    com a animacao suave da transicao, sem o shift de uma vez */
 var el=document.querySelector('#mao [data-indice="'+i+'"]');
 if(el){var on=ui.selecionadas.indexOf(uid)>=0;
  el.classList.toggle('selecionada',on);
  el.setAttribute('aria-pressed',on);}
 else renderMesa();}
function motivoRecusa(v){
 if(!v)return 'Esse conjunto não vale agora.';
 if(v.pending)return v.pending.playerId===v.youId
  ?'Primeiro escolha uma carta da jogada anterior pra pegar.'
  :'Esperando a coleta da jogada anterior.';
 if(v.currentId!==v.youId)return 'Não é a sua vez.';
 var cards=selecaoCartas(v);
 if(ehBater({hand:v.you.hand},cards))
  return 'Essa jogada vale: é bater com a mão inteira.';
 if(v.active&&cards.length!==v.active.cards.length&&
    cards.length!==v.active.cards.length+1)
  return 'Mesma quantidade de cartas da mesa, ou uma a mais.';
 if(cards.length>1&&!mesmoGrupo(cards))
  return 'Com duas ou mais, todas da mesma cor ou do mesmo número.';
 if(v.active&&valorConjunto(cards)<=v.active.value)
  return 'Precisa valer mais que '+v.active.value+'.';
 if(!v.active&&cards.length>1)
  return 'Abrindo a rodada é uma carta só, ou a mão inteira.';
 return 'Esse conjunto não supera o da mesa.';}
function jogarSelecionadas(){
 var v=ui.view;if(!v||!selecaoValida(v))return false;
 /* v77: sem voo repetido da mao pra mesa; a carta arrastada
    pousa na mesa e da uma leve sacudida (classe sacode) */
 var idx=v.you.hand.map(function(c,i){return i;}).filter(function(i){return ui.selecionadas.indexOf(v.you.hand[i].uid)>=0;});ui.selecionadas=[];
 return doAction({type:'play',indices:idx});}
var arrasto=null,suprimirCliqueAte=0;
/* Mecanismo aprovado (previa mesa silhuetas v34, sem botao
   JOGAR): toque em cada carta seleciona e ela sobe dourada no
   lugar, com animacao suave; segurar e arrastar em qualquer
   direcao (uma carta so ou varias, mesma logica) junta o grupo
   acima da linha das de baixo sem cobrir (as de baixo fecham
   lado a lado), linha dourada no limiar entre cartas so na
   parte superior, soltar encaixa/reordena local; arrastar bem
   mais pra cima, alem do limiar da mesa, mostra as silhuetas
   proporcionais ao numero de cartas (sem circulo, sem
   pontilhado amarelo, sem invadir o descarte) e soltar joga;
   voltar o dedo apaga as silhuetas e volta o encaixe. */
function ligarMao(){
 var mao=document.getElementById('mao');if(!mao)return;
 function cartasMao(){return mao.querySelectorAll('.mao-carta');}
 function indiceDoToque(ev){
  var cartas=cartasMao();if(!cartas.length)return -1;
  var lefts=[],largura=0;
  Array.prototype.forEach.call(cartas,function(c){
   var r=c.getBoundingClientRect();lefts.push(r.left);
   largura=Math.max(largura,r.width);});
  return indiceCartaPorX(lefts,largura,ev.clientX);}
 function v0hand(i){return ui.view&&ui.view.you?ui.view.you.hand[i]:null;}
 function seguirDedo(a,dx,dy){
  var alvos=a.grupo;
  alvos.forEach(function(i){
   var c=mao.querySelector('[data-indice="'+i+'"]');
   if(c){c.style.transition='none';
    c.style.transform='translate('+dx+'px,'+dy+'px) scale(1.05)';
    c.style.zIndex=80;}});}
 var linha=document.createElement('div');
 linha.className='linha-encaixe';linha.setAttribute('aria-hidden','true');
 mao.appendChild(linha);
 function restoDe(a){var r=[];for(var j=0;j<cartasMao().length;j++)
  if(a.grupo.indexOf(j)<0)r.push(j);return r;}
 function esconderEncaixe(a){
  linha.classList.remove('visivel');
  restoDe(a).forEach(function(j){var c=cartasMao()[j];if(!c)return;
   c.classList.remove('abre-encaixe');
   var f=(a.fecha&&a.fecha[j])||0;
   c.style.transform=f?'translateX('+f+'px)':'';});}
 function mostrarEncaixe(a,pos){
  var cartas=cartasMao(),resto=restoDe(a),esc=a.altura/172,gap=38*esc;
  resto.forEach(function(j,k){var c=cartas[j];if(!c)return;
   c.classList.add('abre-encaixe');
   c.style.transform='translateX('+(((a.fecha&&a.fecha[j])||0)+
    (k<pos?-gap/2:gap/2))+'px)';});
  /* limiar exato entre uma carta e outra: borda esquerda da
     seguinte, da posicao final (sem medir no meio da animacao) */
  function esquerda(j,k){return cartas[j].offsetLeft+
   ((a.fecha&&a.fecha[j])||0)+(k<pos?-gap/2:gap/2);}
  var x;
  if(!resto.length)x=mao.offsetWidth/2;
  else if(pos<=0)x=esquerda(resto[0],0);
  else if(pos>=resto.length)
   x=esquerda(resto[resto.length-1],resto.length-1)+cartas[resto[0]].offsetWidth;
  else x=esquerda(resto[pos],pos);
  var ref=cartas[resto[0]]||cartas[0];if(!ref)return;
  linha.style.left=(x-4)+'px';linha.style.top=(ref.offsetTop-8)+'px';
  linha.style.height=(ref.offsetHeight+16)+'px';
  linha.classList.add('visivel');}
 function agrupar(a){
  var cartas=cartasMao(),sel=a.grupo,resto=restoDe(a);
  a.junta={};a.fecha={};
  if(sel.length>=2){
   var media=sel.reduce(function(x,y){return x+y;},0)/sel.length;
   var inicio=media-(sel.length-1)/2;
   sel.forEach(function(j,k){
    a.junta[j]=Math.round((inicio+k-j)*a.passo);});}
  /* cartas de baixo tambem fecham, sem espacamento */
  var inicioResto=(cartas.length-resto.length)/2;
  resto.forEach(function(j,k){
   var off=Math.round((inicioResto+k-j)*a.passo);
   a.fecha[j]=off;
   if(cartas[j])cartas[j].style.transform='translateX('+off+'px)';});}
 function indicePorXCentros(a,x){
  return indiceAlvoPorX(a.centros,x);}
 function alvoMesa(ligado,a){
  var sombras=document.getElementById('mesa-sombras');
  if(!sombras)return;
  if(!ligado){sombras.classList.remove('acesa');
   sombras.innerHTML='';return;}
  var n=a?a.grupo.length:1;
  if(sombras.classList.contains('acesa')&&
     sombras.children.length===n)return;
  /* silhuetas na quantidade selecionada, largura proporcional,
     cabendo sem invadir o descarte (direita) */
  /* v42: silhueta no mesmo tamanho da carta da mao */
  var larg=a?a.altura/2:108;
  var disp=Math.min(window.innerWidth-116,760);
  var passo=n>1?Math.min(62*(larg/108),
   Math.max(18,(disp-larg)/(n-1))):0;
  sombras.innerHTML='';
  for(var k=0;k<n;k++){
   var sh=document.createElement('span');
   sh.className='mesa-sombra';
   sh.style.width=larg+'px';sh.style.height=(larg*2)+'px';
   sh.style.marginLeft=k?(passo-larg)+'px':'0';
   sh.style.setProperty('--r',((k-(n-1)/2)*8)+'deg');
   sombras.appendChild(sh);}
  sombras.classList.add('acesa');}
 mao.addEventListener('contextmenu',function(ev){ev.preventDefault();});
 mao.addEventListener('pointerdown',function(ev){
  if(ui.view&&(ui.view.phase==='handEnd'||ui.view.phase==='matchEnd'))return;
  destravarAudioVez();
  var indice=indiceDoToque(ev);if(indice<0)return;
  ev.preventDefault();
  var cartas=cartasMao();
  var passo=cartas.length>1?
   Math.abs(cartas[1].getBoundingClientRect().left-
    cartas[0].getBoundingClientRect().left):40;
  var maoAtual=ui.view&&ui.view.you?ui.view.you.hand:[];
  var uidTocada=maoAtual[indice]&&maoAtual[indice].uid;
  var grupoSel=!!uidTocada&&ui.selecionadas.indexOf(uidTocada)>=0;
  var grupo=grupoSel?maoAtual.map(function(c,i){return i;})
   .filter(function(i){return ui.selecionadas.indexOf(maoAtual[i].uid)>=0;})
   :[indice];
  arrasto={indice:indice,grupo:grupo,grupoSel:grupoSel,
   ancora:indice,modo:null,x0:ev.clientX,y0:ev.clientY,
   mexeu:false,passo:Math.max(18,passo),juntou:false,
   altura:cartas[indice]?cartas[indice].offsetHeight:172,
   centros:Array.prototype.map.call(cartas,function(c){
    var r=c.getBoundingClientRect();return r.left+r.width/2;}),
   destino:grupo[0],pointerId:ev.pointerId};
  try{mao.setPointerCapture(ev.pointerId);}catch(e){}});
 mao.addEventListener('pointermove',function(ev){
  if(!arrasto||ev.pointerId!==arrasto.pointerId)return;
  var a=arrasto,dx=ev.clientX-a.x0,dy=ev.clientY-a.y0;
  if(Math.abs(dx)+Math.abs(dy)>8)a.mexeu=true;
  if(!a.mexeu)return;
  ev.preventDefault();
  if(!a.modo)a.modo=decidirModoArrasto(dx,dy,a.grupoSel,a.grupo.length);
  if(a.modo==='agrupar'){
   if(!a.juntou){a.juntou=true;agrupar(a);
    /* pegando carta nao selecionada, so ela move: as outras
       selecionadas descem (deslizar nao seleciona outras) */
    if(!a.grupoSel){ui.selecionadas=[];
     Array.prototype.forEach.call(cartasMao(),function(c){
      if(Number(c.getAttribute('data-indice'))!==a.indice)
       c.classList.remove('selecionada');});}
    a.grupo.forEach(function(j){var c=cartasMao()[j];
     if(c)c.classList.add('juntando');});
    setTimeout(function(){Array.prototype.forEach.call(cartasMao(),
     function(c){c.classList.remove('juntando');});},170);}
   /* forca subida: base acima do topo das de baixo, sem cobrir;
      passado o limiar da mesa, sem zona morta: as cartas voltam
      a acompanhar o dedo subindo ate as silhuetas */
   var esc=a.altura/172;
   var sobeMin=-(a.altura-(a.grupoSel?44*esc:0)+10);
   var sobe=Math.min(sobeMin,dy+sobeMin+105*esc);
   a.grupo.forEach(function(j){var c=cartasMao()[j];if(!c)return;
    c.classList.add('arrastando');c.style.transition='none';
    c.style.transform='translate('+(((a.junta&&a.junta[j])||0)+dx)+
     'px,'+sobe+'px)';c.style.zIndex=60;});
   /* mesa: alem do limiar mostra as silhuetas e some a linha de
      encaixe; voltar o dedo apaga e volta o encaixe na mao */
   a.mesa=naMesaArrasto(dy,a.altura);
   if(a.mesa){alvoMesa(true,a);esconderEncaixe(a);return;}
   alvoMesa(false);
   /* linha so ja na parte superior */
   var pos=Math.min(restoDe(a).length,
    posEncaixe(indicePorXCentros(a,ev.clientX),a.grupo));
   a.destino=pos;mostrarEncaixe(a,pos);return;}
  seguirDedo(a,dx,dy);});
 function soltar(ev){
  if(!arrasto||ev.pointerId!==arrasto.pointerId)return;
  var a=arrasto;arrasto=null;alvoMesa(false);
  suprimirCliqueAte=Date.now()+350;
  if(!a.mexeu){tocarCarta(a.indice);return;}
  var v=ui.view,dy=ev.clientY-a.y0;
  /* soltar rapido: o ultimo pointermove pode nao ter cruzado o
     limiar, entao a decisao mesa/encaixe usa a posicao do soltar */
  var soltouNaMesa=a.modo==='agrupar'&&naMesaArrasto(dy,a.altura);
  if(soltouNaMesa){
   if(!a.grupoSel){var cartaAncora=v0hand(a.indice);
    if(cartaAncora)ui.selecionadas=[cartaAncora.uid];}
   if(selecaoValida(v)){
    /* v81: guarda onde as cartas estavam ao soltar, pra elas
       deslizarem dali ate a mesa sem desaparecer */
    var rectsPouso={};
    a.grupo.forEach(function(j){var el=cartasMao()[j];
     var cartaP=v0hand(j);if(el&&cartaP){var rp=el.getBoundingClientRect();
      rectsPouso[cartaP.uid]={left:rp.left,top:rp.top,
       width:rp.width,height:rp.height};}});
    pousoMesa={rects:rectsPouso,ts:Date.now()};
    jogarSelecionadas();return;}
   avisoJogo(motivoRecusa(v));
   renderMesa();return;}
  if(a.modo==='agrupar'&&v&&v.you){
   var uidsA=v.you.hand.map(function(c){return c.uid;});
   var movA=a.grupo.map(function(i){return uidsA[i];});
   var restoA=uidsA.filter(function(u,i){return a.grupo.indexOf(i)<0;});
   var posA=Math.max(0,Math.min(restoA.length,a.destino));
   movA.forEach(function(u,k){restoA.splice(posA+k,0,u);});
   ui.selecionadas=[]; /* limpa apos encaixe: nada fica levantado */
   if(restoA.join()!==uidsA.join())
    doAction({type:'reorder',uids:restoA});
   else renderMesa();
   return;}
  renderMesa();}
 mao.addEventListener('pointerup',soltar);
 mao.addEventListener('pointercancel',function(){
  arrasto=null;alvoMesa(false);renderMesa();});}
/* Jogada superada a direita: arrastar UMA carta dela pra posicao
   que quiser na mao (marca dourada de insercao); o resto vai pro
   descarte. Toque simples continua pegando, no fim da mao. */
function ligarPendente(){
 var cartas=document.querySelectorAll('[data-pendente-uid]');
 Array.prototype.forEach.call(cartas,function(el){
  var arr=null;
  el.addEventListener('pointerdown',function(ev){
   if(Date.now()<=suprimirCliqueAte)return;
   destravarAudioVez();ev.preventDefault();
   arr={uid:el.getAttribute('data-pendente-uid'),
    x0:ev.clientX,y0:ev.clientY,mexeu:false,indice:-1,
    pointerId:ev.pointerId};
   try{el.setPointerCapture(ev.pointerId);}catch(e){}});
  el.addEventListener('pointermove',function(ev){
   if(!arr||ev.pointerId!==arr.pointerId)return;
   var dx=ev.clientX-arr.x0,dy=ev.clientY-arr.y0;
   if(Math.abs(dx)+Math.abs(dy)>8)arr.mexeu=true;
   if(!arr.mexeu)return;
   ev.preventDefault();
   el.style.transition='none';el.style.zIndex=90;el.style.position='relative';
   el.style.transform='translate('+dx+'px,'+dy+'px) scale(1.06)';
   var mao=document.getElementById('mao');
   var marca=document.querySelector('.marca-insercao');
   if(!mao)return;
   var rm=mao.getBoundingClientRect();
   var dentro=ev.clientY>rm.top-70&&ev.clientY<rm.bottom+30&&
    ev.clientX>rm.left-30&&ev.clientX<rm.right+30;
   if(!dentro){arr.indice=-1;if(marca)marca.remove();return;}
   var maoCartas=mao.querySelectorAll('.mao-carta'),indice=maoCartas.length;
   for(var i=0;i<maoCartas.length;i++){
    var r=maoCartas[i].getBoundingClientRect();
    if(ev.clientX<r.left+r.width/2){indice=i;break;}}
   arr.indice=indice;
   if(!marca){marca=document.createElement('div');
    marca.className='marca-insercao';mao.appendChild(marca);}
   var mr=mao.getBoundingClientRect(),left;
   if(!maoCartas.length)left=mr.width/2;
   else if(indice>=maoCartas.length)
    left=maoCartas[maoCartas.length-1].getBoundingClientRect().right-mr.left+3;
   else left=maoCartas[indice].getBoundingClientRect().left-mr.left-5;
   marca.style.left=left+'px';});
  function soltarPendente(ev){
   if(!arr||ev.pointerId!==arr.pointerId)return;
   var a=arr;arr=null;
   var marca=document.querySelector('.marca-insercao');
   if(marca)marca.remove();
   suprimirCliqueAte=Date.now()+350;
   if(!a.mexeu){doAction({type:'pickup',uid:a.uid});return;}
   /* soltar generoso: recalcula pela posicao de release */
   var mao=document.getElementById('mao'),indice=a.indice;
   if(mao){var rm=mao.getBoundingClientRect();
    var perto=ev.clientY>rm.top-90&&ev.clientY<rm.bottom+40&&
     ev.clientX>rm.left-40&&ev.clientX<rm.right+40;
    if(perto||ev.clientY-a.y0>80){
     var mc=mao.querySelectorAll('.mao-carta');indice=mc.length;
     for(var i=0;i<mc.length;i++){var r=mc[i].getBoundingClientRect();
      if(ev.clientX<r.left+r.width/2){indice=i;break;}}}}
   if(indice>=0)doAction({type:'pickup',uid:a.uid,indice:indice});
   else renderMesa();}
  el.addEventListener('pointerup',soltarPendente);
  el.addEventListener('pointercancel',function(){
   arr=null;renderMesa();});});}
document.addEventListener('click',function(ev){
 destravarAudioVez();
 var carta=ev.target.closest?ev.target.closest('.mao-carta'):null;
 if(carta&&Date.now()>suprimirCliqueAte){
  tocarCarta(Number(carta.getAttribute('data-indice')));return;}
 var btn=ev.target.closest?ev.target.closest('[data-action]'):null;
 if(btn&&btn.hasAttribute('data-exige-nome')&&
    !nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName())){
  avisarFaltaNome();return;}
 if(!btn){
  if(ev.target===$modal&&!ui.modalFixo)closeModal();
  /* v107: clicar fora (mesa, fundo, qualquer lugar) nunca
     passa a vez; so o botao PASSAR A VEZ ou o monte */
  return;}
 var acao=btn.getAttribute('data-action');
 switch(acao){
 case 'trocar-jogador-teste':trocarJogadorTeste();break;
 case 'menu-logo':openMenuLogo();break;
 case 'alternar-fundo-topo':
  ui.fundo=fundoAtual()==='dia'?'noite':'dia';
  try{localStorage.setItem('odin-fundo',ui.fundo);}catch(e){}
  aplicarFundo();render();break;
 case 'fechar-modal':closeModal();break;
 case 'ver-manual':closeModal();openManual();break;
 case 'manual-fechar':fecharManual();break;
 case 'manual-anterior':mostrarPaginaManual(manualPagina-1);break;
 case 'manual-proxima':if(manualPagina>=3)fecharManual();else mostrarPaginaManual(manualPagina+1);break;
 case 'manual-pagina':mostrarPaginaManual(Number(btn.getAttribute('data-pagina')));break;
 case 'ver-video':
  /* v110: video explicativo v5 aprovado (Odim, logo do anexo,
   exemplo mesma cor e uma musica so) dentro do botao */
  openModal('<button type="button" class="video-fechar" '+
   'data-action="fechar-modal" aria-label="Fechar vídeo">×</button>'+
   '<video class="video-explicativo" controls autoplay playsinline '+
   'preload="auto" src="odin-video-explicativo.mp4?v=110"></video>',
   'video-explicativo-caixa');break;
 case 'escolher-avatar':{
  var av=avatarInicio(btn.getAttribute('data-avatar'));if(!av)break;
  ui.avatarInicial=av.id;ui.corInicial=av.cor;ui.corInicialManual=true;
  try{localStorage.setItem('odin-avatar',av.id);
   localStorage.setItem('odin-cor',av.cor);}catch(e){}
  document.querySelectorAll('.ini-avatar').forEach(function(el){
   var sel=el.getAttribute('data-avatar')===av.id;
   el.classList.toggle('selected',sel);
   el.setAttribute('aria-pressed',sel);});
  atualizarResumoInicio();break;}
 case 'como-aba':openComoJogar(btn.getAttribute('data-aba'));break;
 case 'passar-vez':
  if(Date.now()<=suprimirCliqueAte)break;
  ui.selecionadas=[];doAction({type:'pass'});break;
 case 'placar':openPlacar();break;
 case 'convite':openInviteModal();break;
 case 'sair':closeModal();sairDaSala();break;
 case 'inicio-entrar':{
  ui.inicioAberto=ui.inicioAberto==='entrar'?null:'entrar';renderHome();
  var foco=document.getElementById('codigo');
  if(foco&&ui.inicioAberto==='entrar')focarCodigo(foco);
  break;}
 case 'continuar-salva':continuarSalva();break;
 case 'criar':criarSala();break;
 case 'entrar-com-codigo':{
  if(!nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName()))
   avisarFaltaNome();
  else if(codigoCompleto(ui.codigoDigitado))
   enterByCode(ui.codigoDigitado);
  else{var campoCodigo=document.getElementById('codigo');
   if(campoCodigo){focarCodigo(campoCodigo);
    campoCodigo.classList.remove('treme');
    void campoCodigo.offsetWidth;
    campoCodigo.classList.add('treme');}}
  break;}
 case 'ler-qr':
  openScanner(function(texto){acceptInvite(texto);},
   function(){closeModal();render();});
  break;
 case 'aceitar-convite':aceitarConviteTela();break;
 case 'alternar-qr':
  ui.qrAberto=!ui.qrAberto;
  if(ui.conviteAberto)openInviteModal(true);else render();
  break;
 case 'atualizar-codigo':gerarNovoCodigo();break;
 case 'cancelar-entrada':case 'cancelar-busca-codigo':
  cancelCodeLookup();closeModal();render();break;
 case 'cancelar-entrada-servidor':voltarAoInicio();break;
 case 'voltar-inicio':voltarAoInicio();break;
 case 'entrar-sala':
  if(ui.codigoDigitado)enterByCode(ui.codigoDigitado);break;
 case 'escolher-sala-codigo':{
  var cand=ui.codigoCandidatos;
  if(cand&&cand.salas[Number(btn.getAttribute('data-id'))]){
   closeModal();
   acceptInvite(cand.salas[Number(btn.getAttribute('data-id'))].invite,
    cand.code);}
  break;}
 case 'escolher-cor':openColorPicker();break;
 case 'cor-inicial':{
  ui.corInicial=btn.getAttribute('data-cor');ui.corInicialManual=true;
  try{localStorage.setItem('odin-cor',ui.corInicial);}catch(e){}
  closeModal();render();break;}
 case 'trocar-cor':
  closeModal();
  doAction({type:'setColor',color:btn.getAttribute('data-cor')});break;
 case 'limite':{
  var l=btn.getAttribute('data-limite');
  doAction({type:'setLimit',limit:l==='1mao'?'1mao':Number(l)});break;}
 case 'remover-jogador':
  if(doAction({type:'removePlayer',targetId:btn.getAttribute('data-id')})&&
     ui.conviteAberto)refreshInvite();
  break;
 case 'comecar':doAction({type:'start'});break;
 case 'pegar-carta':
  /* v74: o clique sintetizado ao soltar o arrasto da jogada
     cai na carta da coleta que acabou de aparecer embaixo do
     dedo e escolhia sozinho, sem perguntar; respeita a mesma
     supressao de clique da mao e do passar */
  if(Date.now()<=suprimirCliqueAte)break;
  doAction({type:'pickup',uid:btn.getAttribute('data-uid')});break;
 case 'quem-contagem':{
  /* v64: nome aparece embaixo da contagem, bem pequeno, so
     quando clicada; depois de um tempinho recolhe sozinho.
     Clicar de novo recolhe na hora. */
  var item=btn.closest?btn.closest('.contagem-item'):null;
  var nomeEl=item?item.querySelector('.contagem-nome'):null;
  if(nomeEl){
   var jaAberto=nomeEl.classList.contains('mostra');
   document.querySelectorAll('.contagem-nome.mostra').forEach(
    function(el){el.classList.remove('mostra');});
   clearTimeout(ui.timerNomeContagem);
   if(!jaAberto){
    nomeEl.classList.add('mostra');
    ui.timerNomeContagem=setTimeout(function(){
     nomeEl.classList.remove('mostra');},2600);}}
  break;}
 case 'proxima-mao':cancelarProximaMaoAutomatica();
  doAction({type:'nextHand'});break;
 case 'nova-partida':doAction({type:'newMatch'});break;
 }});
window.addEventListener('resize',function(){aplicarEscala();
 ajustarCodigoAcimaTeclado();});
if(window.visualViewport){
 window.visualViewport.addEventListener('resize',
  ajustarCodigoAcimaTeclado);
 window.visualViewport.addEventListener('scroll',
  ajustarCodigoAcimaTeclado);}
if(window.screen&&window.screen.orientation&&
   window.screen.orientation.addEventListener)
 window.screen.orientation.addEventListener('change',
  function(){aplicarEscala();});
/* v9: foco marca teclado aberto e reavalia o aviso de virar;
   sem redesenhar, o campo focado não é substituído. */
document.addEventListener('focusin',function(ev){
 if(ev.target&&ev.target.matches&&ev.target.matches('input,textarea')){
  document.body.classList.add('teclado-aberto');aplicarEscala();
  if(ev.target.id==='codigo')agendarAjusteCodigoTeclado();
  else limparDeslocamentoCodigo();}});
document.addEventListener('focusout',function(ev){
 if(ev.target&&ev.target.id==='codigo')
  setTimeout(function(){
   if(document.activeElement&&
      document.activeElement.id!=='codigo')
    limparDeslocamentoCodigo();},320);
 if(ev.target&&ev.target.matches&&ev.target.matches('input,textarea')&&
  !(ev.relatedTarget&&ev.relatedTarget.matches&&
   ev.relatedTarget.matches('input,textarea'))){
  document.body.classList.remove('teclado-aberto');
  aplicarEscala();}});
window.addEventListener('orientationchange',function(){
 setTimeout(function(){aplicarEscala();render();},120);});
document.addEventListener('gesturestart',function(ev){ev.preventDefault();});
/* entrada pelo QR: #entrar=... guarda o convite e pede o nome */
(function iniciar(){
 var m=String(location.hash||'').match(/entrar=([0-9]+\.[A-Za-z0-9_-]+)/);
 if(m){try{var inv=decodeInvite(m[1]);
  ui.pendingInvite=encodeInvite(inv.secret,inv.brokerIndex);
  ui.inicioAberto=null;}catch(e){}}
 render();
 verificarAtualizacao(true);
 setInterval(function(){verificarAtualizacao(false);},5*60*1000);
 setInterval(function(){
  if(ui.peer){ui.peer.announcePresence();ui.peer.checkSync();
   refreshView();}
 },7000);})();
})(typeof window!=='undefined'?window:this);
