import {afterEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import {BASIC_CONFIG} from '@confrade/shared';
import type {ClientToServerEvents,ServerToClientEvents,GameView,RoomInput,RoomResponse,SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {orderedDeck} from '../fixtures/cards.js';

type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;session:SessionReady;views:GameView[]};
describe('configuração do 21 em transporte real',()=>{
  const clients:Client[]=[];let app:ReturnType<typeof createArcadeServer>|undefined;
  afterEach(async()=>{clients.splice(0).forEach(c=>c.socket.disconnect());await app?.close();});
  async function connect(url:string){const socket:Client['socket']=io(url,{transports:['websocket'],autoConnect:false,reconnection:false});const views:GameView[]=[];socket.on('game:state',view=>views.push(view));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});const client={socket,views,session};clients.push(client);return client;}
  const send=(c:Client,input:RoomInput):Promise<RoomResponse>=>c.socket.timeout(3000).emitWithAck('room:command',{...input,requestId:randomUUID()});
  it('alternância, prazo renovado por ação e cartas públicas não dão poderes sobre mãos alheias',async()=>{
    let now=1000;app=createArcadeServer({now:()=>now,deckFactory:()=>orderedDeck(['2','3','4','2','3','4','5','2'])});await new Promise<void>(resolve=>app!.httpServer.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;
    const host=await connect(url),guest=await connect(url),watch=await connect(url);
    let result=await send(host,{action:'create',nickname:'Mestre',gameId:'twenty-one'});if(!result.ok||!result.room)throw Error('create');const code=result.room.code;
    await send(guest,{action:'join',nickname:'Bardo',code});await send(watch,{action:'join',nickname:'Observador',code});await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});result=await send(host,{action:'add-npc',nickname:'Ferreiro'});if(!result.ok||!result.room)throw Error('npc');const npc=result.room.npcs[0]!.id;
    result=await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,mode:'competitive',victory:'exact-21',cardVisibility:'open',turnSeconds:15},expectedRoomRevision:result.room.revision});if(!result.ok||!result.room)throw Error('configure');
    result=await send(host,{action:'start-round',playerIds:[host.session.participantId,guest.session.participantId,npc],expectedRoomRevision:result.room.revision});if(!result.ok||!result.room?.round)throw Error('start');let room=result.room;
    expect(room.match!.turnDeadline).toBe(16000);await expect.poll(()=>watch.views.at(-1)?.round?.players.every(p=>p.hands?.[0]?.cards.length===2)).toBe(true);expect(watch.views.at(-1)?.controlledHands).toEqual([]);
    expect(await send(watch,{action:'game-action',playerId:host.session.participantId,move:'hit',roundId:room.round!.id,expectedRevision:room.round!.revision})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
    now=2000;result=await send(host,{action:'game-action',move:'hit',roundId:room.round!.id,expectedRevision:room.round!.revision});if(!result.ok||!result.room?.round)throw Error('hit');room=result.room;
    expect(room.round!.currentPlayerId).toBe(guest.session.participantId);expect(room.match!.turnDeadline).toBe(17000);
    expect(await send(guest,{action:'game-action',playerId:npc,move:'hit',roundId:room.round!.id,expectedRevision:room.round!.revision})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
    expect(await send(host,{action:'configure-game',settings:{...room.settings,cardVisibility:'hidden'},expectedRoomRevision:room.revision})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
    await send(host,{action:'end-match'});result=await send(host,{action:'return-lobby'});if(!result.ok||!result.room)throw Error('lobby');
    result=await send(host,{action:'configure-game',settings:{...result.room.settings,cardVisibility:'hidden'},expectedRoomRevision:result.room.revision});if(!result.ok||!result.room)throw Error('hidden');
    result=await send(host,{action:'start-round',playerIds:[host.session.participantId,guest.session.participantId,npc],expectedRoomRevision:result.room.revision});expect(result).toMatchObject({ok:true});
    await expect.poll(()=>watch.views.at(-1)?.round?.id).toBe(result.ok?result.room!.round!.id:'');expect(watch.views.at(-1)!.round!.players.every(p=>p.hands===undefined)).toBe(true);expect(watch.views.at(-1)!.hand).toBeNull();expect(watch.views.at(-1)!.controlledHands).toEqual([]);
  });
});
