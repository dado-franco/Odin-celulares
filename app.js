/* Odin online v5 — P2P estado replicado, MQTT AES-GCM,
   código 3 letras/QR. Herança Sea Salt/Pipoca/Odin.
   Regras do guia enviado pelo Alexandre (2026-12-28). */
(function(global){'use strict';
var VERSAO_ATUAL=10,PROTO=1,MAX_JOGADORES=6,OK={ok:true};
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
  var PLAYER_COLORS = [
    { id: 'cinza-claro', name: 'Cinza claro', hex: '#9aa3ad', filtro: 'grayscale(1) brightness(1.12) contrast(1.02)' },
    { id: 'vermelho', name: 'Vermelho', hex: '#e5392e', filtro: 'hue-rotate(148deg) saturate(1.6)' },
    { id: 'azul', name: 'Azul', hex: '#1565c0', filtro: 'saturate(1.25) brightness(.92)' },
    { id: 'amarelo', name: 'Amarelo', hex: '#f9e04b', filtro: 'hue-rotate(198deg) brightness(1.45) contrast(1.2)' },
    { id: 'verde', name: 'Verde', hex: '#0b7a43', filtro: 'hue-rotate(285deg) saturate(1.55) brightness(.82) contrast(1.1)' },
    { id: 'roxo', name: 'Roxo', hex: '#6a1fb8', filtro: 'hue-rotate(55deg) saturate(1.55) brightness(.88) contrast(1.1)' },
    { id: 'laranja', name: 'Laranja', hex: '#ef6c00', filtro: 'hue-rotate(180deg) saturate(1.9) brightness(.95) contrast(1.1)' },
    { id: 'rosa', name: 'Rosa', hex: '#ec2f8f', filtro: 'hue-rotate(115deg) saturate(1.5)' }
  ];
  /* Migração da paleta antiga de 20 cores (até a v54): cada cor
     removida cai na mais parecida das 8, se estiver livre; senão a
     pessoa recebe outra livre (sem colisão até 8 pessoas). Vale pra
     partida salva/snapshot, cor guardada no aparelho e aparelho
     ainda numa versão antiga entrando/trocando de cor. */
  var CORES_REMOVIDAS = {
    'turquesa': 'verde', 'preto': 'cinza-claro', 'cinza': 'cinza-claro',
    'marrom': 'cinza-claro',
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

function novoJogador(id,name,color){return{id:id,name:name,color:color,hand:[],score:0};}
function findPlayer(s,id){return s.players.filter(function(p){return p.id===id;})[0]||null;}
function playerIndex(s,id){for(var i=0;i<s.players.length;i++)if(s.players[i].id===id)return i;return-1;}
function currentPlayer(s){return s.players[s.currentIdx]||null;}
function canStart(s){return s.phase==='lobby'&&s.players.length>=2&&s.players.length<=6;}
function createGame(name,seed,id,color){
 var s={phase:'lobby',seq:0,players:[],hand:0,round:0,starterIdx:0,currentIdx:0,
  deck:[],discard:[],active:null,pending:null,passes:0,lastPlayIdx:-1,
  removedColors:[],limit:15,handWinnerId:null,matchWinnerIds:[],
  history:[],lastEvent:null,rngState:0};
 if(Array.isArray(seed)&&seed.length)s.rngState=seed[0]>>>0;
 else if(typeof seed==='number')s.rngState=seed>>>0;
 else s.rngState=Math.floor(Math.random()*4294967296)>>>0;
 s.players.push(novoJogador(id,String(name||'').trim().slice(0,30),pickPlayerColor(s,name,color)));
 return s;}
/* Valor do conjunto: números em ordem decrescente colados
   (2 e 8 = 82; 2, 9 e 4 = 942; 5 e 5 = 55). */
function valorConjunto(cards){
 return Number(cards.map(function(c){return c.value;})
  .sort(function(a,b){return b-a;}).join(''));}
function mesmoGrupo(cards){
 if(cards.length<2)return true;
 var cor=cards[0].color,num=cards[0].value;
 return cards.every(function(c){return c.color===cor;})||
        cards.every(function(c){return c.value===num;});}
/* Jogada válida sobre a mesa (sem olhar de quem é a vez):
   abertura = 1 carta, ou a mão inteira se toda da mesma cor/número;
   resposta = mesma quantidade ou uma a mais, valor maior,
   2+ cartas todas da mesma cor ou do mesmo número. */
function jogadaValida(s,p,cards){
 if(!cards.length)return false;
 if(!s.active){
  if(cards.length===1)return true;
  return cards.length===p.hand.length&&mesmoGrupo(cards);}
 if(cards.length!==s.active.cards.length&&
    cards.length!==s.active.cards.length+1)return false;
 if(!mesmoGrupo(cards))return false;
 return valorConjunto(cards)>s.active.value;}
function dealHand(s,starterIdx){
 var cores=CORES_CARTAS.slice();s.removedColors=[];
 if(s.players.length===2){ /* 2 pessoas: duas cores inteiras fora */
  shuffle(s,cores);s.removedColors=cores.splice(0,2);}
 var cards=[],uid=0;
 cores.forEach(function(cor){for(var v=1;v<=9;v++)
  cards.push({uid:'c'+(uid++),color:cor,value:v});});
 shuffle(s,cards);
 s.discard=[];s.active=null;s.pending=null;s.passes=0;s.lastPlayIdx=-1;
 s.round=1;s.handWinnerId=null;
 s.players.forEach(function(p){p.hand=cards.splice(0,9);});
 s.deck=cards; /* sobra fora da mão, não é baralho de compras */
 s.starterIdx=starterIdx;s.currentIdx=starterIdx;s.phase='playing';}
function fimDaMao(s,vencedor){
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
  s.lastEvent={kind:'fimPartida',winnerId:vencedor.id,
   matchWinnerIds:s.matchWinnerIds.slice(),hand:s.hand};
 }else{
  s.phase='handEnd';
  s.lastEvent={kind:'fimMao',winnerId:vencedor.id,hand:s.hand};}}
function avancarVez(s){s.currentIdx=(s.currentIdx+1)%s.players.length;}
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
  s.players.push(novoJogador(np.id,nome,pickPlayerColor(s,nome,np.color)));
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
  var idx=Array.isArray(a.indices)?a.indices.slice():[];
  if(!idx.length)return err('Escolha as cartas.');
  var vistos={};
  for(var i=0;i<idx.length;i++){
   if(typeof idx[i]!=='number'||idx[i]<0||idx[i]>=p.hand.length||vistos[idx[i]])
    return err('Cartas inválidas.');
   vistos[idx[i]]=1;}
  var cards=idx.map(function(i){return p.hand[i];});
  if(!s.active&&cards.length>1&&cards.length<p.hand.length)
   return err('Abrindo a rodada é uma carta só — ou a mão inteira, se for toda da mesma cor ou do mesmo número.');
  if(s.active&&(cards.length!==s.active.cards.length&&
     cards.length!==s.active.cards.length+1))
   return err('Mesma quantidade de cartas da mesa, ou uma a mais.');
  if(cards.length>1&&!mesmoGrupo(cards))
   return err('Com duas ou mais, todas da mesma cor ou do mesmo número.');
  if(s.active&&valorConjunto(cards)<=s.active.value)
   return err('Precisa valer mais que '+s.active.value+'.');
  var previous=s.active;
  p.hand=p.hand.filter(function(_,i){return idx.indexOf(i)<0;});
  s.active={ownerId:p.id,value:valorConjunto(cards),cards:cards};
  s.passes=0;s.lastPlayIdx=playerIndex(s,p.id);
  s.lastEvent={kind:'jogou',actorId:p.id,value:s.active.value,count:cards.length};
  if(p.hand.length===0){if(previous)s.discard=s.discard.concat(previous.cards);
   fimDaMao(s,p);return OK;} /* sem pegar do centro */
  if(previous&&previous.cards.length){
   if(previous.cards.length===1){
    p.hand.push(previous.cards[0]);
    s.lastEvent={kind:'jogouPegou',actorId:p.id,value:s.active.value,
     count:cards.length,pegou:previous.cards[0].uid};
    avancarVez(s);
   }else{
    s.pending={playerId:p.id,ownerId:previous.ownerId,
     cards:previous.cards};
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
  s.discard=s.discard.concat(s.pending.cards.filter(function(c){
   return c.uid!==a.uid;}));
  /* position opcional: arrastar a carta pra mão escolhe onde ela
     entra (marca dourada, como no Nanatoridori); sem position,
     vai pro fim da mão, como antes */
  if(typeof a.position==='number'&&isFinite(a.position)){
   var pos=Math.max(0,Math.min(p.hand.length,
    Math.round(a.position)));
   p.hand.splice(pos,0,escolhida);
  }else p.hand.push(escolhida);
  s.pending=null;
  s.lastEvent={kind:'pegou',actorId:p.id,pegou:escolhida.uid};
  avancarVez(s);return OK;}
 case 'pass':{
  if(s.phase!=='playing'||s.pending)return err('Não dá para passar agora.');
  if(!p||currentPlayer(s).id!==actorId)return err('Não é a sua vez.');
  if(!s.active)return err('Você abre a rodada: jogue uma carta.');
  s.passes++;
  s.lastEvent={kind:'passou',actorId:p.id};
  if(s.passes>=s.players.length-1){
   /* todos passaram: centro ao descarte, quem jogou por último abre */
   s.discard=s.discard.concat(s.active.cards);
   s.active=null;s.passes=0;s.round++;
   s.currentIdx=s.lastPlayIdx;
   s.lastEvent={kind:'todosPassaram',actorId:currentPlayer(s).id,round:s.round};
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
  if(s.phase!=='handEnd')return err('A mão não acabou.');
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
   ownerId:s.pending.ownerId||null,
   cards:s.pending.cards.slice()}:null,
  currentId:currentPlayer(s)?currentPlayer(s).id:null,
  starterId:s.players[s.starterIdx]?s.players[s.starterIdx].id:null,
  handWinnerId:s.handWinnerId,matchWinnerIds:s.matchWinnerIds.slice(),
  history:s.history,lastEvent:s.lastEvent,
  you:me?{id:me.id,hand:me.hand.slice(),score:me.score}:null,
  players:s.players.map(function(p){return{id:p.id,name:p.name,color:p.color,
   score:p.score,handCount:p.hand.length,
   connected:presence[p.id]!==false};})};}
function sanitizeState(state){
 var copy=JSON.parse(JSON.stringify(state||{}));
 if(typeof copy.seq!=='number'||isNaN(copy.seq))copy.seq=0;
 if(!Array.isArray(copy.players))copy.players=[];
 copy.players.forEach(function(p){
  if(!Array.isArray(p.hand))p.hand=[];
  if(typeof p.score!=='number')p.score=0;});
 ensurePlayerColors(copy);
 ['deck','discard','removedColors','matchWinnerIds','history']
  .forEach(function(k){if(!Array.isArray(copy[k]))copy[k]=[];});
 if(LIMITES.indexOf(copy.limit)<0)copy.limit=15;
 ['hand','round','currentIdx','starterIdx','passes','rngState']
  .forEach(function(k){if(typeof copy[k]!=='number')copy[k]=0;});
 if(typeof copy.lastPlayIdx!=='number')copy.lastPlayIdx=-1;
 if(copy.active&&!Array.isArray(copy.active.cards))copy.active=null;
 if(copy.pending&&!Array.isArray(copy.pending.cards))copy.pending=null;
 if(!Array.isArray(copy.rngExtra)||copy.rngExtra.length!==3||
  copy.rngExtra.some(function(w){return typeof w!=='number';}))delete copy.rngExtra;
 return copy;}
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
    global.crypto.getRandomValues(bytes);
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
    var bytes = randomBytes(3), code = '';
    for (var i = 0; i < 3; i++) {
      code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
    }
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
  /* Centro estilo Nanatoridori: conjunto atual na frente e o
     superado à direita, um pouco acima, inclinado e atrás.
     Geometria pura (testável): encolhe passo e depois a carta
     pra caber sem sair da tela, reservando o descarte. */
  function encaixarLequeOdin(n,disponivel,larguraMax,sobreposicao,passoMin){
    n=Math.max(1,n|0);disponivel=Math.max(48,disponivel);
    var w=Math.min(larguraMax,disponivel);
    if(n===1)return{largura:w,passo:0,total:w};
    var passo=w-sobreposicao;
    if(w+(n-1)*passo>disponivel)passo=(disponivel-w)/(n-1);
    if(passo<passoMin){passo=passoMin;w=disponivel-(n-1)*passo;
      if(w<30){w=30;passo=Math.max(8,(disponivel-w)/(n-1));}}
    return{largura:w,passo:passo,total:w+(n-1)*passo};}
  function geometriaBandosOdin(nAtual,nAnterior,largura,altura,reservaDireita){
    largura=Math.max(280,largura||393);altura=altura||852;
    var esc=escalaTela(Math.min(largura,900),altura);
    var comAnterior=nAnterior>0,sobreposicao=6*esc;
    var capAtual=Math.min((comAnterior?66:76)*esc,.15*altura);
    var capAnterior=Math.min(54*esc,.12*altura);
    var precisaAtual=encaixarLequeOdin(nAtual,1e9,capAtual,
      14*esc,16*esc).total;
    var precisaAnterior=comAnterior?encaixarLequeOdin(nAnterior,1e9,
      capAnterior,10*esc,14*esc).total:0;
    var reserva=Math.max(0,Math.min(reservaDireita||0,largura*.3));
    var larguraUtil=largura-reserva;
    var dispAtual=larguraUtil-16*esc,dispAnterior=0;
    if(comAnterior){
      var livre=larguraUtil-8*esc+sobreposicao;
      if(precisaAtual+precisaAnterior<=livre){
        dispAtual=precisaAtual;dispAnterior=precisaAnterior;}
      else{dispAnterior=Math.max(56*esc,Math.min(livre*.46,
          livre*precisaAnterior/(precisaAtual+precisaAnterior)));
        dispAtual=livre-dispAnterior;}}
    var atual=encaixarLequeOdin(nAtual,dispAtual,capAtual,
      14*esc,16*esc);
    var anterior=comAnterior?encaixarLequeOdin(nAnterior,dispAnterior,
      capAnterior,10*esc,14*esc):null;
    var grupo=atual.total+(anterior?anterior.total-sobreposicao:0);
    var inicio=Math.max(4*esc,Math.min((largura-grupo)/2,
      larguraUtil-4*esc-grupo));
    return{atual:atual,anterior:anterior,escala:esc,grupo:grupo,
      inicio:inicio,direitaGrupo:inicio+grupo,
      deslocamentoAtual:inicio+atual.total/2-largura/2,
      direitaAnterior:anterior?Math.max(4*esc,
        largura-(inicio+grupo)):0,
      sobreposicao:sobreposicao};}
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
    var onChange = opts.onChange || function () {};
    var onPresence = opts.onPresence || function () {};
    var onIncompatible = opts.onIncompatible || function () {};
    var getRoomCode = opts.getRoomCode || function () { return null; };
    var onRoomCode = opts.onRoomCode || function () {};
    var now = opts.now || function () { return Date.now(); };
    var buffer = {}; // seq -> mensagem de ação esperando o buraco fechar
    var lastApplied = null; // {seq, actor, action, prev} p/ resolver empate
    var syncWanted = false;
    var lastSyncRequestAt = -Infinity;
    var knownRemoteSeq = -1; // maior seq que outro aparelho já anunciou
    var SYNC_RETRY_MS = 4000;
    function noteRemoteSeq(seq) {
      if (typeof seq === 'number' && seq > knownRemoteSeq) {
        knownRemoteSeq = seq;
      }
    }
    function hasGap() {
      var mine = peer.seq();
      return Object.keys(buffer).some(function (k) {
        return Number(k) > mine + 1 || mine < 0;
      });
    }
    function behind() {
      return knownRemoteSeq > peer.seq() || hasGap();
    }
    function caughtUp() {
      if (!behind()) syncWanted = false;
    }

    function emit(to, msg) {
      msg.proto = PROTO;
      send(to, msg);
    }
    peer.emit = emit;
    peer.seq = function () { return peer.state ? peer.state.seq : -1; };

    peer.setGenesis = function (state) {
      peer.state = sanitizeState(state);
      peer.joined = true;
      lastApplied = null;
      buffer = {};
      syncWanted = false;
      noteRemoteSeq(peer.state.seq);
      onChange(peer.state, { kind: 'genesis' });
    };
    peer.adoptSnapshot = function (state) {
      peer.state = sanitizeState(state);
      lastApplied = null;
      noteRemoteSeq(peer.state.seq);
      onChange(peer.state, { kind: 'snapshot' });
      processBuffer();
      caughtUp();
    };
    function codigoAtual() {
      var c = getRoomCode();
      return c && c.code ? { roomCode: c.code, roomCodeTs: c.ts || 0 } : {};
    }
    /* Pedido de snapshot com repetição: uma ação (ou o próprio
       snapshot) perdida no relay não pode travar este aparelho no
       estado velho. Sem force, repete no máximo a cada
       SYNC_RETRY_MS — mas repete, sem ficar preso no syncWanted. */
    peer.requestSync = function (force) {
      var t = now();
      if (!force && t - lastSyncRequestAt < SYNC_RETRY_MS) return false;
      lastSyncRequestAt = t;
      syncWanted = true;
      emit('todos', Object.assign({ type: 'sync-request',
        playerId: peer.myId, name: peer.name, haveSeq: peer.seq() },
        codigoAtual()));
      return true;
    };
    /* Chamado periodicamente (heartbeat da interface): se este
       aparelho ficou para trás ou há buraco no buffer, pede o
       snapshot de novo até alcançar os outros. */
    peer.checkSync = function () {
      if (behind()) return peer.requestSync();
      caughtUp();
      return false;
    };
    peer.announcePresence = function (to) {
      emit(to || 'todos', Object.assign({ type: 'presenca',
        playerId: peer.myId, name: peer.name, seq: peer.seq() },
        codigoAtual()));
    };
    /* código trocado pela setinha ↻: avisa todos na sala, sem mexer no
       estado do jogo nem desconectar ninguém */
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

    function commit(trial, actor, action, prev) {
      peer.state = trial;
      lastApplied = { seq: trial.seq, actor: actor,
        action: cloneJson(action), prev: prev };
      noteRemoteSeq(trial.seq);
      caughtUp();
      onChange(peer.state, { kind: 'action', actor: actor, action: action });
    }
    /* Aplica localmente (validando numa cópia) e transmite p/ os outros. */
    peer.doAction = function (action) {
      if (!peer.state) return err('Ainda sincronizando com a sala…');
      var trial = cloneJson(peer.state);
      var result = applyAction(trial, peer.myId, action);
      if (!result.ok) return result;
      var prev = peer.state;
      trial.seq = prev.seq + 1;
      commit(trial, peer.myId, action, prev);
      emit('todos', { type: 'acao', seq: trial.seq, actor: peer.myId,
        playerId: peer.myId, name: peer.name,
        action: cloneJson(action) });
      processBuffer();
      return result;
    };

    function applyRemote(msg) {
      var trial = cloneJson(peer.state);
      var result = applyAction(trial, msg.actor, msg.action);
      if (!result.ok) { peer.requestSync(true); return false; }
      var prev = peer.state;
      trial.seq = msg.seq;
      commit(trial, msg.actor, msg.action, prev);
      return true;
    }
    function processBuffer() {
      if (!peer.state) return;
      var next = buffer[peer.state.seq + 1];
      while (next) {
        delete buffer[next.seq];
        if (!applyRemote(next)) return;
        next = buffer[peer.state.seq + 1];
      }
      Object.keys(buffer).forEach(function (k) {
        if (Number(k) <= peer.state.seq) delete buffer[k];
      });
      if (hasGap()) peer.requestSync();
      else caughtUp();
    }
    function handleAction(msg) {
      if (typeof msg.seq !== 'number' || !msg.action) return;
      noteRemoteSeq(msg.seq);
      if (!peer.state) {
        buffer[msg.seq] = msg;
        peer.requestSync();
        return;
      }
      if (msg.seq === peer.state.seq + 1) {
        applyRemote(msg);
        processBuffer();
        return;
      }
      if (msg.seq > peer.state.seq + 1) {
        buffer[msg.seq] = msg;
        peer.requestSync();
        return;
      }
      /* seq <= atual: duplicada — ou empate de sequência com outra ação */
      if (msg.seq === peer.state.seq && lastApplied &&
          msg.actor !== lastApplied.actor &&
          JSON.stringify(msg.action) !== JSON.stringify(lastApplied.action) &&
          String(msg.actor) < String(lastApplied.actor)) {
        var mine = lastApplied;
        peer.state = mine.prev;
        lastApplied = null;
        if (applyRemote(msg) && mine.actor === peer.myId) {
          peer.doAction(mine.action); // se ainda valer, volta com seq novo
        }
        processBuffer();
      }
    }

    peer.receive = function (from, msg) {
      if (!msg || msg.proto !== PROTO) { onIncompatible(from, msg); return; }
      var presenceWasKnown = !!(msg.playerId &&
        peer.presence[msg.playerId] && !peer.presence[msg.playerId].offline);
      if (msg.playerId) {
        var before = peer.presence[msg.playerId];
        peer.presence[msg.playerId] = {
          name: msg.name || (before && before.name) || '?',
          peer: from, last: now(), offline: msg.type === 'sair'
        };
        if (msg.type === 'presenca' || msg.type === 'sair') {
          onPresence(peer.presence);
        }
      }
      if (msg.roomCode) onRoomCode(msg.roomCode, msg.roomCodeTs || 0, from);
      switch (msg.type) {
        case 'codigo-novo':
          break; // tratado acima, pelo onRoomCode
        case 'acao':
          handleAction(msg);
          break;
        case 'sync-request':
          if (peer.state && peer.joined && from !== peer.peerId) {
            emit(from, Object.assign({ type: 'snapshot',
              playerId: peer.myId, name: peer.name, seq: peer.state.seq,
              state: sanitizeState(peer.state) }, codigoAtual()));
          }
          break;
        case 'snapshot':
          noteRemoteSeq(msg.seq);
          if (msg.state && (!peer.state || msg.seq > peer.state.seq)) {
            peer.adoptSnapshot(msg.state);
          } else if (behind()) {
            peer.requestSync();
          }
          break;
        case 'quem-esta-ai':
          if (peer.state && peer.joined) peer.announcePresence(from);
          break;
        case 'presenca':
          /* presença carrega o seq de quem manda: se ele está na
             frente, uma ação se perdeu no caminho — pede snapshot
             já, sem esperar reconectar. */
          noteRemoteSeq(msg.seq);
          if (msg.playerId !== peer.myId &&
              typeof msg.seq === 'number' && msg.seq > peer.seq()) {
            peer.requestSync();
          }
          if (!presenceWasKnown && peer.state && peer.joined &&
              msg.playerId !== peer.myId) {
            peer.announcePresence(from);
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
 valorConjunto:valorConjunto,mesmoGrupo:mesmoGrupo,jogadaValida:jogadaValida,
 CORES_CARTAS:CORES_CARTAS,LIMITES:LIMITES,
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
 VERSAO_ATUAL:VERSAO_ATUAL,PROTO:PROTO,aparelhoCelular:aparelhoCelular,
 tipoAparelhoTela:tipoAparelhoTela,deveVirarAparelho:deveVirarAparelho,
 larguraConteudoTela:larguraConteudoTela,escalaTela:escalaTela,
 geometriaBandosOdin:geometriaBandosOdin,
 makePeer:makePeer,planJoin:planJoin,entryDestination:entryDestination,
 inviteMatchesCode:inviteMatchesCode,chooseCodeCandidates:chooseCodeCandidates,
 sanitizeState:sanitizeState,rand:rand,shuffle:shuffle,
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
var ui={role:null,myId:null,view:null,state:null,peer:null,relay:null,
 relayStatus:null,pendingInvite:null,scanner:null,nomeDigitado:null,
 codigoDigitado:'',inicioAberto:null,corInicial:null,corInicialManual:false,
 qrAberto:false,conviteAberto:false,selecionadas:[],buscaCodigo:null,
 codigoCandidatos:null,ultimoEventoSeq:-1,criandoSala:false,wakeLock:null,
 avisoVezPendenteChave:null,contornoVez:null,viewFimSegurada:null,
 vezAnunciadaChave:null,ultimaSeqVista:-1,cartasHome:null,
 empurraoHomeTimer:null,empurraoHomeFase:null,
 empurraoHomeOcupado:false,ultimoAtacanteHome:-1,modalFixo:false,
 proximaMaoTimer:null,proximaMaoChave:null,arrastando:false,
 renderSegurado:false,animEntradaChave:null};
try{var cg=corMigrada(localStorage.getItem('odin-cor'));
 if(cg){ui.corInicial=cg;ui.corInicialManual=true;}}catch(e){}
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
function presenceMap(){
 var map={};if(ui.myId)map[ui.myId]=true;
 if(ui.peer){var now=Date.now();
  Object.keys(ui.peer.presence).forEach(function(id){
   var p=ui.peer.presence[id];
   if(!p.offline&&now-p.last<15000)map[id]=true;});}
 return map;}
function refreshView(){
 if(ui.peer&&ui.peer.state&&ui.myId&&findPlayer(ui.peer.state,ui.myId)){
  var antes=ui.view;
  /* seleção guardada por índice, mas remapeada por uid a cada
     mudança de mão: reorganizar/pegar carta não troca a seleção */
  var selUids=antes&&antes.you?ui.selecionadas.map(function(i){
   return antes.you.hand[i]?antes.you.hand[i].uid:null;})
   .filter(Boolean):[];
  ui.state=ui.peer.state;
  ui.view=viewFor(ui.state,ui.myId,presenceMap());
  detectarVez(antes,ui.view);
  if(ui.view.you&&selUids.length){
   var posPorUid={};
   ui.view.you.hand.forEach(function(c,i){posPorUid[c.uid]=i;});
   ui.selecionadas=selUids.map(function(u){return posPorUid[u];})
    .filter(function(i){return i!=null;})
    .sort(function(a,b){return a-b;});}
  else if(ui.view.you){var max=ui.view.you.hand.length;
   ui.selecionadas=ui.selecionadas.filter(function(i){return i<max;});}
  if(ui.view.phase!=='playing')ui.selecionadas=[];}}
function persistGame(){
 if(!ui.peer||!ui.peer.state||!ui.peer.joined||!ui.relay)return;
 try{localStorage.setItem('odin-partida-v1',JSON.stringify({
  state:sanitizeState(ui.peer.state),myId:ui.myId,peerId:ui.relay.peerId,
  secret:bytesToB64url(ui.relay.secret),brokerIndex:ui.relay.brokerIndex,
  roomCode:ui.relay.roomCode||null,roomCodeTs:ui.relay.roomCodeTs||0,
  name:ui.peer.name,ts:Date.now()}));}catch(e){}}
function savedGame(){try{var raw=localStorage.getItem('odin-partida-v1');
 if(!raw)return null;var s=JSON.parse(raw);
 if(!s||!s.secret||!s.state||!s.myId||!s.state.players||
  !s.state.players.length)return null;s.state=sanitizeState(s.state);return s;
 }catch(e){return null;}}
function apagarPartidaSalva(){try{localStorage.removeItem('odin-partida-v1');}catch(e){}}
function onPeerChange(state,cause){
 ui.state=state;
 if(ui.relay&&ui.relay.joining&&cause.kind==='snapshot')decidirEntrada();
 refreshView();
 if(cause.kind==='action'&&cause.action&&
    cause.action.type==='addPlayer'&&cause.actor!==ui.myId){
  var np=findPlayer(state,cause.actor);
  if(np)toastHtml(nomeCorHtml(np.name,np.color,true)+' entrou na sala!');}
 persistGame();if(ui.view)render();}
function doAction(action){
 if(!ui.peer||!ui.peer.state||!ui.peer.joined){
  toast('Ainda sincronizando com a sala…');return false;}
 var result=ui.peer.doAction(action);
 if(!result.ok){toast(result.error);return false;}
 refreshView();render();return true;}
/* ---- auto-atualização fora da partida, como nos outros jogos ---- */
var atualizacaoUltima=0,atualizacaoAvisada=0;
function emPartidaRolando(){return !!(ui.view&&
 (ui.view.phase==='playing'||ui.view.phase==='handEnd'));}
function verificarAtualizacao(forcar){
 var agora=Date.now();
 if(!forcar&&agora-atualizacaoUltima<60000)return;
 atualizacaoUltima=agora;
 fetch('index.html?atualizacao='+agora,{cache:'no-store'})
  .then(function(r){return r.text();})
  .then(function(html){
   var m=html.match(/app\.js\?v=(\d+)/);if(!m)return;
   var publicada=Number(m[1]);
   if(!(publicada>VERSAO_ATUAL))return;
   if(emPartidaRolando()){
    if(atualizacaoAvisada!==publicada){atualizacaoAvisada=publicada;
     toast('Versão nova do Odin: ela entra na próxima abertura, fora da partida.',6000);}
    return;}
   var chave='odin-recarregou-'+publicada;
   try{if(sessionStorage.getItem(chave))return;
    sessionStorage.setItem(chave,'1');}catch(e){}
   location.reload();})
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
    var btn = document.querySelector('[data-action="entrar-com-codigo"]');
    if (!btn) return;
    /* Entrar só habilita com o código completo (e nome preenchido) */
    btn.disabled = !(nomePreenchido() &&
      codigoCompleto(ui.codigoDigitado));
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
      joining: null, presenceSig: '', incompatibleToastAt: 0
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
      /* id estável deste aparelho nesta sala (mesmo lugar ao voltar) */
      var storageKey = 'odin-aparelho-' + relay.topics.room;
      relay.peerId = null;
      try { relay.peerId = localStorage.getItem(storageKey); }
      catch (e) { /* ok */ }
      if (!relay.peerId) {
        relay.peerId = 'j' + randomHex(8);
        try { localStorage.setItem(storageKey, relay.peerId); }
        catch (e) { /* ok */ }
      }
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
    relay.roomCode = normalizeRoomCode(roomCode);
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
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (ui.role) requestWakeLock();
    verificarAtualizacao(false);
  });

  /* ---------- criar sala / entrar / continuar ---------- */
  function criarSala() {
    if (ui.criandoSala) return;
    var name = saveName();
    if (!name) { avisarFaltaNome(); return; }
    ui.criandoSala = true;
    renderHome();
    ui.pendingInvite = null;
    limparHashConvite();
    var secret = randomBytes(16);
    startRelay(secret, 0, false, name, randomRoomCode(), Date.now())
      .then(function (relay) {
        if (ui.relay !== relay) return;
        relay.codePronto = false; // confere se o código está livre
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
          corParaEntrar()));
        connectRelay(relay);
        conferirCodigoLivre(relay, 0);
        persistGame();
        requestWakeLock();
        ui.criandoSala = false;
        render();
      }).catch(function () {
        ui.criandoSala = false;
        setRelayStatus('falhou');
        toast('Não consegui criar a sala neste navegador. ' +
          'Confira a internet e tente de novo.');
        renderHome();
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
        color: joining.color || null } });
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
        '">' + colorDotHtml(p, ui.view) + nomeDeHtml(p, true) +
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
    openModal('<h2>Convite para a sala</h2>' +
      (ui.relayStatus === 'conectado' ? ''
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
    findCodeCandidates(code, 3000).then(function (resultado) {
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
    if (ui.peer && ui.peer.joined && view && view.phase === 'lobby') {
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
 document.body.classList.toggle('inicio-teal',!!ativa);
 var tema=document.querySelector('meta[name="theme-color"]');
 if(tema)tema.setAttribute('content',ativa?'#009dba':'#006d87');}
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
   modo==='dia'?'#8fd0e8':'#155e94');}}
function marcarTelaMesa(ativa){
 document.body.classList.toggle('na-mesa',!!ativa);aplicarFundo();}
/* topo em faixa, diagramação do Pipoca com a identidade do
   Odin: bolinha de status e logo à esquerda, pílulas à direita;
   na mesa, o dentinho centralizado pendurado abaixo da faixa
   com Mão/Rodada, sem ocupar espaço no fluxo */
function headerHtml(extra,dentinho){
 return '<header class="topo">'+
  '<span id="status-bolinha" class="status-bolinha oculta"></span>'+
  logoHtml()+
  '<span class="topo-acoes">'+(extra||'')+'</span>'+
  (dentinho?'<span class="rodada-info">'+dentinho+'</span>':'')+
  '</header>';}
function pilulaFundoHtml(){
 var modo=fundoAtual();
 return '<button type="button" class="pilula pilula-fundo pilula-fundo-'+modo+'" '+
  'data-action="alternar-fundo-topo" aria-label="Fundo da mesa: '+
  modo+'. Toque para trocar">'+(modo==='dia'?'☀':'☾')+'</button>';}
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
function nomeCampoHtml(){
 var nome=ui.nomeDigitado!=null?ui.nomeDigitado:myName();
 var cor=playerColorInfo(corParaEntrar());
 return '<div class="nome-linha">'+
  '<span class="nome-campo">'+
  '<button type="button" class="cor-bolinha tocavel" data-action="escolher-cor"'+
  ' style="background-color:'+cor.hex+'" aria-label="Sua cor: '+
  esc(cor.name)+'. Toque para trocar"></button>'+
  '<input id="nome" type="text" autocomplete="name" maxlength="30"'+
  ' aria-label="Seu nome" placeholder="Seu nome" value="'+esc(nome)+
  '"></span></div>'+
  '<p id="aviso-nome" class="aviso-nome'+(nomePreenchido(nome)?' oculta':'')+
  '">Preencha seu nome para entrar</p>';}
function renderHome(){
 marcarTelaInicio(true);marcarTelaMesa(false);cancelarProximaMaoAutomatica();
 var salva=savedGame();
 var entrarAberto=ui.inicioAberto==='entrar';
 /* Criar e Continuar são diretos; só Entrar expande código + QR */
 $app.innerHTML='<main class="tela inicio">'+
  '<div class="inicio-topo">'+logoHtml('logo-grande')+
  cartasFlutuantesHtml()+'</div>'+
  nomeCampoHtml()+
  (salva?'<button type="button" class="botao grande continuar" '+
   'data-action="continuar-salva">Continuar partida salva</button>':'')+
  '<button type="button" class="botao grande criar" data-action="criar"'+
  attrsExigeNome()+(ui.criandoSala?' disabled':'')+'>'+
  (ui.criandoSala?'Criando…':'Criar uma sala')+'</button>'+
  '<section class="inicio-bloco'+(entrarAberto?' aberto':'')+'">'+
  '<button type="button" class="botao grande entrar" '+
  'data-action="inicio-entrar"'+attrsExigeNome()+
  ' aria-expanded="'+entrarAberto+'">Entrar numa sala</button>'+
  (entrarAberto?'<div class="inicio-painel">'+
   '<input id="codigo" class="codigo-input" type="text" '+
   'inputmode="text" autocomplete="off" autocapitalize="characters" '+
   'maxlength="3" aria-label="Código da sala" placeholder="ABC" value="'+
   esc(ui.codigoDigitado||'')+'">'+
   '<button type="button" class="botao grande entrar" '+
   'data-action="entrar-com-codigo" disabled>Entrar</button>'+
   '<button type="button" class="botao secundario" data-action="ler-qr"'+
   attrsExigeNome()+'>Ler QR Code</button></div>':'')+
  '</section>'+
  '<footer class="rodape">versão '+VERSAO_ATUAL+'</footer></main>';
 ligarCamposInicio();atualizarBotoesNome();prepararEmpurraoHome();}
function renderInviteLanding(){
 marcarTelaInicio(true);marcarTelaMesa(false);
 $app.innerHTML='<main class="tela inicio">'+
  '<div class="inicio-topo">'+logoHtml('logo-grande')+
  cartasFlutuantesHtml()+'</div>'+nomeCampoHtml()+
  '<button type="button" class="botao grande entrar" '+
  'data-action="aceitar-convite"'+attrsExigeNome()+'>Entrar na sala</button>'+
  '<footer class="rodape">versão '+VERSAO_ATUAL+'</footer></main>';
 ligarCamposInicio();atualizarBotoesNome();prepararEmpurraoHome();}
function ligarCamposInicio(){
 var nome=document.getElementById('nome');
 if(nome)nome.addEventListener('input',function(){
  ui.nomeDigitado=nome.value;atualizarBotoesNome();});
 var codigo=document.getElementById('codigo');
 if(codigo)codigo.addEventListener('input',function(){
  codigo.value=codigo.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);
  ui.codigoDigitado=codigo.value;atualizarBotaoEntrarCodigo();});}
function aceitarConviteTela(){
 if(!nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName())){
  avisarFaltaNome();return;}
 if(ui.pendingInvite)acceptInvite(ui.pendingInvite);}
function limiteTexto(l){return l==='1mao'?'1 mão':l+' pontos';}
function renderLobby(){
 marcarTelaInicio(false);marcarTelaMesa(false);cancelarEmpurraoHome();
 cancelarProximaMaoAutomatica();
 ui.cartasHome=null;
 var v=ui.view;if(!v)return renderHome();
 var desconectado=v.players.some(function(p){return !p.connected;});
 var pode=v.players.length>=2&&!desconectado;
 $app.innerHTML='<main class="tela sala">'+headerHtml(
   '<button type="button" class="pilula pilula-sair" data-action="sair">Sair</button>')+
  '<section class="sala-caixa">'+inviteBlockHtml()+
  '<div class="limite-linha"><span>Partida até</span><div class="limites">'+
  LIMITES.map(function(l){
   return '<button type="button" class="limite'+
    (v.limit===l?' atual':'')+'" data-action="limite" data-limite="'+l+
    '" aria-pressed="'+(v.limit===l)+'">'+limiteTexto(l)+'</button>';
  }).join('')+'</div></div>'+
  '<button type="button" class="botao grande criar" data-action="comecar"'+
  (pode?'':' disabled')+'>Começar</button>'+
  '</section><footer class="rodape">versão '+VERSAO_ATUAL+'</footer></main>';
 if(ui.qrAberto)showQr(inviteQrText());
 atualizarBolinhaStatus();}
function contagensHtml(v){
 /* só oponentes: fundo branco, cartinha simples e número
    itálico em caixinha; pontinho e borda na cor da pessoa;
    tocar mostra só o nome */
 return '<div class="contagens">'+v.players
  .filter(function(p){return p.id!==v.youId;})
  .map(function(p){
  var vez=v.phase==='playing'&&v.currentId===p.id;
  var info=playerColorInfo(p.color);
  return '<button type="button" class="contagem'+(vez?' vez':'')+
   (p.connected?'':' fora')+'" data-contagem="'+p.id+'" '+
   'data-action="quem-contagem" data-id="'+p.id+'" '+
   'style="--cor:'+info.hex+';--cor-texto:'+info.texto+'" '+
   'aria-label="'+esc(p.name)+': '+p.handCount+' cartas">'+
   '<span class="contagem-ponto" aria-hidden="true"></span>'+
   '<span class="contagem-leque" aria-hidden="true"><i></i><i></i><i></i></span>'+
   '<strong class="contagem-numero">'+p.handCount+'</strong></button>';
 }).join('')+'</div>';}
function selecaoCartas(v){
 return ui.selecionadas.map(function(i){return v.you.hand[i];})
  .filter(Boolean);}
function selecaoValida(v){
 if(!v.you||v.phase!=='playing'||v.pending||
    v.currentId!==v.youId)return false;
 var cards=selecaoCartas(v);
 return cards.length===ui.selecionadas.length&&
  jogadaValida({active:v.active},{hand:v.you.hand},cards);}
function erroSelecao(v){
 /* motivo específico pra não jogar, pro toast ao soltar o
    conjunto no centro (a seleção fica como está) */
 if(!v||!v.you)return 'Ainda sincronizando com a sala…';
 if(v.pending)return v.pending.playerId===v.youId
  ?'Pegue uma carta do conjunto superado.':'Espere a vez de quem jogou.';
 if(v.phase!=='playing'||v.currentId!==v.youId)
  return 'Não é a sua vez.';
 var cards=selecaoCartas(v);
 if(!cards.length)return 'Escolha as cartas.';
 if(!v.active){
  if(cards.length>1&&cards.length<v.you.hand.length)
   return 'Abrindo a rodada é uma carta só — ou a mão inteira, se for toda da mesma cor ou do mesmo número.';
  if(cards.length>1&&!mesmoGrupo(cards))
   return 'Com duas ou mais, todas da mesma cor ou do mesmo número.';
  return null;}
 if(cards.length!==v.active.cards.length&&
    cards.length!==v.active.cards.length+1)
  return 'Mesma quantidade de cartas da mesa, ou uma a mais.';
 if(!mesmoGrupo(cards))
  return 'Com duas ou mais, todas da mesma cor ou do mesmo número.';
 if(valorConjunto(cards)<=v.active.value)
  return 'Precisa valer mais que '+v.active.value+'.';
 return null;}
function bandoHtml(cards,classe,geo,attrsCarta){
 var n=cards.length,meio=(n-1)/2;
 var passoAng=n>1?Math.min(8,24/(n-1)):0;
 var margem=geo?-(geo.largura-geo.passo):-11;
 return '<div class="leque bando-leque '+classe+'">'+
  cards.map(function(c,i){
   return cartaHtml(c,{classe:'bando-carta',
    attrs:(attrsCarta?attrsCarta(c,i):'')+' data-uid="'+c.uid+'"',
    estilo:(geo?'width:'+geo.largura.toFixed(1)+'px;':'')+
     (i?'margin-left:'+margem.toFixed(1)+'px;':'margin-left:0;')+
     '--rot:'+((i-meio)*passoAng).toFixed(1)+'deg;--dy:'+
     Math.round(Math.abs(i-meio)*5)+'px;z-index:'+(i+1)});
  }).join('')+'</div>';}
function mesaHtml(v){
 var dono=v.active?jogadorDaView(v,v.active.ownerId):null;
 var minhaVez=v.phase==='playing'&&v.currentId===v.youId;
 var atual=jogadorDaView(v,v.currentId);
 var seq=ui.state?ui.state.seq:0;
 var esc=escalaTela(Math.min(window.innerWidth||393,900),
  window.innerHeight||852);
 var euPego=!!(v.pending&&v.pending.playerId===v.youId);
 var jogouAgora=v.lastEvent&&(v.lastEvent.kind==='jogou'||
   v.lastEvent.kind==='jogouPegou'||v.lastEvent.kind==='escolherCarta');
 var entraMinha=jogouAgora&&v.lastEvent.actorId===v.youId;
 var entraOponente=jogouAgora&&v.lastEvent.actorId!==v.youId&&
  ui.animEntradaChave!==seq&&!movimentoReduzidoHome();
 if(entraOponente)ui.animEntradaPendente=seq;
 var centro='';
 if(v.active||v.pending){
  var larguraCentro=Math.min(window.innerWidth||393,900)-28;
  var geo=geometriaBandosOdin(v.active?v.active.cards.length:0,
   v.pending?v.pending.cards.length:0,larguraCentro,
   window.innerHeight||852,v.discardTop?48*esc:0);
  var alturaWrap=Math.round(32*esc+Math.max(
   geo.atual.largura*2,
   geo.anterior?geo.anterior.largura*2+20*esc:0)+16*esc);
  var atualHtml='';
  if(v.active){
   var meu=v.active.ownerId===v.youId;
   atualHtml='<div class="bando-atual'+(meu?' meu':'')+
    (entraMinha?' entra-baixo':'')+
    (entraOponente?' animando-entrada':'')+'" style="transform:'+
    'translateX(calc(-50% + '+geo.deslocamentoAtual.toFixed(1)+
    'px))'+(meu?' rotate(-4deg)':'')+'">'+
    (meu?'':'<div class="rotulo-dono'+
     (entraOponente?' animando-entrada':'')+'">'+
     nomeDeHtml(dono)+'</div>')+
    bandoHtml(v.active.cards,'atual-leque',geo.atual)+'</div>';}
  var anteriorHtml='';
  if(v.pending&&geo.anterior){
   var donoAnt=v.pending.ownerId&&v.pending.ownerId!==v.youId
    ?jogadorDaView(v,v.pending.ownerId):null;
   anteriorHtml='<div class="bando-anterior'+(euPego?' tocavel':'')+
    (entraOponente?' animando-entrada':'')+'" style="right:'+
    geo.direitaAnterior.toFixed(1)+'px">'+
    (donoAnt?'<div class="rotulo-dono anterior-rotulo">'+
     nomeDeHtml(donoAnt)+'</div>':'')+
    bandoHtml(v.pending.cards,'anterior-leque',geo.anterior,
     function(c){return euPego
      ?'data-action="pegar-carta" role="button" tabindex="0" '+
       'aria-label="Pegar '+c.value+' '+c.color+'"':'';})+
    '</div>';}
  centro='<div class="bandos" id="bandos" data-seq="'+seq+
   '" style="height:'+alturaWrap+'px">'+anteriorHtml+atualHtml+
   '</div>';}
 /* centro vazio fica vazio: sem verso, sem retângulo */
 var descarte=v.discardTop?
  '<div class="descarte" aria-label="Topo do descarte">'+
  cartaHtml(v.discardTop,{classe:'descarte-carta'})+'</div>':'';
 var fim='';
 if(v.phase==='handEnd'||v.phase==='matchEnd'){
  var vencedor=jogadorDaView(v,v.handWinnerId);
  var ultima=v.history[v.history.length-1];
  var titulo=v.phase==='matchEnd'
   ?v.matchWinnerIds.map(function(id){
      return nomeDeHtml(jogadorDaView(v,id),true);}).join(' e ')+
     (v.matchWinnerIds.length>1?' vencem juntos!':' venceu!')
   :nomeDeHtml(vencedor,true)+' esvaziou a mão!';
  fim='<section class="fim-caixa"><h2>'+titulo+'</h2>'+
   '<div class="fim-linhas">'+v.players.map(function(p){
    return '<div class="fim-linha">'+nomeDeHtml(p,true)+
     '<span>+'+(ultima?ultima.points[p.id]:0)+'</span>'+
     '<strong>'+p.score+' pts</strong></div>';}).join('')+'</div>'+
   (v.phase==='handEnd'
    ?'<button type="button" class="botao grande criar" '+
     'data-action="proxima-mao">Próxima mão</button>'
    :'<button type="button" class="botao grande criar" '+
     'data-action="nova-partida">Nova partida</button>')+'</section>';}
 var botoes='';
 if(minhaVez&&!v.pending&&selecaoValida(v))
  botoes+='<button type="button" class="botao jogar" data-action="jogar"><span class="btn-txt">JOGAR</span></button>';
 var mao=v.you?v.you.hand:[];
 var maoHtml='<div class="mao-area">'+
  '<div class="mao" id="mao">'+mao.map(function(c,i){
   var on=ui.selecionadas.indexOf(i)>=0;
   return cartaHtml(c,{classe:'mao-carta'+(on?' selecionada':''),
    attrs:'data-indice="'+i+'" data-uid="'+c.uid+'" role="button" '+
     'tabindex="0" aria-pressed="'+on+
     '" aria-label="'+c.value+' '+c.color+'"',
    estilo:'--i:'+i+';--n:'+mao.length});}).join('')+
  '<span class="marca-insercao" id="marca-insercao" '+
   'aria-hidden="true"></span></div>'+
  '<div class="mao-acoes">'+botoes+'</div></div>';
 var vezTexto='';
 if(v.phase==='playing'){
  if(v.pending)vezTexto=euPego?'SUA VEZ'
   :'VEZ DE '+nomeDeHtml(jogadorDaView(v,v.pending.playerId));
  else vezTexto=minhaVez?'SUA VEZ':'VEZ DE '+nomeDeHtml(atual);}
 var podePassar=minhaVez&&!!v.active&&!v.pending;
 return '<main class="tela mesa">'+headerHtml(
   pilulaFundoHtml()+
   '<button type="button" class="pilula pilula-convite" data-action="convite" aria-label="Convite"><span class="btn-txt">CONVITE</span></button>'+
   '<button type="button" class="pilula pilula-placar" data-action="placar" aria-label="Placar"><span class="btn-txt">PLACAR</span></button>',
   'Rodada '+v.round)+
  '<div class="linha-vez">'+
   '<div class="vez-info'+(minhaVez||euPego?' minha':'')+
    '" aria-live="polite">'+vezTexto+'</div>'+
   '<button type="button" class="botao passar topo" '+
    'data-action="passar"'+(podePassar?'':' disabled')+
    '><span class="btn-txt">PASSAR A VEZ</span></button></div>'+
  contagensHtml(v)+
  '<section class="centro" id="centro">'+descarte+centro+fim+'</section>'+
  maoHtml+'</main>';}
function cancelarProximaMaoAutomatica(){
 clearTimeout(ui.proximaMaoTimer);
 ui.proximaMaoTimer=null;ui.proximaMaoChave=null;}
/* fim da mão: a próxima começa sozinha depois de ~5s, só no
   aparelho de quem venceu (um aparelho só dispara, sem duplicar);
   o botão Próxima mão continua para adiantar — inclusive de outro
   aparelho, se o do vencedor desconectar */
function agendarProximaMaoAutomatica(){
 var v=ui.view;
 if(!v||v.phase!=='handEnd'||v.handWinnerId!==v.youId){
  cancelarProximaMaoAutomatica();return;}
 var chave=v.hand+'@'+(ui.state?ui.state.seq:0);
 if(ui.proximaMaoChave===chave)return;
 cancelarProximaMaoAutomatica();
 ui.proximaMaoChave=chave;
 ui.proximaMaoTimer=setTimeout(function(){
  ui.proximaMaoTimer=null;ui.proximaMaoChave=null;
  if(!ui.view||ui.view.phase!=='handEnd'||
     ui.view.handWinnerId!==ui.view.youId||
     !ui.peer||!ui.peer.joined)return;
  var r=ui.peer.doAction({type:'nextHand'});
  if(r.ok){refreshView();render();}
  /* outro aparelho adiantou: silêncio, sem toast de erro */
 },5000);}
function renderMesa(){marcarTelaInicio(false);marcarTelaMesa(true);cancelarEmpurraoHome();
 ui.cartasHome=null;var v=ui.view;if(!v)return renderHome();
 $app.innerHTML=mesaHtml(v);atualizarBolinhaStatus();ligarMao();
 executarAnimacaoEntrada();
 agendarProximaMaoAutomatica();}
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
 /* ação remota no meio do arrasto não redesenha e não quebra
    o gesto (como no Pipoca): segura e redesenha ao soltar */
 if(ui.arrastando){ui.renderSegurado=true;return;}
 aplicarEscala();
 if(ui.pendingInvite&&!ui.role)return renderInviteLanding();
 if(!ui.view)return renderHome();
 if(ui.view.phase==='lobby')return renderLobby();
 return renderMesa();}
