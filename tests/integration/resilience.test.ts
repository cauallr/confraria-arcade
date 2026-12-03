import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import {gameViewSchema,roomSchema} from '@confrade/shared';
import type {ClientToServerEvents,GameView,Room,RoomInput,ServerToClientEvents,SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {winningRuneDeck} from '../fixtures/runes.js';
type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;session:SessionReady;rooms:Room[];views:GameView[]};
describe('E7 em transporte real',()=>{
  let app:ReturnType<typeof createArcadeServer>;let url:string;let now:number;const clients:Client[]=[];
  beforeEach(async()=>{now=Date.now();app=createArcadeServer({now:()=>now,discardDeckFactory:winningRuneDeck});await new Promise<void>(r=>app.httpServer.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;});
  afterEach(async()=>{clients.splice(0).forEach(c=>c.socket.disconnect());await app.close();});
  async function connect(token?:string) {const socket:Client['socket']=io(url,{transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true,auth:{token}});const rooms:Room[]=[];const views:GameView[]=[];socket.on('room:state',r=>rooms.push(r));socket.on('game:state',v=>views.push(v));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});const client={socket,rooms,views,session};clients.push(client);return client;}
  const send=(c:Client,input:RoomInput)=>c.socket.timeout(3000).emitWithAck('room:command',{...input,requestId:randomUUID()});
  const room=(c:Client)=>c.rooms.at(-1)!;
  async function prepare(){const host=await connect();const guest=await connect();const spectator=await connect();const created=await send(host,{action:'create',gameId:'discard',nickname:'Mestre'});if(!created.ok||!created.room)throw new Error('create');for(const c of [guest,spectator])await send(c,{action:'join',code:created.room.code,nickname:c===guest?'Bardo':'Observador'});await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});await send(host,{action:'add-npc',nickname:'Ferreiro'});return {host,guest,spectator};}
  it('sucessão com relógio determinístico muda projeção privada e recusa comandos do antigo host',async()=>{
    const {host,guest,spectator}=await prepare();await send(host,{action:'set-cohost',targetId:guest.session.participantId});const npc=room(host).npcs[0]!;await send(host,{action:'start-round',playerIds:[host.session.participantId,guest.session.participantId,npc.id],expectedRoomRevision:room(host).revision});
    await expect.poll(()=>host.views.at(-1)?.discard?.hands.length).toBe(2);await expect.poll(()=>guest.views.at(-1)?.discard?.hands.map(h=>h.playerId)).toEqual([guest.session.participantId]);
    host.socket.disconnect();await expect.poll(()=>room(guest).members[0]?.connected).toBe(false);now+=30_000;await send(spectator,{action:'configure-table',maxPlayers:8});await expect.poll(()=>room(guest).members[0]?.absent).toBe(true);expect(room(guest).hostId).toBe(host.session.participantId);
    now+=30_000;await send(guest,{action:'set-cohost',targetId:null});await expect.poll(()=>room(guest).hostId).toBe(guest.session.participantId);await expect.poll(()=>guest.views.at(-1)?.discard?.hands.map(h=>h.playerId)).toEqual([guest.session.participantId,npc.id]);
    const old=await connect(host.session.token);await expect.poll(()=>old.views.length).toBeGreaterThan(0);expect(old.views.at(-1)?.discard?.hands).toEqual([]);expect(old.views.at(-1)?.administration).toBeUndefined();const round=room(guest).discard!.round;
    expect(await send(old,{action:'discard-action',playerId:npc.id,move:{type:'draw'},roundId:round.id,expectedRevision:round.revision})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
    expect(spectator.views.every(v=>(!v.discard||v.discard.hands.length===0)&&!v.administration)).toBe(true);expect(guest.views.every(v=>gameViewSchema.safeParse(v).success)).toBe(true);expect(guest.rooms.every(r=>roomSchema.safeParse(r).success)).toBe(true);
  });
  it('expulsão retira assinatura do canal; bloqueio sobrevive a reconexão e muda de nome',async()=>{
    const {host,guest}=await prepare();const code=room(host).code;const removed=new Promise<{code:string}>(r=>guest.socket.once('room:removed',r));await send(host,{action:'kick',targetId:guest.session.participantId});expect(await removed).toEqual({code});const count=guest.rooms.length;await send(host,{action:'add-npc',nickname:'Guarda'});expect(guest.rooms).toHaveLength(count);
    const restored=await connect(guest.session.token);expect(restored.session.room).toBeNull();expect(await send(restored,{action:'join',code,nickname:'Disfarçado'})).toMatchObject({ok:false,code:'ROOM_BLOCKED'});await send(host,{action:'unblock',targetId:guest.session.participantId});expect(await send(restored,{action:'join',code,nickname:'Bardo'})).toMatchObject({ok:true,room:{members:expect.arrayContaining([expect.objectContaining({id:guest.session.participantId,participation:'spectator',request:'pending'})])}});
  });
  it('nova aba assume cartas uma única vez; desistência e reaprovação não restauram a mão',async()=>{
    const {host,guest}=await prepare();await send(host,{action:'start-round',playerIds:[host.session.participantId,guest.session.participantId,room(host).npcs[0]!.id],expectedRoomRevision:room(host).revision});const before=room(host).discard!.round;
    const takeover=await connect(guest.session.token);await expect.poll(()=>guest.socket.connected).toBe(false);expect(takeover.session.room?.discard?.round).toEqual(before);await expect.poll(()=>takeover.views.at(-1)?.discard?.hands.length).toBe(1);
    await send(takeover,{action:'withdraw'});await expect.poll(()=>takeover.views.at(-1)?.discard?.hands.length).toBe(0);await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});expect(takeover.views.at(-1)?.discard?.hands).toEqual([]);
    const r=room(host).discard!.round;const [a,b]=await Promise.all([send(host,{action:'skip-turn',roundId:r.id,expectedRevision:r.revision}),send(host,{action:'skip-turn',roundId:r.id,expectedRevision:r.revision})]);expect([a,b].filter(x=>x.ok)).toHaveLength(1);expect([a,b].filter(x=>!x.ok&&x.code==='STALE_STATE')).toHaveLength(1);
  });
});
