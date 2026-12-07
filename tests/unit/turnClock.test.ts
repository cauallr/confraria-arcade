import { describe,expect,it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { BASIC_CONFIG } from '@confrade/shared';
import type { RoomInput } from '@confrade/shared';
import { MemorySessionStore } from '../../apps/server/src/sessions/store.js';
import { MemoryRoomRepository } from '../../apps/server/src/rooms/repository.js';
import { RoomService } from '../../apps/server/src/rooms/service.js';
import { orderedDeck } from '../fixtures/cards.js';
function setup(manual=false) {
  let now=1000;const sessions=new MemorySessionStore();const host=sessions.connect(null,'host').session;
  const service=new RoomService(new MemoryRoomRepository(),sessions,{now:()=>now,codeGenerator:()=> 'ABCDEFGH',deckFactory:()=>orderedDeck(['2','9','3','7','4','7','2'])});
  const send=(input:RoomInput)=>service.execute(host,'host',{...input,requestId:randomUUID()});
  send({action:'create',nickname:'Mestre'});
  send({action:'configure-game',settings:{...BASIC_CONFIG,scoring:'points',turnSeconds:15,dealer:manual?'manual':'automatic'},expectedRoomRevision:service.snapshot(host.roomCode)!.revision});
  send({action:'start-round',playerIds:[host.id],expectedRoomRevision:service.snapshot(host.roomCode)!.revision});
  return {service,host,send,advance:(ms:number)=>{now+=ms;}};
}
describe('prazo autoritativo e concorrência de turnos',()=>{
  it('nova vez após resposta da banca renova prazo e invalida a tarefa anterior',()=>{
    const {service,host,send,advance}=setup();const before=service.deadline(host.roomCode!)!;const round=service.snapshot(host.roomCode)!.round!;
    advance(1000);send({action:'game-action',move:'hit',roundId:round.id,expectedRevision:round.revision});const after=service.deadline(host.roomCode!)!;expect(after.key).not.toBe(before.key);expect(after.at).toBe(17_000);
    expect(service.expire(host.roomCode!,before.key)).toBe(false);advance(15_000);expect(service.expire(host.roomCode!,before.key)).toBe(false);expect(service.expire(host.roomCode!,after.key)).toBe(true);
    const settled=service.snapshot(host.roomCode);expect(settled?.round?.phase).toBe('finished');expect(service.expire(host.roomCode!,after.key)).toBe(false);expect(service.snapshot(host.roomCode)).toEqual(settled);
  });
  it('comando que chega após prazo perde a corrida e publica o estado atualizado',()=>{
    const {service,host,send,advance}=setup();const round=service.snapshot(host.roomCode)!.round!;advance(15_001);
    const result=send({action:'game-action',move:'hit',roundId:round.id,expectedRevision:round.revision});
    expect(result.response).toMatchObject({ok:false,code:'STALE_STATE'});expect(result.changedCodes).toEqual([host.roomCode]);expect(service.snapshot(host.roomCode)?.round?.phase).toBe('finished');
  });
  it('passar à banca cria novo prazo, ação antiga não interfere e encerramento cancela',()=>{
    const {service,host,send,advance}=setup(true);const before=service.deadline(host.roomCode!)!;const round=service.snapshot(host.roomCode)!.round!;
    advance(1000);send({action:'game-action',move:'stand',roundId:round.id,expectedRevision:round.revision});const bank=service.deadline(host.roomCode!)!;
    expect(bank.key).not.toBe(before.key);expect(bank.at).toBe(17_000);advance(14_000);expect(service.expire(host.roomCode!,before.key)).toBe(false);
    send({action:'end-match'});expect(service.deadline(host.roomCode!)).toBeNull();advance(100_000);expect(service.expire(host.roomCode!,bank.key)).toBe(false);
  });
});