function openMenuLogo(){
 var v=ui.view;
 var cores=v&&v.players?'<div class="menu-cores">'+v.players.map(function(p){
  return '<span class="menu-cor">'+colorDotHtml(p,v)+nomeDeHtml(p,true)+'</span>';
 }).join('')+'</div>':'';
 openModal('<h2>'+logoHtml('logo-menu')+'</h2>'+cores+
  '<button type="button" class="botao secundario" data-action="alternar-fundo">Fundo da mesa: '+
  (fundoAtual()==='dia'?'dia':'noite')+' — trocar</button>'+
  '<button type="button" class="botao secundario" data-action="como-jogar">Como jogar</button>'+
  (ui.role?'<button type="button" class="botao secundario" data-action="sair">Sair da sala</button>':'')+
  '<button type="button" class="botao fantasma" data-action="fechar-modal">Fechar</button>',
  'menu-logo');}
function openPlacar(){
 var v=ui.view;if(!v)return;
 var linhas=v.players.slice().sort(function(a,b){return a.score-b.score;})
  .map(function(p){
   return '<div class="fim-linha">'+nomeDeHtml(p,true)+
    '<strong>'+p.score+' pts</strong></div>';
  }).join('');
 /* histórico compacto: nomes uma vez no cabeçalho, uma linha
    por mão com os +pts de cada pessoa */
 var historico='';
 if(v.history.length){
  var cols='auto repeat('+v.players.length+',minmax(0,1fr))';
  historico='<div class="historico" style="grid-template-columns:'+cols+'">'+
   '<span></span>'+v.players.map(function(p){
    return '<span class="historico-nome">'+nomeDeHtml(p,true)+'</span>';
   }).join('')+
   v.history.map(function(h){
    return '<span class="historico-mao">Mão '+h.hand+'</span>'+
     v.players.map(function(p){
      return '<span>+'+h.points[p.id]+'</span>';}).join('');
   }).join('')+'</div>';}
 openModal('<h2>Placar</h2>'+linhas+historico+
  '<button type="button" class="botao fantasma" data-action="fechar-modal">Fechar</button>',
  'placar');}
