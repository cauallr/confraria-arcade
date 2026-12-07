import {describe,it,expect} from 'vitest';
import {tableOrder,getSeatPositions} from '../../apps/web/src/game/seatLayout.js';
import {selectedWild,invalidRuneReason} from '../../apps/web/src/game/wildChoice.js';
import {actDiscard,privateDiscard,publicDiscard} from '@confrade/game-uno';
import {runeScenario,takeRune} from '../fixtures/runes.js';
const random=(upper:number)=>upper-1;

describe('ordem circular da mesa',()=>{
  it.each([2,3,4,5,6,7,8,9,10])('mantém a sequência dos %i assentos em qualquer perspectiva',count=>{
    const roster=Array.from({length:count},(_,i)=>({id:String(i)}));
    for(const person of roster){const ring=tableOrder(roster,person.id);expect(ring[0]).toBe(person);expect(ring.map(p=>p.id)).toEqual(Array.from({length:count},(_,i)=>String((Number(person.id)+i)%count)));}
    const positions=getSeatPositions(count-1);const angles=positions.map(p=>(Math.atan2(p.y-45,p.x-50)-Math.PI/2+Math.PI*2)%(Math.PI*2));expect(angles).toEqual([...angles].sort((a,b)=>a-b));
    expect(tableOrder(roster,null)).toEqual(roster);
  });
});

describe('escolha de cor da Runa',()=>{
  it('vincula a escolha à mão, rodada, turno e revisão autorizados',()=>{
    const state=runeScenario([['wild','moss:2'],['tide:3']]);const round=publicDiscard(state).round;const hand=privateDiscard(state,state.players[0]!.id)[0]!;
    const card=hand.cards[0]!;const choice={cardId:card.id,playerId:hand.playerId,roundId:round.id,turn:round.turn,revision:round.revision};
    expect(selectedWild(choice,round,hand,true)).toEqual(card);
    for(const changed of [{...round,revision:round.revision+1},{...round,turn:round.turn+1},{...round,currentPlayerId:state.players[1]!.id}])expect(selectedWild(choice,changed,hand,true)).toBeNull();
    expect(selectedWild(choice,round,{...hand,playerId:state.players[1]!.id},true)).toBeNull();expect(selectedWild(choice,round,hand,false)).toBeNull();
  });
  it('coringa comum muda a cor mesmo havendo carta da cor atual; +4 explica sua restrição',()=>{
    const state=runeScenario([['wild','wild-four','ember:3'],['moss:3']]);const actor=state.players[0]!.id;const hand=privateDiscard(state,actor)[0]!;const wild=hand.cards.find(c=>c.value==='wild')!;const four=hand.cards.find(c=>c.value==='wild-four')!;
    expect(hand.playableIds).toContain(wild.id);expect(hand.playableIds).not.toContain(four.id);expect(invalidRuneReason(four,publicDiscard(state).round,hand)).toContain('nenhuma carta da cor atual');
    const after=actDiscard(state,actor,{type:'play',cardId:wild.id,color:'moss'},random);expect(publicDiscard(after).round.color).toBe('moss');expect(after.round.events.at(-1)).toMatchObject({kind:'play',color:'moss',card:{color:null}});
  });
  it('coringa recém-comprado pode ser jogado com a cor escolhida, sem liberar as outras cartas',()=>{
    let state=runeScenario([['tide:3','moss:2'],['ember:4']]);const actor=state.players[0]!.id;const wild=takeRune(state.round.drawPile,'wild');state.round.drawPile.unshift(wild);
    state=actDiscard(state,actor,{type:'draw'},random);const hand=privateDiscard(state,actor)[0]!;expect(hand.playableIds).toEqual([wild.id]);
    expect(()=>actDiscard(state,actor,{type:'play',cardId:wild.id},random)).toThrow('ILLEGAL_MOVE');
    const after=actDiscard(state,actor,{type:'play',cardId:wild.id,color:'amethyst'},random);expect(after.round.color).toBe('amethyst');expect(after.round.players[0]!.cards).toHaveLength(2);
    expect(after.round.players.flatMap(p=>p.cards).length+after.round.drawPile.length+after.round.discardPile.length).toBe(108);
  });
});
