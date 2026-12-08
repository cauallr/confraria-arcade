import {it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import {BASIC_CONFIG} from '@confrade/shared';
import type {ClientToServerEvents,ServerToClientEvents,GameView,RoomInput,RoomResponse,SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {orderedDeck} from '../fixtures/cards.js';
it('não envia a terceira carta/total a rivais ou espectadores e só revela no fim configurado',async()=>{
  const app=createArcadeServer({deckFactory:()=>orderedDeck(['2','3','3','4','5'])});type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;session:SessionReady;views:GameView[]};const clients:Client[]=[];
  try{
    await new Promise<void>(resolve=>app.httpServer.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;
    async function connect(){const socket:Client['socket']=io(url,{transports:['websocket'],autoConnect:false,reconnection:false});const views:GameView[]=[];socket.on('game:state',v=>views.push(v));const session=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});const c={socket,session,views};clients.push(c);return c;}
    const host=await connect(),guest=await connect(),watch=await connect();const send=(c:Client,input:RoomInput):Promise<RoomResponse>=>c.socket.timeout(3000).emitWithAck('room:command',{...input,requestId:randomUUID()});
    let result=await send(host,{action:'create',nickname:'Mestre',gameId:'twenty-one'});if(!result.ok||!result.room)throw Error('create');const code=result.room.code;
    await send(guest,{action:'join',nickname:'Bardo',code});await send(watch,{action:'join',nickname:'Observador',code});result=await send(host,{action:'decide',targetId:guest.session.participantId,approve:true});if(!result.ok||!result.room)throw Error('approve');
    result=await send(host,{action:'configure-game',settings:{...BASIC_CONFIG,mode:'competitive',cardVisibility:'first-two',revealAtEnd:'match',ending:'rounds',rounds:2},expectedRoomRevision:result.room.revision});if(!result.ok||!result.room)throw Error('configure');let room=result.room;
    for(let round=0;round<2;round++){
      result=await send(host,{action:'start-round',playerIds:[host.session.participantId,guest.session.participantId],expectedRoomRevision:room.revision});if(!result.ok||!result.room?.round)throw Error('start');room=result.room;
      result=await send(host,{action:'game-action',move:'hit',roundId:room.round!.id,expectedRevision:room.round!.revision});if(!result.ok||!result.room?.round)throw Error('hit');room=result.room;
      for(const c of [host,guest,watch]){await expect.poll(()=>c.views.at(-1)?.round?.revision).toBe(room.round!.revision);expect(c.views.at(-1)!.round!.players[0]!.hands![0]).toMatchObject({cards:[{rank:'2'},{rank:'3'}],hiddenCount:1,total:null,blackjack:null});}
      expect(host.views.at(-1)!.hand!.cards).toHaveLength(3);expect(guest.views.at(-1)!.controlledHands!.every(h=>h.playerId===guest.session.participantId)).toBe(true);expect(watch.views.at(-1)!.controlledHands).toEqual([]);
      expect(await send(host,{action:'configure-game',settings:{...room.settings,cardVisibility:'open'},expectedRoomRevision:room.revision})).toMatchObject({ok:false,code:'MATCH_IN_PROGRESS'});
      result=await send(guest,{action:'game-action',move:'stand',roundId:room.round!.id,expectedRevision:room.round!.revision});if(!result.ok||!result.room?.round)throw Error('stand');room=result.room;
      result=await send(host,{action:'game-action',move:'stand',roundId:room.round!.id,expectedRevision:room.round!.revision});if(!result.ok||!result.room?.round)throw Error('stand');room=result.room;
      await expect.poll(()=>watch.views.at(-1)?.round?.revision).toBe(room.round!.revision);const view=watch.views.at(-1)!.round!;
      expect(view.handsRevealed).toBe(round===1);expect(view.players[0]!.hands![0]!.cards).toHaveLength(round===1?3:2);expect(view.players[0]!.hands![0]!.total).toBe(round===1?10:null);expect(view.players[0]!.hands![0]!.result).toBe('win');
    }
  }finally{clients.forEach(c=>c.socket.disconnect());await app.close();}
});