function openComoJogar(aba){
 aba=aba||'regras';
 var regras='<ul class="como-lista">'+
  '<li>54 cartas: 6 cores, números de 1 a 9. Cada pessoa recebe 9. Com 2 pessoas, duas cores inteiras saem do baralho.</li>'+
  '<li>Quem abre a rodada joga <strong>uma carta</strong> no centro.</li>'+
  '<li>Na sua vez, jogue valor <strong>maior</strong> que o da mesa, com a <strong>mesma quantidade</strong> de cartas ou <strong>uma a mais</strong>. Com duas ou mais, todas da <strong>mesma cor</strong> ou do <strong>mesmo número</strong>.</li>'+
  '<li>O valor junta os números do maior para o menor: 2 e 8 valem <strong>82</strong>; 2, 9 e 4 valem <strong>942</strong>.</li>'+
  '<li>Depois de jogar, <strong>pegue uma carta</strong> da jogada que você superou; as outras vão para o descarte.</li>'+
  '<li>Não pode ou não quer? <strong>Passe</strong>. Você continua na rodada.</li>'+
  '<li>Se todos passarem, o centro vai para o descarte e quem fez a última jogada abre a próxima rodada.</li>'+
  '<li>A mão acaba quando alguém fica sem cartas — jogando a última (sem pegar do centro) ou, ao abrir uma rodada, baixando a mão inteira se ela for toda da mesma cor ou do mesmo número.</li>'+
  '<li>Cada carta que sobrou vale <strong>1 ponto</strong>, e ponto é ruim. A próxima mão começa por quem está à esquerda de quem começou a anterior.</li>'+
  '<li>A partida acaba no limite escolhido (1 mão, 10, 15 ou 20 pontos) e vence quem tiver <strong>menos</strong> pontos. Empate divide a vitória.</li></ul>';
 var mexer='<ul class="como-lista">'+
  '<li>Toque nas cartas da sua mão para escolher, mesmo fora da sua vez. Dá para escolher cartas separadas.</li>'+
  '<li><strong>Deslize o dedo</strong> sobre a mão para escolher várias de uma vez: a escolha para na primeira carta que não combina. Deslizar de volta encolhe a escolha.</li>'+
  '<li>Toque em <strong>JOGAR</strong> ou segure as cartas escolhidas e arraste até o centro, soltando lá dentro.</li>'+
  '<li>Para mudar a ordem da mão, levante uma carta e carregue para os lados: as outras abrem espaço e o contorno dourado mostra onde ela encaixa. A escolha não se perde ao reorganizar.</li>'+
  '<li>O conjunto superado fica à direita do atual, inclinado. Toque na carta dele que você quer pegar, ou arraste ela para a sua mão: a marquinha dourada mostra onde ela entra.</li>'+
  '<li><strong>PASSAR A VEZ</strong> fica no topo, ao lado de quem está jogando.</li>'+
  '<li>O leque com número é quantas cartas cada pessoa tem; toque nele para ver o nome dela.</li>'+
  '<li>A carta inclinada no canto é o topo do descarte.</li>'+
  '<li>Quando a mão acaba, a próxima começa sozinha depois de alguns segundos; toque em <strong>Próxima mão</strong> para adiantar.</li>'+
  '<li>Toque no logo ODIN para o menu e nas bolinhas para trocar de cor.</li>'+
  '<li>O fundo da mesa tem modo dia e modo noite, conforme o aparelho; dá para trocar no botão ☀/☾ do topo ou no menu do logo.</li>'+
  '<li>No teclado: setas andam pelas cartas, Enter ou Espaço escolhe, Shift com setas muda a ordem.</li></ul>';
 openModal('<h2>Como jogar</h2><div class="abas">'+
  '<button type="button" class="aba'+(aba==='regras'?' atual':'')+
  '" data-action="como-aba" data-aba="regras">Regras do jogo</button>'+
  '<button type="button" class="aba'+(aba==='mexer'?' atual':'')+
  '" data-action="como-aba" data-aba="mexer">Como mexer na tela</button></div>'+
  '<div class="como-corpo">'+(aba==='regras'?regras:mexer)+'</div>'+
  '<button type="button" class="botao fantasma" data-action="fechar-modal">Fechar</button>',
  'como');}
