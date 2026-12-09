import {discardConfigSchema,RUNE_COLORS,RUNE_DRAW_VALUES,isRuneDraw,runeComboKind} from '@confrade/shared';
import type {DiscardMove,RuneCard} from '@confrade/shared';
import {createRuneDeck,runePoints} from './deck.js';
import {advance,currentHand,drawCards,legalRune,nextIndex} from './rules.js';
import {recordRuneEvent} from './events.js';
import {DiscardError} from './types.js';
import type {DiscardCreation,DiscardRoster,DiscardRound,DiscardState,RuneRandom} from './types.js';
function validateDeck(settings:DiscardCreation['settings'],deck:readonly RuneCard[]) {
  const expected=createRuneDeck(settings).length;
  if(deck.length!==expected||new Set(deck.map(card=>card.id)).size!==expected) throw new Error('Baralho inválido');
}
function playableCombo(state:DiscardState,hand:ReturnType<typeof currentHand>,ids:readonly string[]):RuneCard[]|null {
  const cards=ids.map(id=>hand.cards.find(card=>card.id===id));
  if(!cards.every(card=>card!==undefined)||!cards[0]||!legalRune(state,hand,cards[0])||!runeComboKind(cards,state.config.fast)) return null;
  return cards;
}
function makeRound(id:string,number:number,players:readonly DiscardRoster[],deck:readonly RuneCard[]):DiscardRound {
  const pile=deck.map(c=>({...c}));
  const hands=players.map(p=>({id:p.id,nickname:p.nickname,cards:[] as RuneCard[],announced:false,withdrawn:false}));
  for(let deal=0;deal<7;deal++) for(const player of hands) {const card=pile.shift();if(!card) throw new Error('Baralho insuficiente');player.cards.push(card);}
  const numeric=pile.findIndex(c=>c.color!==null&&!['skip','reverse','draw-two'].includes(c.value));
  if(numeric<0) throw new Error('Baralho sem abertura numérica');const top=pile.splice(numeric,1)[0]!;
  return {id,number,revision:1,eventSequence:0,events:[],turn:1,phase:'playing',players:hands,currentIndex:(number-1)%players.length,direction:1,color:top.color!,drawPile:pile,discardPile:[top],pendingDraw:0,lastDrawValue:null,hasDrawn:false,drawnCardId:null,winnerId:null,pointsAwarded:0,lastEvent:'Sete cartas distribuídas. A mesa está aberta.',cancelled:false};
}
function close(state:DiscardState,reason:string) {
  state.phase='finished';state.endReason=reason;
  const active=state.players.filter(p=>!p.withdrawn);const best=Math.max(...active.map(p=>p.points));
  state.winnerIds=state.completedRounds===0?[]:state.config.mode==='single'&&state.round.winnerId?[state.round.winnerId]:active.filter(p=>p.points===best).map(p=>p.id);
}
function finish(state:DiscardState,winnerId:string|null) {
  const r=state.round;r.phase='finished';r.winnerId=winnerId;r.hasDrawn=false;r.drawnCardId=null;r.pendingDraw=0;
  if(!winnerId){r.cancelled=true;close(state,'insufficient-players');return;}
  const winner=state.players.find(p=>p.id===winnerId)!;
  const points=r.players.filter(p=>p.id!==winnerId).reduce((sum,p)=>sum+p.cards.reduce((n,c)=>n+runePoints(c),0),0);
  r.pointsAwarded=state.config.mode==='championship'?points:0;winner.points+=r.pointsAwarded;state.completedRounds+=1;
  r.lastEvent=`${winner.nickname} venceu a rodada${r.pointsAwarded?` e ganhou ${r.pointsAwarded} pontos`:''}.`;
  if(state.config.mode==='single') close(state,'single');
  else if(state.players.filter(p=>!p.withdrawn).length<2) close(state,'insufficient-players');
  else if(state.config.ending==='rounds'&&state.completedRounds>=state.config.rounds) close(state,'rounds');
  else if(state.config.ending==='target'&&winner.points>=state.config.targetPoints) close(state,'target');
}
export function createDiscard(config:DiscardCreation,players:readonly DiscardRoster[]):DiscardState {
  if(players.length<2||players.length>10||new Set(players.map(p=>p.id)).size!==players.length) throw new DiscardError('INVALID_ROSTER');
  const settings=discardConfigSchema.parse(config.settings);
  validateDeck(settings,config.deck);
  return {id:config.id,config:settings,phase:'active',players:players.map(p=>({...p,points:0,withdrawn:false})),round:makeRound(config.roundId,1,players,config.deck),completedRounds:0,winnerIds:[],endReason:null};
}
export function nextDiscardRound(state:DiscardState,id:string,deck:readonly RuneCard[]):DiscardState {
  if(state.phase!=='active') throw new DiscardError('MATCH_FINISHED');if(state.round.phase!=='finished') throw new DiscardError('ILLEGAL_MOVE');
  const players=state.players.filter(p=>!p.withdrawn);if(players.length<2) throw new DiscardError('INVALID_ROSTER');
  validateDeck(state.config,deck);
  const next=structuredClone(state);next.round=makeRound(id,state.round.number+1,players,deck);return next;
}
export function actDiscard(state:DiscardState,actorId:string,move:DiscardMove,random:RuneRandom):DiscardState {
  if(state.phase!=='active'||state.round.phase!=='playing') throw new DiscardError('ROUND_NOT_PLAYING');
  if(!state.round.players.some(p=>p.id===actorId&&!p.withdrawn)) throw new DiscardError('NOT_A_PLAYER');
  if(currentHand(state).id!==actorId) throw new DiscardError('NOT_YOUR_TURN');
  const next=structuredClone(state);const r=next.round;const hand=currentHand(next);
  if(move.type==='announce') {
    const canLeaveOne=move.cardIds?hand.cards.length-move.cardIds.length===1&&playableCombo(next,hand,move.cardIds):hand.cards.length===2&&hand.cards.some(card=>legalRune(next,hand,card));
    if(hand.announced||!canLeaveOne) throw new DiscardError('ILLEGAL_MOVE');hand.announced=true;recordRuneEvent(r,{kind:'announce',playerId:hand.id});r.lastEvent=`${hand.nickname} anunciou: última carta!`;
  } else if(move.type==='pass') {
    if(!r.hasDrawn||r.pendingDraw>0) throw new DiscardError('ILLEGAL_MOVE');recordRuneEvent(r,{kind:'pass',playerId:hand.id});r.lastEvent=`${hand.nickname} passou.`;advance(next);
  } else if(move.type==='draw') {
    if(r.pendingDraw>0) {const debt=r.pendingDraw;const drawn=drawCards(next,hand,debt,random);r.pendingDraw=0;r.lastDrawValue=null;r.lastEvent=`${hand.nickname} comprou ${drawn.length} cartas e passou.`;advance(next);}
    else {
      if(r.hasDrawn||(!next.config.voluntaryDraw&&hand.cards.some(c=>legalRune(next,hand,c)))) throw new DiscardError('ILLEGAL_MOVE');
      const drawn=drawCards(next,hand,1,random);r.lastEvent=`${hand.nickname} comprou ${drawn.length} carta.`;
      r.hasDrawn=true;r.drawnCardId=drawn[0]?.id??null;
      if(!hand.cards.some(card=>legalRune(next,hand,card))) advance(next);
    }
  } else {
    const first=move.type==='play'?hand.cards.find(card=>card.id===move.cardId):undefined;
    const cards=move.type==='combo'?playableCombo(next,hand,move.cardIds):first&&legalRune(next,hand,first)?[first]:null;
    if(!cards) throw new DiscardError('ILLEGAL_MOVE');
    const color=move.type==='play'?move.color:undefined;
    const card=cards.at(-1)!;
    if(card.color===null?(!color||!RUNE_COLORS.includes(color)):color!==undefined) throw new DiscardError('ILLEGAL_MOVE');
    const played=new Set(cards.map(playedCard=>playedCard.id));
    hand.cards=hand.cards.filter(held=>!played.has(held.id));
    for(const playedCard of cards) {
      r.discardPile.push(playedCard);
      r.color=playedCard.color??color!;
      recordRuneEvent(r,{kind:'play',playerId:hand.id,card:{...playedCard},...(playedCard.color===null?{color:r.color}:{})});
    }
    r.hasDrawn=false;r.drawnCardId=null;
    const announced=hand.announced;hand.announced=hand.cards.length===1&&announced;
    r.lastEvent=hand.nickname+(cards.length===1?' jogou uma carta.':' combinou '+cards.length+' cartas.');
    if(hand.cards.length===1&&next.config.announceRequired&&!announced) {const penalty=drawCards(next,hand,next.config.missedPenalty,random);r.lastEvent=`${hand.nickname} esqueceu o anúncio e comprou ${penalty.length} cartas.`;}
    if(isRuneDraw(card.value)) {r.pendingDraw+=RUNE_DRAW_VALUES[card.value]*cards.length;r.lastDrawValue=card.value;}
    if(hand.cards.length===0) {
      if(r.pendingDraw) {drawCards(next,r.players[nextIndex(r)]!,r.pendingDraw,random);r.pendingDraw=0;r.lastDrawValue=null;}
      finish(next,hand.id);
    } else if(isRuneDraw(card.value)) {
      if(next.config.stacking==='off') {drawCards(next,r.players[nextIndex(r)]!,r.pendingDraw,random);r.pendingDraw=0;r.lastDrawValue=null;advance(next,2);}else advance(next);
    } else if(card.value==='skip') advance(next,1+cards.length);
    else if(card.value==='reverse'&&cards.length%2===1) {r.direction=r.direction===1?-1:1;advance(next,r.players.filter(p=>!p.withdrawn).length===2?2:1);}
    else advance(next);
  }
  r.revision+=1;return next;
}
export function forceDiscardTurn(state:DiscardState,random:RuneRandom,timedOut=false):DiscardState {
  if(state.round.phase!=='playing') throw new DiscardError('ROUND_NOT_PLAYING');
  const next=structuredClone(state);const r=next.round;const hand=currentHand(next);
  const count=r.pendingDraw||(!timedOut&&!r.hasDrawn?1:0);const drawn=drawCards(next,hand,count,random);r.pendingDraw=0;r.lastDrawValue=null;r.lastEvent=drawn.length?`${hand.nickname} comprou ${drawn.length} cartas e passou.`:`${hand.nickname} passou por tempo esgotado.`;recordRuneEvent(r,{kind:'pass',playerId:hand.id});advance(next);r.revision+=1;return next;
}
export function withdrawDiscard(state:DiscardState,id:string):DiscardState {
  if(state.phase!=='active') return state;
  const next=structuredClone(state);const player=next.players.find(p=>p.id===id);if(!player||player.withdrawn) return state;
  player.withdrawn=true;recordRuneEvent(next.round,{kind:'withdraw',playerId:id});const hand=next.round.players.find(p=>p.id===id);if(hand) hand.withdrawn=true;
  const active=next.round.players.filter(p=>!p.withdrawn);
  if(next.round.phase==='playing') {if(active.length<=1) finish(next,active[0]?.id??null);else if(currentHand(next).id===id) advance(next);next.round.revision+=1;}
  else if(next.players.filter(p=>!p.withdrawn).length<2) close(next,'insufficient-players');
  return next;
}
export function endDiscard(state:DiscardState):DiscardState {
  if(state.phase!=='active') throw new DiscardError('MATCH_FINISHED');const next=structuredClone(state);
  if(next.round.phase==='playing') {next.round.phase='finished';next.round.cancelled=true;next.round.winnerId=null;next.round.lastEvent='Rodada cancelada pelo anfitrião.';next.round.revision+=1;}
  close(next,'manual');return next;
}
