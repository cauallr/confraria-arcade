import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {actDiscard,publicDiscard,forceDiscardTurn} from '@confrade/game-uno';
import {BASIC_CONFIG,BASIC_DISCARD_CONFIG} from '@confrade/shared';
import type {Room} from '@confrade/shared';
import {runeScenario} from '../fixtures/runes.js';
import {createRound,getPublicState,act,createMatch,moveMatch,publicMatch,publicMatchRound} from '@confrade/game-21';
import {orderedDeck} from '../fixtures/cards.js';
import {presentationEvents} from '../../apps/web/src/game/presentationEvents.js';
const random=(upper:number)=>upper-1;
function snapshot(state:ReturnType<typeof runeScenario>,base?:Room):Room{return {...(base??{id:randomUUID(),code:'ABCDEFGH',hostId:state.players[0]!.id,cohostId:null,revision:1,capacity:20,members:[],selectedGameId:'discard',round:null,maxPlayers:10,settings:BASIC_CONFIG,npcs:[],characterGold:{},match:null,discardSettings:BASIC_DISCARD_CONFIG}),discard:publicDiscard(state)};}
describe('coreografia pública',()=>{
  it('ordena descarte antes de penalidades e nunca carrega cartas compradas',()=>{
    const s=runeScenario([['ember:draw-two','tide:5'],['moss:2','amethyst:3']]);const before=snapshot(s);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);const events=presentationEvents(before,snapshot(next,before),s.players[0]!.id);expect(events[0]?.kind).toBe('play');expect(events.filter(e=>e.kind==='draw').every(e=>!e.card)).toBe(true);expect(new Set(events.map(e=>e.id)).size).toBe(events.length);
  });
  it('não repete snapshot nem reconstitui histórico ao entrar numa partida em andamento',()=>{
    const s=runeScenario([['ember:5','tide:2'],['moss:3']]);const before=snapshot(s);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);const after=snapshot(next,before);expect(presentationEvents(after,structuredClone(after),null)).toEqual([]);expect(presentationEvents(null,after,null)).toEqual([]);
  });
  it('efeitos especiais usam o evento público e apontam ao participante afetado',()=>{
    const s=runeScenario([['ember:skip','tide:2'],['moss:3'],['tide:5']]);const before=snapshot(s);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);expect(presentationEvents(before,snapshot(next,before),null)).toContainEqual(expect.objectContaining({kind:'skip',playerId:s.players[1]!.id}));
  });
  it('lacuna maior que o histórico recupera a mesa sem inventar jogadas',()=>{
    let s=runeScenario([['ember:5','tide:2'],['moss:3']]);const before=snapshot(s);for(let i=0;i<40;i++)s=forceDiscardTurn(s,random);expect(presentationEvents(before,snapshot(s,before),null)).toEqual([]);
  });
  it('21 distribui por assento sem incluir faces privadas, inclusive na visão do espectador',()=>{
    const player={id:randomUUID(),nickname:'Bardo'};const round=createRound({id:randomUUID(),number:1,deck:orderedDeck(['10','6','8','9'])},[player]);const room={...snapshot(runeScenario([['ember:5'],['tide:2']])),discard:null,round:getPublicState(round)};
    const events=presentationEvents(null,room,null);expect(events.find(e=>e.kind==='deal')?.targets).toEqual([player.id,player.id,'dealer','dealer']);expect(events.every(e=>!e.card)).toBe(true);
  });
  it('21 compra antes de estourar e conserva a compra como verso público',()=>{
    const player={id:randomUUID(),nickname:'Bardo'};const state=createRound({id:randomUUID(),number:1,deck:orderedDeck(['10','8','9','9','5'])},[player]);const room={...snapshot(runeScenario([['ember:5'],['tide:2']])),discard:null,round:getPublicState(state)};const after={...room,round:getPublicState(act(state,player.id,'hit'))};const events=presentationEvents(room,after,player.id);
    expect(events.findIndex(e=>e.kind==='draw')).toBeLessThan(events.findIndex(e=>e.kind==='bust'));expect(events.find(e=>e.kind==='draw')).toMatchObject({count:1});expect(events.find(e=>e.kind==='draw')?.card).toBeUndefined();
  });
  it('a revelação da banca começa pela carta antes oculta, sem duplicar sua última compra',()=>{
    const player={id:randomUUID(),nickname:'Bardo'};const state=createRound({id:randomUUID(),number:1,deck:orderedDeck(['10','6','9','5','3','4'])},[player]);const room={...snapshot(runeScenario([['ember:5'],['tide:2']])),discard:null,round:getPublicState(state)};const after={...room,round:getPublicState(act(state,player.id,'stand'))};const faces=presentationEvents(room,after,player.id).filter(e=>e.kind==='reveal').map(e=>e.card);
    expect(faces).toEqual(after.round.dealer.cards.slice(1));expect(faces).toHaveLength(3);
  });
  it('vitória do NPC só celebra como vitória para o controlador, e empate não vira derrota',()=>{
    const s=runeScenario([['ember:5'],['tide:2']]);const before=snapshot(s);const npc=s.players[0]!.id;const master=randomUUID();before.npcs=[{id:npc,nickname:'Ferreiro',controllerId:master}];const won=snapshot(actDiscard(s,npc,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random),before);
    expect(presentationEvents(before,won,master)).toContainEqual(expect.objectContaining({kind:'win',playerId:npc}));expect(presentationEvents(before,won,s.players[1]!.id)).toContainEqual(expect.objectContaining({kind:'loss'}));
    const player={id:randomUUID(),nickname:'Bardo'};const state=createRound({id:randomUUID(),number:1,deck:orderedDeck(['10','10','9','9'])},[player]);const room={...before,npcs:[],discard:null,round:getPublicState(state)};const tie={...room,round:getPublicState(act(state,player.id,'stand'))};expect(presentationEvents(room,tie,player.id)).toContainEqual(expect.objectContaining({kind:'push',label:'Empate na mesa'}));
  });
  it('revisão antiga não reproduz mudança de turno',()=>{
    const s=runeScenario([['wild','tide:2'],['moss:3']]);const before=snapshot(s);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id,color:'ember'},random);const after=snapshot(next,before);expect(presentationEvents(after,before,s.players[0]!.id)).toEqual([]);
  });
  it('cancelamento tem efeito próprio sem vitória ou derrota',()=>{
    const s=runeScenario([['ember:5'],['tide:2']]);const before=snapshot(s);const cancelled=structuredClone(before);cancelled.discard!.round={...cancelled.discard!.round,revision:2,phase:'finished',cancelled:true};const effects=presentationEvents(before,cancelled,null).map(e=>e.kind);expect(effects).toContain('cancel');expect(effects).not.toContain('win');expect(effects).not.toContain('loss');
  });
  it('gold animado é exatamente a diferença pública liquidada pelo servidor',()=>{
    const id=randomUUID();const state=createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'gold'},[{id,nickname:'Bardo',kind:'human',controllerId:id,gold:100}],randomUUID(),orderedDeck(['10','9','8','8']));const room={...snapshot(runeScenario([['ember:5'],['tide:2']])),discard:null,match:publicMatch(state),round:publicMatchRound(state)};const next=moveMatch(state,id,'stand');const after={...room,match:publicMatch(next),round:publicMatchRound(next)};expect(presentationEvents(room,after,id).find(e=>e.kind==='gold')).toMatchObject({amount:next.players[0]!.gold-state.players[0]!.gold});
  });
  it('lote atrasado respeita inversão antes de identificar o alvo do bloqueio seguinte',()=>{
    const s=runeScenario([['ember:reverse','tide:2'],['moss:3'],['ember:skip','tide:5']]);const before=snapshot(s);const reverse=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);const skip=actDiscard(reverse,s.players[2]!.id,{type:'play',cardId:reverse.round.players[2]!.cards[0]!.id},random);const effects=presentationEvents(before,snapshot(skip,before),null);
    expect(effects.filter(e=>['reverse','skip'].includes(e.kind))).toEqual([expect.objectContaining({kind:'reverse'}),expect.objectContaining({kind:'skip',playerId:s.players[1]!.id})]);
  });
  it('nova vez após pular o adversário avisa mesmo quando o ator continua o mesmo',()=>{
    const s=runeScenario([['ember:skip','tide:2'],['moss:3']]);const before=snapshot(s);const next=actDiscard(s,s.players[0]!.id,{type:'play',cardId:s.round.players[0]!.cards[0]!.id},random);expect(presentationEvents(before,snapshot(next,before),s.players[0]!.id)).toContainEqual(expect.objectContaining({kind:'turn',playerId:s.players[0]!.id,label:'Seu turno'}));
  });
});