/* ---------------- Ações e gestos ---------------- */
/* ---------------- Seleção e gestos ----------------
   Seleção estilo Nanatoridori (deslizar selecionando, toque
   estende/encolhe pelas pontas), reorganizar estilo Pipoca
   (carta segue o dedo, vizinhas abrem espaço, contorno de
   destino) e arrastar o conjunto até o centro pra jogar.
   Arbitragem: deslizar dentro da faixa da mão seleciona;
   levantar pra fora da faixa carrega — de lado reorganiza,
   até o centro joga. */
function escalaAtualOdin(){
 return escalaTela(Math.min(window.innerWidth||393,900),
  window.innerHeight||852);}
function pintarSelecaoMao(){
 document.querySelectorAll('.mao-carta').forEach(function(el){
  var i=Number(el.getAttribute('data-indice'));
  var on=ui.selecionadas.indexOf(i)>=0;
  el.classList.toggle('selecionada',on);
  el.setAttribute('aria-pressed',on);
  el.style.zIndex=on?5:'';});
 }
function selContigua(sel){
 for(var k=1;k<sel.length;k++)if(sel[k]!==sel[k-1]+1)return false;
 return true;}
function tocarCarta(i){
 var v=ui.view;
 if(!v||!v.you||v.phase!=='playing'||!v.you.hand[i])return;
 var sel=ui.selecionadas.slice(),pos=sel.indexOf(i);
 if(pos>=0)sel.splice(pos,1); /* toque de novo tira da seleção */
 else if(!sel.length)sel=[i];
 else if(selContigua(sel)&&(i===sel[0]-1||i===sel[sel.length-1]+1)){
  /* vizinha do trecho: estende se combina, senão recomeça nela */
  var cards=sel.concat(i).map(function(j){return v.you.hand[j];});
  sel=mesmoGrupo(cards)?sel.concat(i):[i];
 }else sel.push(i); /* carta separada: alterna, como antes */
 ui.selecionadas=sel.sort(function(a,b){return a-b;});
 renderMesa();}
