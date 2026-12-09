import {RUNE_COLORS} from '@confrade/shared';
import type {DiscardConfig,RuneCard} from '@confrade/shared';
export function createRuneDeck(settings?:DiscardConfig):RuneCard[] {
  const deck:RuneCard[]=[];
  for(const color of RUNE_COLORS) {
    for(const value of ['0','1','2','3','4','5','6','7','8','9','skip','reverse','draw-two'] as const) {
      for(let copy=0;copy<(value==='0'?1:value==='draw-two'&&settings?.fast?.extraDraw?5:2);copy++) deck.push({id:`${color}-${value}-${copy}`,color,value});
    }
  }
  const wildCards = {'wild':4,'wild-four':settings?.fast?.extraDraw?12:4,'wild-six':settings?.fast?.extraDraw?3:0,'wild-eight':settings?.fast?.extraDraw?2:0,'wild-ten':settings?.fast?.extraDraw?1:0} as const;
  for(const [value,count] of Object.entries(wildCards) as [keyof typeof wildCards,number][]) {
    for(let copy=0;copy<count;copy++) deck.push({id:value+'-'+copy,color:null,value});
  }
  return deck;
}
export function runePoints(card:RuneCard):number {return card.color===null?50:['skip','reverse','draw-two'].includes(card.value)?20:Number(card.value);}
