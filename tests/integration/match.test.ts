import { afterEach,beforeEach,describe,expect,it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { BASIC_CONFIG, gameViewSchema, roomSchema } from '@confrade/shared';
import type { ClientToServerEvents, GameView, Room, RoomInput, RoomResponse, ServerToClientEvents, SessionReady } from '@confrade/shared';
import { createArcadeServer } from '../../apps/server/src/app.js';
import { orderedDeck } from '../fixtures/cards.js';
type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;session:SessionReady;rooms:Room[];views:GameView[]};
describe('21 completo em sockets reais',()=>{
  let app:ReturnType<typeof createArcadeServer>;let url:string;const clients:Client[]=[];
  beforeEach(async()=>{app=createArcadeServer({deckFactory:()=>orderedDeck(['10','9','10','7','7','7','4'])});await new Promise<void>(resolve=>app.httpServer.listen(0,'127.0.0.1',resolve));url=`http://127.0.0.1:${(app.httpServer.address() as AddressInfo).port}`;});
  afterEach(async()=>{clients.splice(0).forEach(c=>c.socket.disconnect());await app.close();});
  async function connect(token?:string) {
    const socket:Client['socket']=io(url,{transports:['websocket'],forceNew:true,reconnection:false,autoConnect:false,auth:{token}});const rooms:Room[]=[];const views:GameView[]=[];
    socket.on('room:state',r=>rooms.push(r));socket.on('game:state',v=>views.push(v));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});
    const client={socket,rooms,views,session};clients.push(client);return client;
  }
  async function send(c:Client,input:RoomInput,id=randomUUID()):Promise<RoomResponse>{return c.socket.timeout(3000).emitWithAck('room:command',{...input,requestId:id});}
  function room(c:Client){return c.rooms.at(-1)!;}
  async function prepare() {
    const [host,guest,spectator]=await Promise.all([connect(),connect(),connect()]);const created=await send(host,{action:'create',nickname:'Mestre'});if(!created.ok||!created.room) throw new Error('create');
    await send(guest,{action:'join',nickname:'Bardo',code:created.room.code});await send(spectator,{action:'join',nickname:'Observador',code:created.room.code});await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});return {host,guest,spectator};
  }
  async function start(host:Client,ids:string[]) {const r=await send(host,{action:'start-round',playerIds:ids,expectedRoomRevision:room(host).revision});if(!r.ok||!r.room?.round) throw new Error(JSON.stringify(r));return r.room;}
  it('host com mão própria e dois NPCs; cartas segregadas e controle autorizado',async()=>{
    const {host,guest,spectator}=await prepare();await send(host,{action:'add-npc',nickname:'Ferreiro'});await send(host,{action:'add-npc',nickname:'Guarda'});
    await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,mode:'competitive',scoring:'points',ending:'rounds',rounds:1},expectedRoomRevision:room(host).revision});
    const ids=[host.session.participantId,guest.session.participantId,...room(host).npcs.map(n=>n.id)];let state=await start(host,ids);
    await expect.poll(()=>host.views.at(-1)?.controlledHands?.length).toBe(3);await expect.poll(()=>guest.views.at(-1)?.controlledHands?.length).toBe(1);await expect.poll(()=>spectator.views.at(-1)?.controlledHands).toEqual([]);
    const action={action:'game-action' as const,move:'stand' as const,playerId:ids[2]!,roundId:state.round!.id,expectedRevision:state.round!.revision};
    expect(await send(guest,action)).toMatchObject({ok:false,code:'NOT_A_PLAYER'});expect(await send(host,{...action,playerId:guest.session.participantId})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
    for(let guard=0;state.round!.phase==='playing'&&guard<12;guard++) {const actor=state.round!.currentPlayerId!;const result=await send(actor===guest.session.participantId?guest:host,{...action,playerId:actor,expectedRevision:state.round!.revision});if(!result.ok||!result.room) throw new Error(JSON.stringify(result));state=result.room;}
    expect(state.match?.phase).toBe('finished');expect(state.match?.completedRounds).toBe(1);
    expect(host.views.every(v=>gameViewSchema.safeParse(v).success)).toBe(true);expect(host.rooms.every(r=>roomSchema.safeParse(r).success)).toBe(true);
    expect(host.views.every(v=>!v.controlledHands?.some(h=>h.playerId===guest.session.participantId))).toBe(true);
    expect(spectator.views.every(v=>v.hand===null&&(!v.controlledHands||v.controlledHands.length===0))).toBe(true);
  });
  it('gold informado individualmente, pagamentos deduplicados e lobby conserva saldo final',async()=>{
    const {host,guest}=await prepare();await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,scoring:'gold',double:true,ending:'rounds',rounds:1},expectedRoomRevision:room(host).revision});
    const roster=[host.session.participantId,guest.session.participantId];expect(await send(host,{action:'start-round',playerIds:roster,expectedRoomRevision:room(host).revision})).toMatchObject({ok:false,code:'GOLD_REQUIRED'});
    expect(await send(guest,{action:'set-gold',targetId:guest.session.participantId,gold:999})).toMatchObject({ok:false,code:'FORBIDDEN'});
    await send(host,{action:'set-gold',targetId:roster[0]!,gold:100});await send(host,{action:'set-gold',targetId:roster[1]!,gold:200});const state=await start(host,roster);
    expect(state.match?.players.map(p=>p.gold)).toEqual([80,180]);expect(await send(host,{action:'set-gold',targetId:roster[0]!,gold:999})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
    const command={action:'game-action' as const,move:'double' as const,roundId:state.round!.id,expectedRevision:state.round!.revision};const id=randomUUID();const doubled=await send(host,command,id);if(!doubled.ok||!doubled.room?.round) throw new Error('double');
    const done=await send(guest,{action:'game-action',move:'stand',roundId:state.round!.id,expectedRevision:doubled.room.round.revision});expect(done).toMatchObject({ok:true,room:{match:{phase:'finished',players:[expect.objectContaining({gold:140}),expect.objectContaining({gold:180})]}}});
    expect(await send(host,command,id)).toMatchObject(done.ok?{ok:true,room:done.room}:{});
    expect(await send(host,{action:'select-game',gameId:'discard'})).toMatchObject({ok:true,room:{selectedGameId:'discard',characterGold:{[roster[0]!]:140,[roster[1]!]:180}}});
    const lobby=await send(host,{action:'return-lobby'});expect(lobby).toMatchObject({ok:true,room:{round:null,match:null,characterGold:{[roster[0]!]:140,[roster[1]!]:180}}});
  });
  it('limite conta NPCs; regras e roster congelados; manual reembolsa sem encerrar sala',async()=>{
    const {host,guest}=await prepare();await send(host,{action:'add-npc',nickname:'Ferreiro'});const npc=room(host).npcs[0]!;
    await send(host,{action:'configure-table',maxPlayers:1});expect(await send(host,{action:'start-round',playerIds:[host.session.participantId,npc.id],expectedRoomRevision:room(host).revision})).toMatchObject({ok:false,code:'INVALID_ROSTER'});
    await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,scoring:'gold'},expectedRoomRevision:room(host).revision});await send(host,{action:'set-gold',targetId:npc.id,gold:60});await start(host,[npc.id]);
    expect(await send(host,{action:'remove-npc',targetId:npc.id})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});expect(await send(host,{action:'configure-table',maxPlayers:2})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
    expect(await send(host,{action:'return-lobby'})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});expect(await send(guest,{action:'end-match'})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(await send(host,{action:'end-match'})).toMatchObject({ok:true,room:{match:{phase:'finished',completedRounds:0,players:[expect.objectContaining({gold:60})]}}});expect(room(guest).members).toHaveLength(3);
  });
  it('banca manual e intervenção são exclusivas do host, sem revelar a carta cedo',async()=>{
    const {host,guest}=await prepare();await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,dealer:'manual'},expectedRoomRevision:room(host).revision});let state=await start(host,[host.session.participantId,guest.session.participantId]);
    for(const actor of [host,guest]) {const r=await send(actor,{action:'game-action',move:'stand',roundId:state.round!.id,expectedRevision:state.round!.revision});if(!r.ok||!r.room) throw new Error('stand');state=r.room;}
    expect(state.round?.stage).toBe('dealer');expect(state.round?.dealer.hiddenCount).toBe(1);
    const command={action:'dealer-action' as const,move:'reveal' as const,roundId:state.round!.id,expectedRevision:state.round!.revision};expect(await send(guest,command)).toMatchObject({ok:false,code:'FORBIDDEN'});
    const reveal=await send(host,command);expect(reveal).toMatchObject({ok:true,room:{round:{dealer:{total:17,hiddenCount:0}}}});if(!reveal.ok||!reveal.room?.round) throw new Error('reveal');
    expect(await send(host,{action:'skip-turn',roundId:state.round!.id,expectedRevision:reveal.room.round.revision})).toMatchObject({ok:true,room:{round:{phase:'finished'}}});
  });
  it('prazo real do servidor encerra a mão sem comando do cliente',async()=>{
    const {host}=await prepare();await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,scoring:'points',ending:'rounds',rounds:1,turnSeconds:15},expectedRoomRevision:room(host).revision});await start(host,[host.session.participantId]);
    expect(room(host).match?.turnDeadline).toBeGreaterThan(Date.now());await expect.poll(()=>room(host).match?.phase,{timeout:18_000,interval:200}).toBe('finished');expect(room(host).match?.completedRounds).toBe(1);
  },22_000);
});