function selecionarDeslizando(ancora,alvo){
 var v=ui.view;if(!v||!v.you)return;
 var hand=v.you.hand;if(!hand[ancora]||!hand[alvo])return;
 var passo=alvo>=ancora?1:-1,fim=ancora;
 /* critério trava na segunda carta: mesma cor ou mesmo número;
    se ela satisfaz os dois, vale qualquer um até o trecho quebrar */
 var porCor=true,porNumero=true;
 while(fim!==alvo){
  var prox=hand[fim+passo];if(!prox)break;
  var corOk=porCor&&prox.color===hand[ancora].color;
  var numOk=porNumero&&prox.value===hand[ancora].value;
  if(!corOk&&!numOk)break; /* para na primeira incompatível */
  porCor=corOk;porNumero=numOk;fim+=passo;}
 var sel=[];
 for(var i=Math.min(ancora,fim);i<=Math.max(ancora,fim);i++)sel.push(i);
 ui.selecionadas=sel;pintarSelecaoMao();}
function cartaMaoSobX(x){
 var cartas=document.querySelectorAll('.mao-carta');
 var melhor=-1,dist=1e9;
 cartas.forEach(function(el,i){
  var r=el.getBoundingClientRect();
  var d=Math.abs(x-(r.left+r.width/2));
  if(d<dist){dist=d;melhor=i;}});
 return melhor;}
