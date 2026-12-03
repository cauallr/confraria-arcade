import {shuffle} from '@confrade/game-core';
import {recordRuneEvent} from './events.js';
import type {RuneCard} from '@confrade/shared';
import type {DiscardRound,DiscardState,RuneHand,RuneRandom} from './types.js';
export function currentHand(state:DiscardState):RuneHand {return state.round.players[state.round.currentIndex]!;}
export function nextIndex(round:DiscardRound,steps=1):number {
  let index=round.currentIndex;
  for(let step=0;step<steps;step++) for(let guard=0;guard<round.players.length;guard++) {index=(index+round.direction+round.players.length)%round.players.length;if(!round.players[index]!.withdrawn) break;}
  return index;
}
export function advance(state:DiscardState,steps=1) {const r=state.round;r.currentIndex=nextIndex(r,steps);r.turn+=1;r.hasDrawn=false;r.drawnCardId=null;}
export function drawCards(state:DiscardState,hand:RuneHand,count:number,random:RuneRandom):RuneCard[] {
  const drawn:RuneCard[]=[];const r=state.round;
  for(let i=0;i<count;i++) {
    if(r.drawPile.length===0&&r.discardPile.length>1) {const top=r.discardPile.at(-1)!;r.drawPile=shuffle(r.discardPile.slice(0,-1),random);r.discardPile=[top];}
    const card=r.drawPile.shift();if(!card) break;hand.cards.push(card);drawn.push(card);
  }
  if(drawn.length) {hand.announced=false;recordRuneEvent(r,{kind:'draw',playerId:hand.id,count:drawn.length});}return drawn;
}
export function legalRune(state:DiscardState,hand:RuneHand,card:RuneCard):boolean {
  const r=state.round;
  if(state.phase!=='active'||r.phase!=='playing'||currentHand(state).id!==hand.id||hand.withdrawn) return false;
  if(r.hasDrawn&&r.drawnCardId!==card.id) return false;
  if(card.value==='wild-four'&&hand.cards.some(c=>c.color===r.color)) return false;
  const top=r.discardPile.at(-1)!;
  if(r.pendingDraw>0) return state.config.stacking!=='off'&&['draw-two','wild-four'].includes(card.value)&&(state.config.stacking==='mixed'||card.value===r.lastDrawValue);
  return card.color===r.color||card.value===top.value||card.color===null;
}
