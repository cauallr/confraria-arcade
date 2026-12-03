import {RUNE_COLORS} from '@confrade/shared';
import type {RuneCard} from '@confrade/shared';
export function createRuneDeck():RuneCard[] {
  const deck:RuneCard[]=[];
  for(const color of RUNE_COLORS) {
    for(const value of ['0','1','2','3','4','5','6','7','8','9','skip','reverse','draw-two'] as const) {
      for(let copy=0;copy<(value==='0'?1:2);copy++) deck.push({id:`${color}-${value}-${copy}`,color,value});
    }
  }
  for(const value of ['wild','wild-four'] as const) for(let copy=0;copy<4;copy++) deck.push({id:`${value}-${copy}`,color:null,value});
  return deck;
}
export function runePoints(card:RuneCard):number {return card.value==='wild'||card.value==='wild-four'?50:['skip','reverse','draw-two'].includes(card.value)?20:Number(card.value);}