function indiceInsercaoMao(x){
 var cartas=document.querySelectorAll('.mao-carta');
 for(var i=0;i<cartas.length;i++){
  var r=cartas[i].getBoundingClientRect();
  if(x<r.left+r.width/2)return i;}
 return cartas.length;}
function mostrarMarcaInsercao(x,y){
 var marca=document.getElementById('marca-insercao');
 var mao=document.getElementById('mao');
 if(!marca||!mao)return -1;
 var r=mao.getBoundingClientRect(),esc=escalaAtualOdin();
 var dentro=y>r.top-70*esc&&y<r.bottom+40*esc&&
  x>r.left-30*esc&&x<r.right+30*esc;
 if(!dentro){marca.style.display='none';return -1;}
 var idx=indiceInsercaoMao(x);
 var cartas=document.querySelectorAll('.mao-carta'),left;
 if(!cartas.length)left=r.width/2;
 else if(idx>=cartas.length){
  var lr=cartas[cartas.length-1].getBoundingClientRect();
  left=lr.right-r.left+4;}
 else{var cr=cartas[idx].getBoundingClientRect();
  left=cr.left-r.left-4;}
 marca.style.left=left+'px';marca.style.display='block';
 return idx;}
function esconderMarcaInsercao(){
 var marca=document.getElementById('marca-insercao');
 if(marca)marca.style.display='none';}
