import {describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {BASIC_CONFIG,BASIC_DISCARD_CONFIG} from '@confrade/shared';
import type {RoomInput} from '@confrade/shared';
import {MemoryRoomRepository} from '../../apps/server/src/rooms/repository.js';
import {RoomService} from '../../apps/server/src/rooms/service.js';
import {MemorySessionStore} from '../../apps/server/src/sessions/store.js';
import type {Session} from '../../apps/server/src/sessions/store.js';
import {orderedDeck} from '../fixtures/cards.js';
import {winningRuneDeck} from '../fixtures/runes.js';

function harness() {
  let now=1_000;const sessions=new MemorySessionStore();const repository=new MemoryRoomRepository();
  const service=new RoomService(repository,sessions,{now:()=>now,codeGenerator:()=> 'ABCDEFGH',deckFactory:()=>orderedDeck(['10','9','10','7','7','7','4']),discardDeckFactory:winningRuneDeck});
  const connect=(token?:string)=>sessions.connect(token,randomUUID()).session;
  const host=connect();const send=(actor:Session,input:RoomInput)=>service.execute(actor,actor.socketId,{...input,requestId:randomUUID()}).response;
  send(host,{action:'create',nickname:'Mestre'});
  const room=()=>service.snapshot('ABCDEFGH')!;
  function join(name:string,approve=true) {const s=connect();send(s,{action:'join',code:room().code,nickname:name});if(approve)send(host,{action:'decide',targetId:s.id,approve:true});return s;}
  function tick(milliseconds:number){now+=milliseconds;for(let i=0;i<30;i++){const due=service.deadline(room().code);if(!due||due.at>now)break;expect(service.expire(room().code,due.key)).toBe(true);}}
  return {sessions,repository,service,host,connect,send,room,join,tick,disconnect:(s:Session)=>service.disconnect(s,s.socketId)};
}
describe('E7: presença, sucessão e segredos',()=>{
  it('expirar a última mão encerra a partida e aguarda sete segundos para uma nova',()=>{
    const h=harness();h.send(h.host,{action:'configure-game',settings:{...BASIC_CONFIG,scoring:'points',ending:'rounds',rounds:1,turnSeconds:15},expectedRoomRevision:h.room().revision});h.send(h.host,{action:'start-round',playerIds:[h.host.id],expectedRoomRevision:h.room().revision});
    expect(h.service.deadline(h.room().code)).not.toBeNull();h.tick(15_000);expect(h.room().match?.phase).toBe('finished');expect(h.service.deadline(h.room().code)?.key).toMatch(/^next:/);const revision=h.room().revision;h.tick(6999);expect(h.room().revision).toBe(revision);
    const finished=h.room().match!.id;h.tick(1);expect(h.room().match?.id).not.toBe(finished);expect(h.room().match?.phase).toBe('active');
  });
  it('marca ausência exatamente após 30 s, transfere após 60 s e dá prioridade ao coanfitrião',()=>{
    const h=harness();const oldest=h.join('Mais antigo');const cohost=h.join('Coanfitrião');h.send(h.host,{action:'set-cohost',targetId:cohost.id});h.disconnect(h.host);
    h.tick(29_999);expect(h.room().members[0]?.absent).toBe(false);h.tick(1);expect(h.room().members[0]?.absent).toBe(true);expect(h.room().hostId).toBe(h.host.id);
    h.tick(29_999);expect(h.room().hostId).toBe(h.host.id);h.tick(1);expect(h.room().hostId).toBe(cohost.id);expect(h.room().cohostId).toBeNull();expect(h.room().hostId).not.toBe(oldest.id);
  });
  it('ignora espectadores e coanfitrião desconectado; escolhe o aprovado conectado mais antigo',()=>{
    const h=harness();h.join('Espectador',false);const first=h.join('Primeiro');const cohost=h.join('Segundo');h.send(h.host,{action:'set-cohost',targetId:cohost.id});h.disconnect(cohost);h.disconnect(h.host);h.tick(60_000);expect(h.room().hostId).toBe(first.id);
  });
  it('sem candidato mantém a sala aberta; um novo aprovado pode assumir após o prazo',()=>{
    const h=harness();h.disconnect(h.host);h.tick(120_000);expect(h.room().hostId).toBe(h.host.id);expect(h.service.deadline(h.room().code)).toBeNull();const restored=h.connect(h.host.token);h.service.restore(restored);expect(h.room().members).toHaveLength(1);expect(h.room().members[0]).toMatchObject({connected:true,absent:false,disconnectedAt:null});
  });
  it('retorno antes do prazo cancela sucessão; takeover conectado não desiste nem duplica',()=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id],expectedRoomRevision:h.room().revision});const round=h.room().round!;
    const replacement=h.connect(h.host.token);h.service.disconnect(replacement,'socket-antigo');h.service.restore(replacement);h.tick(60_000);expect(h.room().round).toEqual(round);expect(h.room().members).toHaveLength(2);expect(h.room().hostId).toBe(h.host.id);
    h.disconnect(h.host);h.tick(59_999);h.connect(h.host.token);h.service.restore(h.host);h.tick(1);expect(h.room().hostId).toBe(h.host.id);
  });
  it.each(['twenty-one','discard'] as const)('transfere NPCs em %s; antigo host perde segredos e comandos sobre eles',gameId=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'select-game',gameId});h.send(h.host,{action:'add-npc',nickname:'Ferreiro'});const npc=h.room().npcs[0]!;
    h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id,npc.id],expectedRoomRevision:h.room().revision});
    expect(h.service.gameView(h.host)?.discard?.hands.length??h.service.gameView(h.host)?.controlledHands?.length).toBe(2);
    expect(h.send(guest,{action:'set-cohost',targetId:h.host.id})).toMatchObject({ok:false,code:'FORBIDDEN'});
    h.send(h.host,{action:'transfer-host',targetId:guest.id,expectedRoomRevision:h.room().revision});
    const old=h.service.gameView(h.host)!;const next=h.service.gameView(guest)!;
    expect(old.administration).toBeUndefined();expect(next.administration).toEqual({blocked:[]});
    expect((old.discard?.hands??old.controlledHands)?.map(p=>p.playerId)).toEqual([h.host.id]);
    expect((next.discard?.hands??next.controlledHands)?.map(p=>p.playerId)).toEqual([guest.id,npc.id]);
    const r=h.room().discard?.round??h.room().round!;
    expect(h.send(h.host,gameId==='discard'?{action:'discard-action',playerId:npc.id,move:{type:'draw'},roundId:r.id,expectedRevision:r.revision}:{action:'game-action',playerId:npc.id,move:'stand',roundId:r.id,expectedRevision:r.revision})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
  });
  it('desconexão desiste imediatamente; reaprovação não devolve mão abandonada',()=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'add-npc',nickname:'Ferreiro'});h.send(h.host,{action:'select-game',gameId:'discard'});h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id,h.room().npcs[0]!.id],expectedRoomRevision:h.room().revision});
    h.disconnect(guest);expect(h.room().discard?.players.find(p=>p.id===guest.id)?.withdrawn).toBe(true);h.connect(guest.token);h.service.restore(guest);expect(h.service.gameView(guest)?.discard?.hands).toEqual([]);h.send(h.host,{action:'decide',targetId:guest.id,approve:true});expect(h.service.gameView(guest)?.discard?.hands).toEqual([]);
  });
  it('desativação não ressuscita mão; expulsão bloqueia a identidade e só host libera',()=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id],expectedRoomRevision:h.room().revision});h.send(h.host,{action:'deactivate',targetId:guest.id});expect(h.room().round?.players.find(p=>p.id===guest.id)?.status).toBe('withdrawn');expect(h.service.gameView(guest)?.hand).toBeNull();h.send(h.host,{action:'decide',targetId:guest.id,approve:true});expect(h.service.gameView(guest)?.hand).toBeNull();
    h.send(h.host,{action:'kick',targetId:guest.id});expect(guest.roomCode).toBeNull();expect(h.room().members).toHaveLength(1);expect(h.service.gameView(guest)).toBeNull();expect(h.service.gameView(h.host)?.administration?.blocked).toEqual([{id:guest.id,nickname:'Bardo'}]);
    expect(h.send(guest,{action:'join',code:h.room().code,nickname:'Outro nome'})).toMatchObject({ok:false,code:'ROOM_BLOCKED'});expect(h.send(guest,{action:'unblock',targetId:guest.id})).toMatchObject({ok:false,code:'NOT_IN_ROOM'});h.send(h.host,{action:'unblock',targetId:guest.id});h.send(guest,{action:'join',code:h.room().code,nickname:'Bardo'});expect(h.room().members.find(p=>p.id===guest.id)?.participation).toBe('spectator');
  });
  it('troca atômica cancela/reembolsa gold da rodada e preserva identidade, sala e regras',()=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'configure-game',settings:{...BASIC_CONFIG,scoring:'gold'},expectedRoomRevision:h.room().revision});for(const id of [h.host.id,guest.id])h.send(h.host,{action:'set-gold',targetId:id,gold:100});h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id],expectedRoomRevision:h.room().revision});const before=h.room();expect(before.match?.players.map(p=>p.gold)).toEqual([80,80]);
    expect(h.send(h.host,{action:'select-game',gameId:'discard'})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});expect(h.send(guest,{action:'switch-game',gameId:'discard',confirmEnd:true,expectedRoomRevision:before.revision})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(h.send(h.host,{action:'switch-game',gameId:'discard',confirmEnd:true,expectedRoomRevision:before.revision-1})).toMatchObject({ok:false,code:'STALE_STATE'});
    h.send(h.host,{action:'switch-game',gameId:'discard',confirmEnd:true,expectedRoomRevision:before.revision});expect(h.room()).toMatchObject({id:before.id,code:before.code,members:before.members,selectedGameId:'discard',round:null,match:null,characterGold:{[h.host.id]:100,[guest.id]:100}});expect(h.service.deadline(before.code)).toBeNull();
    h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id],expectedRoomRevision:h.room().revision});h.send(h.host,{action:'switch-game',gameId:'twenty-one',confirmEnd:true,expectedRoomRevision:h.room().revision});expect(h.room().discard).toBeNull();expect(h.room().settings.scoring).toBe('gold');
  });
  it('preferências são copiadas só na criação; comandos concorrentes não duplicam jogadas',()=>{
    const h=harness();const guest=h.join('Bardo');h.send(h.host,{action:'start-round',playerIds:[h.host.id,guest.id],expectedRoomRevision:h.room().revision});const round=h.room().round!;const action={action:'game-action' as const,move:'stand' as const,roundId:round.id,expectedRevision:round.revision};expect(h.send(h.host,action).ok).toBe(true);expect(h.send(h.host,action)).toMatchObject({ok:false,code:'STALE_STATE'});
    h.send(h.host,{action:'close'});const preferences={settings:{...BASIC_CONFIG,double:true},discardSettings:{...BASIC_DISCARD_CONFIG,stacking:'mixed' as const},maxPlayers:4};h.send(h.host,{action:'create',nickname:'Mestre',preferences});expect(h.room()).toMatchObject(preferences);
  });
});
