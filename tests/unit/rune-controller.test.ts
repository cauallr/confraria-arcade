import {describe,expect,it} from 'vitest';
import {BASIC_CONFIG,BASIC_DISCARD_CONFIG} from '@confrade/shared';
import type {Room} from '@confrade/shared';
import {privateDiscard,publicDiscard} from '@confrade/game-uno';
import {runeScenario} from '../fixtures/runes.js';
import {runeController} from '../../apps/web/src/game/runeController.js';
function fixture(){const s=runeScenario([['ember:5'],['tide:2'],['moss:3']]);const host=s.players[0]!.id;const npc=s.players[1]!;npc.kind='npc';npc.controllerId=host;const room:Room={id:s.id,code:'ABCDEFGH',hostId:host,cohostId:null,revision:1,capacity:20,members:[],selectedGameId:'discard',round:null,maxPlayers:10,settings:BASIC_CONFIG,npcs:[{id:npc.id,nickname:npc.nickname,controllerId:host}],characterGold:{},match:null,discardSettings:BASIC_DISCARD_CONFIG,discard:publicDiscard(s)};return {s,room,host,npc,hands:privateDiscard(s,host)};}
describe('controle automático da Runa',()=>{
  it('retorno não mantém consulta numa mão abandonada enquanto um NPC espera sua jogada',()=>{
    const {room,host,npc,hands}=fixture();const round=room.discard!.round;round.players.find(p=>p.id===host)!.withdrawn=true;round.currentPlayerId=npc.id;
    expect(runeController(room,host,hands.filter(h=>h.playerId!==host),{roundId:round.id,turn:round.turn,playerId:host})).toMatchObject({actorId:npc.id,hand:expect.objectContaining({playerId:npc.id})});
  });
  it('seleciona mestre e NPC por turno sem trocar a perspectiva dos assentos',()=>{
    const {room,host,npc,hands}=fixture();expect(runeController(room,host,hands,null)).toMatchObject({actorId:host,perspectiveId:host});room.discard!.round.currentPlayerId=npc.id;expect(runeController(room,host,hands,null)).toMatchObject({actorId:npc.id,perspectiveId:host,hand:expect.objectContaining({playerId:npc.id})});
  });
  it('consulta manual não sobrevive à próxima vez e não seleciona humano adversário',()=>{
    const {room,host,npc,hands,s}=fixture();const round=room.discard!.round;const selection={roundId:round.id,turn:round.turn,playerId:npc.id};expect(runeController(room,host,hands,selection).inspecting).toBe(true);round.turn++;expect(runeController(room,host,hands,selection).actorId).toBe(host);expect(runeController(room,host,hands,{...selection,turn:round.turn,playerId:s.players[2]!.id}).actorId).toBe(host);
  });
  it('snapshot público sozinho nunca produz uma mão privada',()=>{
    const {room,host,npc}=fixture();room.discard!.round.currentPlayerId=npc.id;expect(runeController(room,host,[],null)).toMatchObject({actorId:npc.id,hand:undefined});
  });
});
