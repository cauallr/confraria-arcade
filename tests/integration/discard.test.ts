import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import {BASIC_DISCARD_CONFIG,gameViewSchema,roomSchema} from '@confrade/shared';
import type {ClientToServerEvents,GameView,Room,RoomInput,RoomResponse,ServerToClientEvents,SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {winningRuneDeck} from '../fixtures/runes.js';
type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;session:SessionReady;rooms:Room[];views:GameView[]};
describe('Última Runa nas salas e sockets existentes',()=>{
  let app:ReturnType<typeof createArcadeServer>;let url:string;const clients:Client[]=[];
  beforeEach(async()=>{app=createArcadeServer({discardDeckFactory:winningRuneDeck});await new Promise<void>(resolve=>app.httpServer.listen(0,'127.0.0.1',resolve));url=`http://127.0.0.1:${(app.httpServer.address() as AddressInfo).port}`;});
  afterEach(async()=>{clients.splice(0).forEach(c=>c.socket.disconnect());await app.close();});
  async function connect(token?:string){const socket:Client['socket']=io(url,{transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true,auth:{token}});const rooms:Room[]=[];const views:GameView[]=[];socket.on('room:state',r=>rooms.push(r));socket.on('game:state',v=>views.push(v));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});const c={socket,session,rooms,views};clients.push(c);return c;}
  async function send(c:Client,input:RoomInput,requestId=randomUUID()):Promise<RoomResponse>{return c.socket.timeout(3000).emitWithAck('room:command',{...input,requestId});}
  const room=(c:Client)=>c.rooms.at(-1)!;
  async function prepare(){const [host,guest,spectator]=await Promise.all([connect(),connect(),connect()]);const created=await send(host,{action:'create',nickname:'Mestre',gameId:'discard'});if(!created.ok||!created.room)throw new Error('create');expect(created.room.selectedGameId).toBe('discard');await send(guest,{action:'join',code:created.room.code,nickname:'Bardo'});await send(spectator,{action:'join',code:created.room.code,nickname:'Observador'});await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});return {host,guest,spectator};}
  async function start(host:Client,ids:string[]){const r=await send(host,{action:'start-round',playerIds:ids,expectedRoomRevision:room(host).revision});if(!r.ok||!r.room?.discard)throw new Error(JSON.stringify(r));await expect.poll(()=>host.views.at(-1)?.discard?.state.round.id).toBe(r.room.discard.round.id);return r.room;}
  it('compra mantém turno e prazo e permite carta anterior, sem revelar mãos a outros clientes',async()=>{
    const {host,guest,spectator}=await prepare();await send(host,{action:'configure-discard',settings:{...BASIC_DISCARD_CONFIG,turnSeconds:15},expectedRoomRevision:room(host).revision});
    const before=await start(host,[host.session.participantId,guest.session.participantId]);const original=host.views.at(-1)!.discard!.hands[0]!.cards[0]!;const r=before.discard!.round;
    const drawn=await send(host,{action:'discard-action',roundId:r.id,expectedRevision:r.revision,move:{type:'draw'}});expect(drawn).toMatchObject({ok:true,room:{discard:{turnDeadline:before.discard!.turnDeadline,round:{turn:r.turn,currentPlayerId:host.session.participantId}}}});
    await expect.poll(()=>host.views.at(-1)?.discard?.hands[0]?.cards.length).toBe(8);expect(host.views.at(-1)!.discard!.hands[0]!.playableIds).toContain(original.id);
    const current=room(host).discard!.round;expect(await send(host,{action:'discard-action',roundId:current.id,expectedRevision:current.revision,move:{type:'draw'}})).toMatchObject({ok:false,code:'ILLEGAL_MOVE'});
    expect(await send(host,{action:'discard-action',roundId:current.id,expectedRevision:current.revision,move:{type:'play',cardId:original.id}})).toMatchObject({ok:true});
    await expect.poll(()=>host.views.at(-1)?.discard?.hands[0]?.cards.length).toBe(7);expect(guest.views.every(v=>!v.discard||v.discard.hands.every(h=>h.playerId===guest.session.participantId))).toBe(true);expect(spectator.views.every(v=>!v.discard||v.discard.hands.length===0)).toBe(true);
  });
  it('criar já seleciona o jogo; dois humanos concluem campeonato sem expor mãos',async()=>{
    const {host,guest,spectator}=await prepare();await send(host,{action:'configure-discard',settings:{...BASIC_DISCARD_CONFIG,mode:'championship',ending:'rounds',rounds:1},expectedRoomRevision:room(host).revision});await start(host,[host.session.participantId,guest.session.participantId]);
    await expect.poll(()=>guest.views.at(-1)?.discard?.hands.length).toBe(1);await expect.poll(()=>spectator.views.at(-1)?.discard?.hands.length).toBe(0);
    let replay:RoomInput|null=null;const replayId=randomUUID();
    for(let guard=0;room(host).discard!.phase==='active'&&guard<12;guard++) {
      const privateHand=host.views.at(-1)!.discard!.hands[0]!;let r=room(host).discard!.round;
      if(privateHand.cards.length===2&&!r.players[0]!.announced){await send(host,{action:'discard-action',roundId:r.id,expectedRevision:r.revision,move:{type:'announce'}});r=room(host).discard!.round;}
      const card=host.views.at(-1)!.discard!.hands[0]!.cards[0]!;const command:RoomInput={action:'discard-action',roundId:r.id,expectedRevision:r.revision,move:{type:'play',cardId:card.id,...(card.color===null?{color:'ember' as const}:{})}};
      const result=await send(host,command,replay?randomUUID():replayId);expect(result.ok).toBe(true);if(!replay)replay=command;
      await expect.poll(()=>host.views.at(-1)?.discard?.state.round.revision).toBe(room(host).discard!.round.revision);
    }
    const done=room(host);expect(done.discard?.phase).toBe('finished');expect(done.discard?.winnerIds).toEqual([host.session.participantId]);expect(done.discard!.players[0]!.points).toBeGreaterThan(0);
    await expect.poll(()=>guest.views.at(-1)?.discard?.state.phase).toBe('finished');expect(await send(host,replay!,replayId)).toMatchObject({ok:true,room:{discard:{completedRounds:1,players:done.discard!.players}}});
    expect(spectator.views.every(v=>!v.discard||v.discard.hands.length===0)).toBe(true);expect(host.views.every(v=>gameViewSchema.safeParse(v).success)).toBe(true);expect(host.rooms.every(r=>roomSchema.safeParse(r).success)).toBe(true);expect(done.discard!.round.players.every(p=>!('cards' in p))).toBe(true);
    const lobby=await send(host,{action:'return-lobby'});expect(lobby).toMatchObject({ok:true,room:{id:done.id,code:done.code,discard:null}});await send(host,{action:'select-game',gameId:'twenty-one'});expect(room(host).selectedGameId).toBe('twenty-one');expect(room(guest).code).toBe(done.code);
  });
  it('host controla dois NPCs e mão própria; rivais não controlam nem recebem segredos',async()=>{
    const {host,guest,spectator}=await prepare();for(const nickname of ['Guarda','Bardo NPC'])await send(host,{action:'add-npc',nickname});const ids=[host.session.participantId,guest.session.participantId,...room(host).npcs.map(n=>n.id)];await start(host,ids);
    await expect.poll(()=>host.views.at(-1)?.discard?.hands.length).toBe(3);await expect.poll(()=>guest.views.at(-1)?.discard?.hands.length).toBe(1);await expect.poll(()=>spectator.views.at(-1)?.discard?.hands.length).toBe(0);
    const r=room(host).discard!.round;const npcId=ids[2]!;const command={action:'discard-action' as const,roundId:r.id,expectedRevision:r.revision,move:{type:'draw' as const}};
    expect(await send(guest,{...command,playerId:npcId})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});expect(await send(host,{...command,playerId:guest.session.participantId})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});expect(await send(guest,command)).toMatchObject({ok:false,code:'NOT_YOUR_TURN'});
    const guestCard=guest.views.at(-1)!.discard!.hands[0]!.cards[0]!;expect(await send(host,{...command,move:{type:'play',cardId:guestCard.id}})).toMatchObject({ok:false,code:'ILLEGAL_MOVE'});
    expect(await send(host,{...command,actorId:guest.session.participantId} as typeof command)).toMatchObject({ok:false,code:'INVALID_PAYLOAD'});
    expect(await send(host,{action:'select-game',gameId:'twenty-one'})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});expect(await send(host,{action:'return-lobby'})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
    expect(await send(host,{action:'end-match'})).toMatchObject({ok:true,room:{discard:{phase:'finished'}}});expect(host.views.every(v=>!v.discard?.hands.some(h=>h.playerId===guest.session.participantId))).toBe(true);
  });
  it('mínimo/máximo, configuração e administração são validados no servidor',async()=>{
    const {host,guest}=await prepare();expect(await send(guest,{action:'configure-discard',settings:BASIC_DISCARD_CONFIG,expectedRoomRevision:room(guest).revision})).toMatchObject({ok:false,code:'FORBIDDEN'});
    await send(host,{action:'add-npc',nickname:'Ferreiro'});const npc=room(host).npcs[0]!;await send(host,{action:'configure-table',maxPlayers:1});expect(await send(host,{action:'start-round',playerIds:[host.session.participantId,npc.id],expectedRoomRevision:room(host).revision})).toMatchObject({ok:false,code:'INVALID_ROSTER'});
    await send(host,{action:'configure-table',maxPlayers:10});expect(await send(host,{action:'start-round',playerIds:[host.session.participantId],expectedRoomRevision:room(host).revision})).toMatchObject({ok:false,code:'INVALID_ROSTER'});await start(host,[host.session.participantId,guest.session.participantId]);
    const r=room(host).discard!.round;expect(await send(guest,{action:'skip-turn',roundId:r.id,expectedRevision:r.revision})).toMatchObject({ok:false,code:'FORBIDDEN'});expect(await send(host,{action:'configure-discard',settings:BASIC_DISCARD_CONFIG,expectedRoomRevision:room(host).revision})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
    expect(await send(host,{action:'skip-turn',roundId:r.id,expectedRevision:r.revision})).toMatchObject({ok:true,room:{discard:{round:{currentPlayerId:guest.session.participantId,players:[expect.objectContaining({cardCount:8}),expect.anything()]}}}});
    expect(await send(host,{action:'discard-action',roundId:r.id,expectedRevision:r.revision,move:{type:'draw'}})).toMatchObject({ok:false,code:'STALE_STATE'});
  });
  it('queda/retorno não recupera cartas; nova aba conectada transfere sem desistência',async()=>{
    const {host,guest}=await prepare();await send(host,{action:'add-npc',nickname:'Guarda'});await start(host,[host.session.participantId,guest.session.participantId,room(host).npcs[0]!.id]);
    const takeover=await connect(host.session.token);await expect.poll(()=>host.socket.connected).toBe(false);expect(room(takeover).discard?.players.find(p=>p.id===host.session.participantId)?.withdrawn).toBe(false);
    guest.socket.disconnect();await expect.poll(()=>room(takeover).discard?.players.find(p=>p.id===guest.session.participantId)?.withdrawn).toBe(true);const restored=await connect(guest.session.token);await expect.poll(()=>restored.views.at(-1)?.discard?.hands.length).toBe(0);
    await send(takeover,{action:'decide',targetId:restored.session.participantId,approve:true});await expect.poll(()=>restored.views.at(-1)?.discard?.hands.length).toBe(0);const r=room(takeover).discard!.round;expect(await send(restored,{action:'discard-action',roundId:r.id,expectedRevision:r.revision,move:{type:'draw'}})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
  });
});
