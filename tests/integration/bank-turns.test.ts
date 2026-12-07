import {it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import {BASIC_CONFIG} from '@confrade/shared';
import type {GameView,RoomInput,RoomResponse,SessionReady,ClientToServerEvents,ServerToClientEvents} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {orderedDeck} from '../fixtures/cards.js';
it.each([false,true])('banca responde durante a mão em sockets reais, configuração personalizada=%s',async(custom)=>{
  const app=createArcadeServer({deckFactory:()=>orderedDeck(['2','2','3','3','2','4','3','5'])});const clients:Socket<ServerToClientEvents,ClientToServerEvents>[]=[];
  try{
    await new Promise<void>(resolve=>app.httpServer.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;
    async function connect(){const socket:Socket<ServerToClientEvents,ClientToServerEvents>=io(url,{transports:['websocket'],autoConnect:false,reconnection:false});clients.push(socket);const views:GameView[]=[];socket.on('game:state',v=>views.push(v));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});return{socket,session,views};}
    const host=await connect(),watch=await connect();const send=(input:RoomInput):Promise<RoomResponse>=>host.socket.timeout(3000).emitWithAck('room:command',{...input,requestId:randomUUID()});
    let result=await send({action:'create',nickname:'Mestre',gameId:'twenty-one'});if(!result.ok||!result.room)throw Error('create');let room=result.room;
    const joined=await watch.socket.timeout(3000).emitWithAck('room:command',{action:'join',nickname:'Observador',code:room.code,requestId:randomUUID()});if(!joined.ok||!joined.room)throw Error('join');room=joined.room;
    if(custom){result=await send({action:'configure-game',settings:{...BASIC_CONFIG,scoring:'points'},expectedRoomRevision:room.revision});if(!result.ok||!result.room)throw Error('configure');room=result.room;}
    result=await send({action:'start-round',playerIds:[host.session.participantId],expectedRoomRevision:room.revision});if(!result.ok||!result.room?.round)throw Error('start');room=result.room;
    for(const total of [9,14]){
      result=await send({action:'game-action',move:'hit',roundId:room.round!.id,expectedRevision:room.round!.revision});if(!result.ok||!result.room?.round)throw Error('hit');room=result.room;
      expect(room.round).toMatchObject({phase:'playing',currentPlayerId:host.session.participantId,dealer:{total,hiddenCount:0}});
      await expect.poll(()=>watch.views.at(-1)?.round?.revision).toBe(room.round!.revision);expect(watch.views.at(-1)!.hand).toBeNull();expect(watch.views.at(-1)!.controlledHands??[]).toEqual([]);
    }
    await expect.poll(()=>host.views.at(-1)?.hand?.total).toBe(10);
  }finally{clients.forEach(c=>c.disconnect());await app.close();}
});
