import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {BASIC_CONFIG,DEFAULT_TABLE_SETTINGS,TABLE_21_DEFAULTS,gameViewSchema} from '@confrade/shared';
import type {RoomInput} from '@confrade/shared';
import {RoomService} from '../../apps/server/src/rooms/service.js';
import {MemoryRoomRepository} from '../../apps/server/src/rooms/repository.js';
import {MemorySessionStore} from '../../apps/server/src/sessions/store.js';
import {orderedDeck} from '../fixtures/cards.js';
import {soundEvents} from '../../apps/web/src/audio/soundEvents.js';

describe('configuração geral de mesa',()=>{
  it('coloca um espectador aprovado apenas no próximo sorteio do Bingo',()=>{
    let now=1000;
    const sessions=new MemorySessionStore();
    const service=new RoomService(new MemoryRoomRepository(),sessions,{now:()=>now,codeGenerator:()=> 'ABCDEFGH'});
    const host=sessions.connect(undefined,'host').session;
    const guest=sessions.connect(undefined,'guest').session;
    const send=(who:typeof host,input:RoomInput)=>service.execute(who,who.socketId,{...input,requestId:randomUUID()}).response;
    const room=()=>service.snapshot('ABCDEFGH')!;
    expect(send(host,{action:'create',nickname:'Aurora',gameId:'bingo'}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send(guest,{action:'join',nickname:'Lia',code:room().code}).ok).toBe(true);
    expect(send(guest,{action:'seat-next',playerId:guest.id})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(send(host,{action:'seat-next',playerId:guest.id}).ok).toBe(true);
    expect(room().seatIncoming).toEqual([guest.id]);
    expect(room().bingo?.players.map(player=>player.id)).toEqual([host.id]);
    for(let turn=0;turn<80&&room().bingo?.phase!=='finished';turn++){
      const deadline=service.deadline(room().code)!;
      now=deadline.at;
      expect(service.expire(room().code,deadline.key)).toBe(true);
    }
    expect(room().bingo?.phase).toBe('finished');
    const next=service.deadline(room().code)!;
    now=next.at;
    expect(service.expire(room().code,next.key)).toBe(true);
    expect(room().bingo?.players.map(player=>player.id)).toEqual([host.id,guest.id]);
    expect(room().seatQueue).toBeUndefined();
  });

  it('mantém escolha inicial privada, cobra e paga PO uma vez e leva o saldo a outro jogo',()=>{
    let now=1000;
    const sessions=new MemorySessionStore();
    const service=new RoomService(new MemoryRoomRepository(),sessions,{now:()=>now,codeGenerator:()=> 'ABCDEFGH',
      deckFactory:()=>orderedDeck(['10','9','9','K','8','K','4'])});
    const host=sessions.connect(undefined,'host').session;
    const guest=sessions.connect(undefined,'guest').session;
    const send=(who:typeof host,input:RoomInput)=>service.execute(who,who.socketId,{...input,requestId:randomUUID()}).response;
    const room=()=>service.snapshot('ABCDEFGH')!;
    const table=structuredClone(DEFAULT_TABLE_SETTINGS);table.order='manual';table.bets['twenty-one']={enabled:true,amount:20};
    expect(send(host,{action:'create',nickname:'Aurora',fullName:'Aurora da Luz',gameId:'twenty-one'}).ok).toBe(true);
    expect(send(host,{action:'configure-shared-table',settings:table}).ok).toBe(true);
    expect(send(host,{action:'configure-game',settings:{...BASIC_CONFIG,...TABLE_21_DEFAULTS,decisionSeconds:5,cardVisibility:'extra'},expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send(guest,{action:'join',nickname:'Lia',code:room().code}).ok).toBe(true);
    expect(send(host,{action:'decide',targetId:guest.id,approve:true}).ok).toBe(true);
    expect(send(guest,{action:'fund-table',playerId:guest.id,amount:50})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(send(host,{action:'fund-table',playerId:guest.id,amount:50}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id,guest.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    const round=room().round!;
    expect(round.players.map(p=>p.id)).toEqual([host.id,guest.id]);
    expect(room().po).toEqual({[host.id]:180,[guest.id]:30});
    expect(room().decisionAt).toBe(6000);
    expect(round.players[1]?.hands?.[0]).toMatchObject({cards:[],hiddenCount:2,hiddenFirst:true,total:null});
    expect(send(host,{action:'game-intent',playerId:host.id,roundId:round.id,move:'stand'}).ok).toBe(true);
    expect(send(guest,{action:'game-intent',playerId:guest.id,roundId:round.id,move:'stand'}).ok).toBe(true);
    const hostView=service.gameView(host)!;
    expect(gameViewSchema.safeParse(hostView).success).toBe(true);
    expect(hostView.intents).toEqual({[host.id]:'stand'});
    expect(service.gameView(guest)?.intents).toEqual({[guest.id]:'stand'});
    expect(service.tableMessage(host,host.socketId,{kind:'throw',targetId:guest.id,reaction:'tomato'})).toMatchObject({playerId:host.id});
    expect(service.tableMessage(host,host.socketId,{kind:'throw',targetId:randomUUID(),reaction:'tomato'})).toBeNull();
    now=6000;
    expect(service.expire(room().code,service.deadline(room().code)!.key)).toBe(true);
    expect(room().openingMoves).toBe(true);
    for(let choice=0;choice<2;choice++) {
      const deadline=service.deadline(room().code)!;
      now=deadline.at;
      expect(service.expire(room().code,deadline.key)).toBe(true);
    }
    expect(room().round?.phase).toBe('finished');
    expect(room().po).toEqual({[host.id]:220,[guest.id]:30});
    expect(room().tablePot).toMatchObject({amount:40,settled:true,winners:[host.id]});
    expect(send(host,{action:'switch-game',gameId:'poker',confirmEnd:true,expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(room().po).toEqual({[host.id]:220,[guest.id]:30});
    expect(room().pokerFunds).toEqual(room().po);
    table.bets.poker.enabled=false;
    expect(send(host,{action:'configure-shared-table',settings:table}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id,guest.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(room().poker?.players.map(player=>player.stack)).toEqual([195,190]);
    expect(room().po).toEqual({[host.id]:220,[guest.id]:30});
  });

  it('preserva o turno completo sem pré-escolha e executa só as decisões enviadas',()=>{
    let now=1000;
    const sessions=new MemorySessionStore();
    const service=new RoomService(new MemoryRoomRepository(),sessions,{codeGenerator:()=> 'ABCDEFGH',now:()=>now,deckFactory:()=>orderedDeck(['10','9','9','K','8','K','4'])});
    const host=sessions.connect(undefined,'host').session;
    const guest=sessions.connect(undefined,'guest').session;
    const send=(who:typeof host,input:RoomInput)=>service.execute(who,who.socketId,{...input,requestId:randomUUID()}).response;
    const room=()=>service.snapshot('ABCDEFGH')!;
    expect(send(host,{action:'create',nickname:'Aurora',gameId:'twenty-one'}).ok).toBe(true);
    expect(send(host,{action:'configure-shared-table',settings:{...DEFAULT_TABLE_SETTINGS,order:'manual'}}).ok).toBe(true);
    expect(send(host,{action:'configure-game',settings:{...BASIC_CONFIG,...TABLE_21_DEFAULTS,decisionSeconds:5},expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send(guest,{action:'join',nickname:'Lia',code:room().code}).ok).toBe(true);
    expect(send(host,{action:'decide',targetId:guest.id,approve:true}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id,guest.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    const planning=room();
    expect(send(guest,{action:'game-intent',playerId:guest.id,roundId:planning.round!.id,move:'stand'}).ok).toBe(true);
    now=planning.decisionAt!;
    expect(service.expire(room().code,service.deadline(room().code)!.key)).toBe(true);
    const acting=room();
    expect(acting.round?.currentPlayerId).toBe(host.id);
    expect(acting.match?.turnDeadline).toBe(now+12000);
    expect(soundEvents(planning,acting,host.id)).toContain('turn');
    expect(soundEvents(planning,acting,guest.id)).not.toContain('turn');
    expect(send(host,{action:'game-action',playerId:host.id,roundId:acting.round!.id,expectedRevision:acting.round!.revision,move:'stand'}).ok).toBe(true);
    expect(room().openingMoves).toBe(true);
    expect(soundEvents(acting,room(),guest.id)).not.toContain('turn');
    const opening=service.deadline(room().code)!;
    now=opening.at;
    expect(service.expire(room().code,opening.key)).toBe(true);
    expect(room().round?.phase).toBe('finished');
  });

  it('aguarda o jogador parar com 21 e só revela as cartas do estouro quando ele escolhe',()=>{
    const sessions=new MemorySessionStore();
    const service=new RoomService(new MemoryRoomRepository(),sessions,{codeGenerator:()=> 'ABCDEFGH',
      deckFactory:()=>orderedDeck(['A','10','K','9','5'])});
    const host=sessions.connect(undefined,'host').session;
    const guest=sessions.connect(undefined,'guest').session;
    const send=(who:typeof host,input:RoomInput)=>service.execute(who,who.socketId,{...input,requestId:randomUUID()}).response;
    const room=()=>service.snapshot('ABCDEFGH')!;
    expect(send(host,{action:'create',nickname:'Aurora',gameId:'twenty-one'}).ok).toBe(true);
    expect(send(host,{action:'configure-game',settings:{...BASIC_CONFIG,...TABLE_21_DEFAULTS,mode:'competitive',decisionSeconds:0},expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send(guest,{action:'join',nickname:'Lia',code:room().code}).ok).toBe(true);
    expect(send(host,{action:'decide',targetId:guest.id,approve:true}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id,guest.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    const turn=()=>({roundId:room().round!.id,expectedRevision:room().round!.revision});
    const firstTurn=room();
    expect(firstTurn.round?.currentPlayerId).toBe(host.id);
    expect(room().round?.players[0]).toMatchObject({status:'playing'});
    expect(service.gameView(host)?.controlledHands?.[0]?.hands[0]?.moves).toEqual(['stand']);
    expect(send(host,{action:'game-action',playerId:host.id,move:'stand',...turn()}).ok).toBe(true);
    expect(soundEvents(firstTurn,room(),guest.id)).toContain('turn');
    expect(soundEvents(firstTurn,room(),host.id)).not.toContain('turn');
    expect(send(guest,{action:'game-action',playerId:guest.id,move:'hit',...turn()}).ok).toBe(true);
    expect(room().round?.players[1]?.hands).toBeUndefined();
    expect(send(host,{action:'game-show',playerId:guest.id,roundId:turn().roundId}).ok).toBe(false);
    expect(send(guest,{action:'game-show',playerId:guest.id,roundId:turn().roundId}).ok).toBe(true);
    expect(room().round?.players[1]?.hands?.[0]).toMatchObject({total:24,hiddenCount:0,status:'bust'});
  });
});