function cloneVoandoEl(el){
 var r=el.getBoundingClientRect();
 var clone=el.cloneNode(true);
 clone.classList.remove('arrastando-carta','selecionada');
 clone.classList.add('voando');
 clone.removeAttribute('data-action');
 clone.removeAttribute('tabindex');
 clone.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+
  r.width+'px;height:'+r.height+'px;margin:0;transform:'+
  getComputedStyle(el).transform;
 document.body.appendChild(clone);
 return clone;}
function voarCloneAte(clone,destinoEl){
 if(!destinoEl||movimentoReduzidoHome()){clone.remove();return;}
 var para=destinoEl.getBoundingClientRect();
 destinoEl.style.visibility='hidden';
 requestAnimationFrame(function(){
  clone.style.transition='left .36s cubic-bezier(.3,.7,.3,1),'+
   'top .36s cubic-bezier(.3,.7,.3,1),width .36s ease,'+
   'height .36s ease,transform .36s ease';
  clone.style.left=para.left+'px';clone.style.top=para.top+'px';
  clone.style.width=para.width+'px';
  clone.style.height=para.height+'px';
  clone.style.transform=getComputedStyle(destinoEl).transform;});
 setTimeout(function(){clone.remove();
  destinoEl.style.visibility='';},400);}
/* entrada do oponente estilo Nanatoridori: clones voam da
   esquerda em cascata, o superado desliza pra direita, as
   cartas reais ficam ocultas até os clones pousarem */
function executarAnimacaoEntrada(){
 if(ui.animEntradaPendente==null)return;
 var seq=ui.animEntradaPendente;
 ui.animEntradaPendente=null;ui.animEntradaChave=seq;
 var atuais=document.querySelectorAll('.bando-atual .bando-carta');
 var anteriores=document.querySelectorAll(
  '.bando-anterior .bando-carta');
 function revelar(){
  document.querySelectorAll('.animando-entrada').forEach(
   function(el){el.classList.remove('animando-entrada');});}
 if(!atuais.length||movimentoReduzidoHome()||!atuais[0].animate){
  revelar();return;}
 var esc=escalaAtualOdin(),clones=[];
 atuais.forEach(function(el,i){
  var clone=cloneVoandoEl(el);clones.push(clone);
  var base=getComputedStyle(el).transform;
  clone.animate([
   {transform:'translate('+(-330*esc)+'px,'+(18*esc)+
     'px) rotate(-7deg) '+base,opacity:0},
   {transform:'translate('+(-165*esc)+'px,'+(-8*esc)+
     'px) rotate(-3deg) '+base,opacity:1,offset:.45},
   {transform:base,opacity:1}],
   {duration:760,delay:i*45,easing:'cubic-bezier(.22,.9,.28,1)',
    fill:'both'});});
 if(anteriores.length){
  var bandoAtual=document.querySelector('.bando-atual');
  var larguraAtual=bandoAtual?bandoAtual.getBoundingClientRect().width:0;
  var desloc=-(larguraAtual/2+24*esc);
  anteriores.forEach(function(el,i){
   var clone=cloneVoandoEl(el);clones.push(clone);
   var base=getComputedStyle(el).transform;
   clone.animate([
    {transform:'translate('+desloc+'px,'+(10*esc)+
      'px) scale(1.18) '+base,opacity:1},
    {transform:base,opacity:1}],
    {duration:760,delay:i*45,easing:'cubic-bezier(.22,.9,.28,1)',
     fill:'both'});});}
 setTimeout(function(){
  var rotulo=document.querySelector('.rotulo-dono');
  if(rotulo)rotulo.classList.remove('animando-entrada');},500);
 setTimeout(function(){
  clones.forEach(function(c){c.remove();});revelar();},
  760+Math.max(0,atuais.length-1)*45+40);}
function jogarSelecionadas(){
 var v=ui.view;if(!v||!selecaoValida(v))return false;
 var idx=ui.selecionadas.slice();ui.selecionadas=[];
 return doAction({type:'play',indices:idx});}
