import {describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {actDiscard,forceDiscardTurn,publicDiscard} from '@confrade/game-uno';
import {BASIC_CONFIG,BASIC_DISCARD_CONFIG,publicDiscardMatchSchema} from '@confrade/shared';
import type {Room} from '@confrade/shared';
import {soundEvents} from '../../apps/web/src/audio/soundEvents.js';
import {runeScenario} from '../fixtures/runes.js';
const random=(upper:number)=>upper-1;
function snapshot(state:ReturnType<typeof runeScenario>,base?:Room):Room {return {...(base??{id:randomUUID(),code:'ABCDEFGH',hostId:state.players[0]!.id,cohostId:null,revision:1,capacity:20,members:[],selectedGameId:'discard',round:null,maxPlayers:10,settings:BASIC_CONFIG,npcs:[],characterGold:{},match:null,discardSettings:BASIC_DISCARD_CONFIG}),discard:publicDiscard(state)};}
describe('apresentação pública e efeitos',()=>{
  it('vitória de personagem controlado toca vitória só para seu mestre, sem depender de cartas privadas',()=>{
    const s=runeScenario([['ember:5'],['tide:2']]);const previous=snapshot(s);const winnerId=s.players[0]!.id;const controllerId=randomUUID();previous.npcs=[{id:winnerId,nickname:'Ferreiro',controllerId}];const won=snapshot(actDiscard(s,winnerId,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random),previous);
    expect(soundEvents(previous,won,controllerId)).toContain('win');expect(soundEvents(previous,won,s.players[1]!.id)).toContain('loss');expect(soundEvents(previous,won,randomUUID())).toContain('finish');
  });
  it('jogada e compra automática têm origem exata e nunca revelam cartas compradas',()=>{
    const s=runeScenario([['ember:draw-two','tide:5'],['moss:2','amethyst:3']]);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);const view=publicDiscard(next);
    expect(view.round.events).toEqual([expect.objectContaining({id:1,kind:'play',playerId:s.players[0]!.id,card:s.round.players[0]!.cards[0]}),expect.objectContaining({id:2,kind:'draw',playerId:s.players[0]!.id,count:2}),expect.objectContaining({id:3,kind:'draw',playerId:s.players[1]!.id,count:2})]);
    const draws=view.round.events.filter(e=>e.kind==='draw');expect(draws.every(e=>Object.keys(e).sort().join(',')==='count,id,kind,playerId')).toBe(true);expect(view.round.tableCards).toHaveLength(2);expect(publicDiscardMatchSchema.safeParse(view).success).toBe(true);
    const previous=snapshot(s);expect(soundEvents(previous,snapshot(next,previous),s.players[0]!.id)).toContain('penalty');
  });
  it('compras e passes mantêm sequência monotônica e histórico limitado',()=>{
    let s=runeScenario([['ember:5'],['tide:2']]);for(let i=0;i<40;i++)s=forceDiscardTurn(s,random);expect(s.round.events).toHaveLength(32);expect(s.round.events.at(-1)?.id).toBe(80);expect(publicDiscard(s).round.events[0]?.id).toBe(49);
  });
  it('não repete sons em snapshot idêntico, nova sessão ou carta privada recebida',()=>{
    const s=runeScenario([['ember:5','moss:2'],['tide:2']]);const previous=snapshot(s);expect(soundEvents(null,previous,s.players[0]!.id)).toEqual([]);expect(soundEvents(previous,structuredClone(previous),s.players[0]!.id)).toEqual([]);
    const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);const after=snapshot(next,previous);expect(soundEvents(previous,after,s.players[0]!.id)).toContain('play');expect(soundEvents(after,after,s.players[0]!.id)).toEqual([]);
  });
  it('resultado distingue vitória e cancelamento sem revelar mãos',()=>{
    const s=runeScenario([['ember:5'],['tide:2']]);const previous=snapshot(s);const won=snapshot(actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random),previous);expect(soundEvents(previous,won,s.players[0]!.id)).toContain('win');expect(soundEvents(previous,{...previous,discard:null},s.players[0]!.id)).toEqual(['cancel']);
  });
});
