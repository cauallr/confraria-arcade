import {randomUUID} from 'node:crypto';
import {BASIC_DISCARD_CONFIG} from '@confrade/shared';
import type {DiscardConfig,RuneCard,RuneColor} from '@confrade/shared';
import {createDiscard,createRuneDeck} from '@confrade/game-uno';
export type RuneSpec=`${RuneColor}:${RuneCard['value']}`|'wild'|'wild-four';
export function takeRune(deck:RuneCard[],spec:RuneSpec):RuneCard {
  const [color,value]=spec.includes(':')?spec.split(':'):[null,spec];const index=deck.findIndex(c=>c.color===color&&c.value===value);if(index<0) throw new Error(`Carta indisponível na fixture: ${spec}`);return deck.splice(index,1)[0]!;
}
export function runeScenario(hands:RuneSpec[][],top:RuneSpec='ember:9',settings:Partial<DiscardConfig>={}) {
  const players=hands.map((_,index)=>({id:randomUUID(),nickname:`Pessoa ${index}`,kind:'human' as const,controllerId:''})).map(p=>({...p,controllerId:p.id}));
  const state=createDiscard({id:randomUUID(),roundId:randomUUID(),settings:{...BASIC_DISCARD_CONFIG,...settings},deck:createRuneDeck()},players);const deck=createRuneDeck();
  state.round.players.forEach((p,i)=>{p.cards=hands[i]!.map(spec=>takeRune(deck,spec));});const card=takeRune(deck,top);state.round.discardPile=[card];state.round.color=card.color??'ember';state.round.drawPile=deck;return state;
}
export function winningRuneDeck(count:number):RuneCard[] {
  const pool=createRuneDeck();const host=(['ember:skip','tide:skip','moss:skip','amethyst:skip','amethyst:reverse','ember:reverse','wild'] as const).map(spec=>takeRune(pool,spec));const top=takeRune(pool,'ember:9');const prefix:RuneCard[]=[];
  for(let deal=0;deal<7;deal++) for(let p=0;p<count;p++) {if(p===0) prefix.push(host[deal]!);else {const i=pool.findIndex(c=>c.color!==null&&/^\d$/u.test(c.value));prefix.push(pool.splice(i,1)[0]!);}}
  return [...prefix,top,...pool];
}