var arrasto=null,suprimirCliqueAte=0;
function anguloMao(i,n){return (i-(n-1)/2)*3.2;}
function ligarMao(){
 var mao=document.getElementById('mao');if(!mao)return;
 var cartas=Array.prototype.slice.call(
  mao.querySelectorAll('.mao-carta'));
 var n=cartas.length;
 function centros(){
  return cartas.map(function(el){
   var r=el.getBoundingClientRect();return r.left+r.width/2;});}
 function desenharDestino(a){
  var ordem=cartas.map(function(_,j){return j;});
  ordem.splice(a.indice,1);ordem.splice(a.alvo,0,a.indice);
  ordem.forEach(function(j,slot){
   if(j===a.indice)return;
   cartas[j].style.transform='translateX('+((slot-j)*a.passo)+
    'px) rotate('+anguloMao(slot,n)+'deg)';
   cartas[j].style.zIndex=slot+1;});
  if(a.contorno){
   a.contorno.style.left=(a.centros[a.alvo]-a.larguraCarta/2-
    a.maoRect.left)+'px';
   a.contorno.style.top=a.topoCarta+'px';
   a.contorno.style.transform='rotate('+
    anguloMao(a.alvo,n)+'deg)';}}
 function iniciarCarregar(a,submodo,ev){
  a.modo='carregar';a.submodo=submodo;
  if(submodo==='jogar'){
   if(ui.selecionadas.indexOf(a.indice)<0){
    /* vizinha que estende o trecho: o conjunto estendido joga */
    if(a.estende){
     ui.selecionadas=a.selAntes.concat(a.indice)
      .sort(function(x,y){return x-y;});
    }else ui.selecionadas=[a.indice];
    pintarSelecaoMao();}
   a.grupo=ui.selecionadas.slice();
   a.grupo.forEach(function(j){
    cartas[j].classList.add('arrastando-grupo');});
   var centro=document.getElementById('centro');
   if(centro){centro.classList.add('zona-soltar');
    centro.classList.toggle('zona-valida',selecaoValida(ui.view));}
  }else{
   a.el.classList.add('arrastando-carta');
   a.contorno=document.createElement('span');
   a.contorno.className='contorno-destino';
   a.contorno.setAttribute('aria-hidden','true');
   a.contorno.style.width=a.larguraCarta+'px';
   a.contorno.style.height=a.alturaCarta+'px';
   mao.appendChild(a.contorno);
   desenharDestino(a);}}
 function limparCarregar(a){
  var centro=document.getElementById('centro');
  if(centro)centro.classList.remove('zona-soltar','zona-valida',
   'sobre-centro');
  if(a.contorno){a.contorno.remove();a.contorno=null;}
  cartas.forEach(function(el){
   el.classList.remove('arrastando-grupo','arrastando-carta');});}
 function encerrar(a){
  arrasto=null;ui.arrastando=false;
  var segurado=ui.renderSegurado;ui.renderSegurado=false;
  return segurado;}
 cartas.forEach(function(el){
  el.addEventListener('pointerdown',function(ev){
   destravarAudioVez();
   if(arrasto||(ev.button!=null&&ev.button!==0))return;
   var v=ui.view;if(!v||!v.you||v.phase!=='playing')return;
   var i=Number(el.getAttribute('data-indice'));
   var sel=ui.selecionadas.slice(),jaSel=sel.indexOf(i)>=0;
   var ancora=i,estende=false;
   if(jaSel&&selContigua(sel)&&sel.length>1)
    ancora=i===sel[0]?sel[sel.length-1]:sel[0];
   else if(!jaSel&&sel.length&&selContigua(sel)&&
     (i===sel[0]-1||i===sel[sel.length-1]+1)){
    var cards=sel.concat(i).map(function(j){return v.you.hand[j];});
    if(mesmoGrupo(cards)){estende=true;
     ancora=i<sel[0]?sel[sel.length-1]:sel[0];}}
   var r=el.getBoundingClientRect();
   var cs=centros();
   arrasto={tipo:'mao',indice:i,uid:el.getAttribute('data-uid'),el:el,id:ev.pointerId,
    x0:ev.clientX,y0:ev.clientY,dx:0,dy:0,moved:false,
    modo:null,submodo:null,ancora:ancora,jaSel:jaSel,
    estende:estende,selAntes:sel,
    bandoSelecionado:jaSel||estende,
    maoRect:mao.getBoundingClientRect(),centros:cs,
    passo:n>1?Math.abs(cs[1]-cs[0]):r.width,
    larguraCarta:r.width,alturaCarta:r.height,
    topoCarta:r.top-mao.getBoundingClientRect().top,
    alvo:i,contorno:null,grupo:null};
   ui.arrastando=true;
   try{el.setPointerCapture(ev.pointerId);}catch(e){}});
  el.addEventListener('pointermove',function(ev){
   var a=arrasto;
   if(!a||a.tipo!=='mao'||a.el!==el||ev.pointerId!==a.id)return;
   a.dx=ev.clientX-a.x0;a.dy=ev.clientY-a.y0;
   if(!a.moved){
    if(Math.hypot(a.dx,a.dy)<10)return;
    a.moved=true;}
   ev.preventDefault();
   var esc=escalaAtualOdin();
   if(a.modo!=='carregar'){
    if(a.dy<-46*esc){
     /* levantou pra fora da faixa: carrega. Segurando o
        conjunto pra cima joga; de lado reorganiza */
     iniciarCarregar(a,
      a.bandoSelecionado&&-a.dy>Math.abs(a.dx)
       ?'jogar':'reorganizar',ev);
    }else{
     a.modo='deslizar';
     var alvo=cartaMaoSobX(ev.clientX);
     if(alvo>=0)selecionarDeslizando(a.ancora,alvo);
     return;}}
   if(a.modo==='carregar'){
    /* troca de ideia no meio, com histerese (Pipoca) */
    if(a.submodo==='reorganizar'&&a.bandoSelecionado&&
       a.dy<-80*esc&&-a.dy>Math.abs(a.dx)*1.2){
     limparCarregar(a);iniciarCarregar(a,'jogar',ev);
    }else if(a.submodo==='jogar'&&a.dy>-25*esc&&
       Math.abs(a.dx)>35){
     limparCarregar(a);iniciarCarregar(a,'reorganizar',ev);}
    if(a.submodo==='jogar'){
     a.grupo.forEach(function(j){
      cartas[j].style.transform='translate('+a.dx+'px,'+a.dy+
       'px) rotate('+anguloMao(j,n)+'deg) scale(1.04)';
      cartas[j].style.zIndex=40+j;});
     var centro=document.getElementById('centro');
     if(centro){var rc=centro.getBoundingClientRect();
      centro.classList.toggle('sobre-centro',
       ev.clientX>=rc.left&&ev.clientX<=rc.right&&
       ev.clientY>=rc.top&&ev.clientY<=rc.bottom);}
    }else{
     a.el.style.transform='translate('+a.dx+'px,'+a.dy+
      'px) rotate(-2deg) scale(1.03)';
     a.el.style.zIndex=50;
     var centroX=a.centros[a.indice]+a.dx;
     var alvo2=Math.max(0,Math.min(n-1,
      Math.round((centroX-a.centros[0])/a.passo)));
     if(alvo2!==a.alvo){a.alvo=alvo2;desenharDestino(a);}}}});
  function soltar(ev){
   var a=arrasto;
   if(!a||a.tipo!=='mao'||a.el!==el||ev.pointerId!==a.id)return;
   var segurado=encerrar(a);
   if(!a.moved){tocarCarta(a.indice);return;}
   suprimirCliqueAte=Date.now()+400;
   if(a.modo==='deslizar'){renderMesa();return;}
   if(a.modo!=='carregar'){renderMesa();return;}
   if(a.submodo==='jogar'){
    limparCarregar(a);
    var centro=document.getElementById('centro');
    var rc=centro?centro.getBoundingClientRect():null;
    var dentro=rc&&ev.clientX>=rc.left-10&&
     ev.clientX<=rc.right+10&&ev.clientY>=rc.top-10&&
     ev.clientY<=rc.bottom+10;
    if(dentro){
     var erro=erroSelecao(ui.view);
     if(!erro){jogarSelecionadas();return;}
     toast(erro);}
    renderMesa();return;}
   /* reorganizar: voa até o slot, seleção preservada por uid */
   var clone=cloneVoandoEl(a.el);
   limparCarregar(a);
   if(a.alvo!==a.indice&&ui.view&&ui.view.you){
    var uids=ui.view.you.hand.map(function(c){return c.uid;});
    var de=uids.indexOf(a.uid);
    if(de<0){renderMesa();clone.remove();return;}
    var movida=uids.splice(de,1)[0];
    uids.splice(a.alvo,0,movida);
    doAction({type:'reorder',uids:uids});
   }else renderMesa();
   var destino=document.querySelector(
    '.mao-carta[data-indice="'+a.alvo+'"]');
   voarCloneAte(clone,destino);}
  el.addEventListener('pointerup',soltar);
  el.addEventListener('pointercancel',function(ev){
   var a=arrasto;
   if(!a||a.tipo!=='mao'||a.el!==el||ev.pointerId!==a.id)return;
   encerrar(a);limparCarregar(a);renderMesa();});
  el.addEventListener('keydown',function(ev){
   var i=Number(el.getAttribute('data-indice'));
   if(ev.key==='Enter'||ev.key===' '){
    ev.preventDefault();tocarCarta(i);
    var novo=document.querySelector(
     '.mao-carta[data-indice="'+i+'"]');
    if(novo)novo.focus();}
   else if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){
    ev.preventDefault();
    var dir=ev.key==='ArrowLeft'?-1:1;
    if(ev.shiftKey){
     var destino=i+dir;
     if(destino<0||destino>=n||!ui.view||!ui.view.you)return;
     var uids=ui.view.you.hand.map(function(c){return c.uid;});
     var tmp=uids[i];uids[i]=uids[destino];uids[destino]=tmp;
     doAction({type:'reorder',uids:uids});
     var alvoEl=document.querySelector(
      '.mao-carta[data-indice="'+destino+'"]');
     if(alvoEl)alvoEl.focus();
    }else{
     var prox=cartas[Math.max(0,Math.min(n-1,i+dir))];
     if(prox)prox.focus();}}});});
 /* pegar do superado: toque rápido pega; arrastar pra mão
    escolhe a posição com a marca dourada (Nanatoridori) */
 document.querySelectorAll(
  '.bando-anterior.tocavel .bando-carta').forEach(function(el){
  el.addEventListener('pointerdown',function(ev){
   destravarAudioVez();
   if(arrasto||(ev.button!=null&&ev.button!==0))return;
   arrasto={tipo:'pendente',el:el,id:ev.pointerId,
    uid:el.getAttribute('data-uid'),
    x0:ev.clientX,y0:ev.clientY,moved:false,idx:-1};
   ui.arrastando=true;
   try{el.setPointerCapture(ev.pointerId);}catch(e){}});
  el.addEventListener('pointermove',function(ev){
   var a=arrasto;
   if(!a||a.tipo!=='pendente'||a.el!==el||ev.pointerId!==a.id)return;
   var dx=ev.clientX-a.x0,dy=ev.clientY-a.y0;
   if(!a.moved){
    if(Math.hypot(dx,dy)<10)return;
    a.moved=true;el.classList.add('arrastando-carta');}
   ev.preventDefault();
   el.style.transform='translate('+dx+'px,'+dy+
    'px) rotate(6deg) scale(1.05)';
   el.style.zIndex=50;
   a.idx=mostrarMarcaInsercao(ev.clientX,ev.clientY);});
  el.addEventListener('pointerup',function(ev){
   var a=arrasto;
   if(!a||a.tipo!=='pendente'||a.el!==el||ev.pointerId!==a.id)return;
   encerrar(a);esconderMarcaInsercao();
   if(!a.moved)return; /* clique pega, como antes */
   suprimirCliqueAte=Date.now()+400;
   if(a.idx>=0)doAction({type:'pickup',uid:a.uid,position:a.idx});
   else renderMesa();});
  el.addEventListener('pointercancel',function(ev){
   var a=arrasto;
   if(!a||a.tipo!=='pendente'||a.el!==el||ev.pointerId!==a.id)return;
   encerrar(a);esconderMarcaInsercao();renderMesa();});
  el.addEventListener('keydown',function(ev){
   if(ev.key==='Enter'||ev.key===' '){
    ev.preventDefault();
    doAction({type:'pickup',uid:el.getAttribute('data-uid')});}});});}
document.addEventListener('click',function(ev){
 destravarAudioVez();
 if(Date.now()<suprimirCliqueAte)return;
 var carta=ev.target.closest?ev.target.closest('.mao-carta'):null;
 if(carta){
  tocarCarta(Number(carta.getAttribute('data-indice')));return;}
 var btn=ev.target.closest?ev.target.closest('[data-action]'):null;
 if(btn&&btn.hasAttribute('data-exige-nome')&&
    !nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName())){
  avisarFaltaNome();return;}
 if(!btn){
  if(ev.target===$modal&&!ui.modalFixo)closeModal();
  return;}
 var acao=btn.getAttribute('data-action');
 switch(acao){
 case 'menu-logo':openMenuLogo();break;
 case 'alternar-fundo':
  ui.fundo=fundoAtual()==='dia'?'noite':'dia';
  try{localStorage.setItem('odin-fundo',ui.fundo);}catch(e){}
  aplicarFundo();openMenuLogo();break;
 case 'alternar-fundo-topo':
  ui.fundo=fundoAtual()==='dia'?'noite':'dia';
  try{localStorage.setItem('odin-fundo',ui.fundo);}catch(e){}
  aplicarFundo();if(ui.view)renderMesa();break;
 case 'fechar-modal':closeModal();break;
 case 'como-jogar':openComoJogar('regras');break;
 case 'como-aba':openComoJogar(btn.getAttribute('data-aba'));break;
 case 'placar':openPlacar();break;
 case 'convite':openInviteModal();break;
 case 'sair':closeModal();sairDaSala();break;
 case 'inicio-entrar':{
  ui.inicioAberto=ui.inicioAberto==='entrar'?null:'entrar';renderHome();
  var foco=document.getElementById('codigo');
  if(foco&&ui.inicioAberto==='entrar')foco.focus();
  break;}
 case 'continuar-salva':continuarSalva();break;
 case 'criar':criarSala();break;
 case 'entrar-com-codigo':
  if(nomePreenchido(ui.nomeDigitado!=null?ui.nomeDigitado:myName()))
   enterByCode(ui.codigoDigitado);
  else avisarFaltaNome();
  break;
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
 case 'jogar':jogarSelecionadas();break;
 case 'passar':doAction({type:'pass'});break;
 case 'pegar-carta':
  doAction({type:'pickup',uid:btn.getAttribute('data-uid')});break;
 case 'quem-contagem':{
  var p=jogadorDaView(ui.view,btn.getAttribute('data-id'));
  if(p)toastHtml(nomeDeHtml(p,true),2600);
  break;}
 case 'proxima-mao':cancelarProximaMaoAutomatica();
  doAction({type:'nextHand'});break;
 case 'nova-partida':doAction({type:'newMatch'});break;
 }});
window.addEventListener('resize',function(){aplicarEscala();});
if(window.screen&&window.screen.orientation&&
   window.screen.orientation.addEventListener)
 window.screen.orientation.addEventListener('change',
  function(){aplicarEscala();});
/* v9: foco marca teclado aberto e reavalia o aviso de virar;
   sem redesenhar, o campo focado não é substituído. */
document.addEventListener('focusin',function(ev){
 if(ev.target&&ev.target.matches&&ev.target.matches('input,textarea')){
  document.body.classList.add('teclado-aberto');aplicarEscala();}});
document.addEventListener('focusout',function(ev){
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
