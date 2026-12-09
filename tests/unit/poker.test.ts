import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BASIC_POKER_SETTINGS, publicPokerSchema } from '@confrade/shared';
import type { Card, RoomInput } from '@confrade/shared';
import { createDeck } from '@confrade/game-21';
import { actPoker, advancePoker, createPoker, nextPokerHand, pokerActions, publicPoker } from '../../apps/server/src/rooms/poker.js';
import { comparePoker, rankPoker } from '../../apps/server/src/rooms/poker-ranking.js';
import { RoomService } from '../../apps/server/src/rooms/service.js';
import { MemoryRoomRepository } from '../../apps/server/src/rooms/repository.js';
import { MemorySessionStore } from '../../apps/server/src/sessions/store.js';

const entrants = (...stacks: number[]) => stacks.map((stack, index) => ({
  id: randomUUID(), nickname: 'Pessoa ' + (index + 1), kind: 'human' as const, stack,
}));

function deck(...names: string[]) {
  const cards = createDeck();
  const suits = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' } as const;
  const ordered = names.map(name => {
    const rank = name.slice(0, -1);
    const suit = suits[name.at(-1) as keyof typeof suits];
    return cards.splice(cards.findIndex(card => card.rank === rank && card.suit === suit), 1)[0]!;
  });
  return [...ordered, ...cards];
}

function five(...names: string[]) { return deck(...names).slice(0, names.length); }

describe('Poker da Confraria', () => {
  it('classifica a melhor mão de cinco, com ás baixo e desempate sem naipes', () => {
    const wheel = rankPoker(five('Ac','2d','3c','4s','5d','Kh','Qh'));
    expect(wheel).toMatchObject({ category: 4, tiebreak: [5] });
    const royal = rankPoker(five('As','Ks','Qs','Js','10s','3s','2d'));
    expect(royal.name).toBe('Royal flush');
    expect(rankPoker(five('Ac','Ad','As','2c','2d','Ks','Kh')).tiebreak).toEqual([14, 13]);
    expect(comparePoker(rankPoker(five('Ac','Ad','Kc','Qs','10h')), rankPoker(five('As','Ah','Kd','Qh','10s')))).toBe(0);
  });

  it('usa o botão como blind pequeno no heads-up e inverte quem age depois do flop', () => {
    const [a, b] = entrants(100, 100) as [ReturnType<typeof entrants>[number], ReturnType<typeof entrants>[number]];
    const game = createPoker([a, b], BASIC_POKER_SETTINGS, createDeck(), 0);
    expect(game.smallId).toBe(a.id);
    expect(game.bigId).toBe(b.id);
    expect(publicPokerSchema.safeParse(publicPoker(game, 0)).success).toBe(true);
    advancePoker(game, 930);
    expect(game.actorId).toBe(a.id);
    expect(actPoker(game, a.id, { type: 'check' }, 930)).toBe(false);
    expect(actPoker(game, a.id, { type: 'bet', total: 19 }, 930)).toBe(false);
    expect(actPoker(game, a.id, { type: 'call' }, 930)).toBe(true);
    expect(actPoker(game, b.id, { type: 'check' }, 930)).toBe(true);
    advancePoker(game, 1750);
    expect(game.board).toHaveLength(3);
    expect(game.actorId).toBe(b.id);
    expect(actPoker(game, b.id, { type: 'fold' }, 1750)).toBe(true);
    expect(game.winnerIds).toEqual([a.id]);
    nextPokerHand(game, createDeck(), 1800);
    expect(game.buttonId).toBe(b.id);
    expect(game.board).toHaveLength(0);
  });

  it('resolve potes paralelos sem permitir que um all-in curto dispute o excedente', () => {
    const players = entrants(30, 70, 150);
    const [a,b,c] = players.map(seat => seat.id);
    const game = createPoker(players, BASIC_POKER_SETTINGS,
      deck('Kc','Qc','Ac','Kd','Qd','Ad','Jc','2h','6s','8s','Jh','7c','10c','9d'), 0);
    advancePoker(game, 930);
    expect(game.actorId).toBe(a);
    expect(actPoker(game, a!, { type: 'bet', total: 30 }, 930)).toBe(true);
    expect(actPoker(game, b!, { type: 'bet', total: 70 }, 930)).toBe(true);
    expect(actPoker(game, c!, { type: 'call' }, 930)).toBe(true);
    expect(game.phase).toBe('dealing');
    for (let i = 0; i < 4; i++) advancePoker(game, 1800 + 850 * i);
    expect(game.phase).toBe('result');
    expect(game.players.map(p => p.stack)).toEqual([90,80,80]);
    expect(game.winnerIds).toEqual([a,b]);
  });

  it.each([false,true])('reabre a aposta só quando os aumentos curtos acumulam um aumento completo (%s)', reopen => {
    const players = entrants(100,25,reopen ? 30 : 100,100);
    const [a,b,c,d] = players.map(seat=>seat.id);
    const game = createPoker(players,BASIC_POKER_SETTINGS,createDeck(),0);
    advancePoker(game,930);
    expect(actPoker(game,d!,{type:'bet',total:20},930)).toBe(true);
    expect(actPoker(game,a!,{type:'call'},930)).toBe(true);
    expect(actPoker(game,b!,{type:'bet',total:25},930)).toBe(true);
    expect(actPoker(game,c!,reopen?{type:'bet',total:30}:{type:'call'},930)).toBe(true);
    expect(game.actorId).toBe(d);
    expect(pokerActions(game,game.players[3]!)?.wager?.min ?? null).toBe(reopen?40:null);
  });

  it('contra a banca joga a partir do flop e devolve o call quando a banca não qualifica', () => {
    const [a] = entrants(100);
    const config = { ...BASIC_POKER_SETTINGS, mode: 'house' as const, handLimit: 1 };
    const cards: Card[] = deck('Kc','2c','Kd','3d','Jc','8h','9s','4h','8s','Jd','7c','10c','6d');
    // A mesa final 8, 9, 4, 7, 6 daria sequência à banca com 5. Este baralho deixa Dante com carta alta.
    const game = createPoker([a!], config, cards, 0);
    advancePoker(game, 930);
    expect(game.board).toHaveLength(3);
    expect(pokerActions(game, game.players[0]!)).toEqual({ check: false, call: 20, wager: null });
    expect(publicPoker(game, 930).dealer).toEqual([]);
    expect(actPoker(game, a!.id, { type: 'call' }, 930)).toBe(true);
    for (let i=0;i<3;i++) advancePoker(game,1800+i*850);
    expect(game.houseQualified).toBe(false);
    expect(game.players[0]?.stack).toBe(110);
    expect(game.endReason).toBe('limit');
  });

  it('pausa a mão e a espera, ajusta PO, libera a mão escolhida e inclui o convidado na próxima', () => {
    let now = 1000;
    const sessions = new MemorySessionStore();
    const service = new RoomService(new MemoryRoomRepository(), sessions, { now: () => now, codeGenerator: () => 'ABCDEFGH' });
    const host = sessions.connect(undefined, 'host').session;
    const guest = sessions.connect(undefined, 'guest').session;
    const send = (who: typeof host, input: RoomInput) => service.execute(who, who.socketId, { ...input, requestId: randomUUID() }).response;
    const room = () => service.snapshot('ABCDEFGH')!;
    const due = () => service.deadline(room().code);
    function tick() {
      const deadline = due()!;
      now = deadline.at;
      expect(service.expire(room().code, deadline.key)).toBe(true);
    }
    expect(send(host,{action:'create',nickname:'Dália',gameId:'poker'}).ok).toBe(true);
    expect(send(host,{action:'configure-poker',settings:{...BASIC_POKER_SETTINGS,mode:'house',handLimit:1},expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send(guest,{action:'join',nickname:'Lia',code:room().code}).ok).toBe(true);
    expect(send(host,{action:'decide',targetId:guest.id,approve:true}).ok).toBe(true);
    expect(send(host,{action:'start-round',playerIds:[host.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    tick();

    expect(send(guest,{action:'poker-seat-next',playerId:guest.id})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(send(host,{action:'poker-seat-next',playerId:guest.id}).ok).toBe(true);
    expect(room().pokerIncoming).toEqual([guest.id]);
    expect(room().poker?.players.map(seat=>seat.id)).toEqual([host.id]);

    const remaining = due()!.at - now;
    expect(send(guest,{action:'pause-table',paused:true})).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(send(host,{action:'pause-table',paused:true}).ok).toBe(true);
    expect(due()).toBeNull();
    const game=room().poker!;
    const fold = {action:'poker-action',handId:game.handId,expectedRevision:game.revision,playerId:host.id,move:{type:'fold'}} as const;
    expect(send(host,fold)).toMatchObject({ok:false,code:'TABLE_PAUSED'});
    expect(send(host,{action:'adjust-table-po',playerId:host.id,delta:40}).ok).toBe(true);
    expect(room().poker?.players[0]?.stack).toBe(190);
    expect(send(host,{action:'poker-adjust',playerId:host.id,delta:-5}).ok).toBe(true);
    expect(room().pokerAdjustments).toEqual({[host.id]:35});
    now += 12_000;
    expect(send(host,{action:'pause-table',paused:false}).ok).toBe(true);
    expect(due()!.at - now).toBe(remaining);
    expect(send(host,fold).ok).toBe(true);
    expect(room().poker?.phase).toBe('result');
    expect(room().poker?.players[0]).toMatchObject({stack:225,cards:[],hidden:2});
    expect(due()!.at - now).toBe(7000);

    now += 1800;
    expect(send(host,{action:'pause-table',paused:true}).ok).toBe(true);
    expect(due()).toBeNull();
    expect(send(guest,{action:'poker-show',handId:game.handId,playerId:host.id})).toMatchObject({ok:false,code:'NOT_A_PLAYER'});
    expect(send(host,{action:'poker-show',handId:game.handId,playerId:host.id}).ok).toBe(true);
    expect(room().poker?.players[0]?.cards).toHaveLength(2);
    now += 9500;
    expect(send(host,{action:'pause-table',paused:false}).ok).toBe(true);
    expect(due()!.at - now).toBe(5200);
    tick();
    expect(room().poker).toMatchObject({phase:'opening',number:1});
    expect(room().poker?.players.map(seat=>[seat.id,seat.stack])).toEqual([[host.id,215],[guest.id,190]]);
    expect(room().pokerQueue).toEqual([]);
    expect(service.gameView(guest)?.poker?.hands.map(hand=>hand.playerId)).toEqual([guest.id]);
  });

  it('reagenda o Poker quando a recarga cobre a próxima entrada',()=>{
    let now=1000;
    const sessions=new MemorySessionStore();
    const service=new RoomService(new MemoryRoomRepository(),sessions,{now:()=>now,codeGenerator:()=> 'ABCDEFGH'});
    const host=sessions.connect(undefined,'host').session;
    const send=(input:RoomInput)=>service.execute(host,host.socketId,{...input,requestId:randomUUID()}).response;
    const room=()=>service.snapshot('ABCDEFGH')!;
    function advance() {
      const deadline=service.deadline(room().code)!;
      now=deadline.at;
      expect(service.expire(room().code,deadline.key)).toBe(true);
    }
    expect(send({action:'create',nickname:'Dália',gameId:'poker'}).ok).toBe(true);
    expect(send({action:'configure-poker',settings:{...BASIC_POKER_SETTINGS,mode:'house'},expectedRoomRevision:room().revision}).ok).toBe(true);
    expect(send({action:'fund-table',playerId:host.id,amount:30}).ok).toBe(true);
    expect(send({action:'start-round',playerIds:[host.id],expectedRoomRevision:room().revision}).ok).toBe(true);
    advance();
    const hand=room().poker!;
    expect(send({action:'poker-action',handId:hand.handId,expectedRevision:hand.revision,playerId:host.id,move:{type:'fold'}}).ok).toBe(true);
    expect(room().flow).toMatchObject({waiting:true,nextAt:null});
    expect(room().poker?.players[0]?.stack).toBe(20);
    expect(send({action:'adjust-table-po',playerId:host.id,delta:10}).ok).toBe(true);
    expect(room().flow).toMatchObject({waiting:false,nextAt:now+7000});
    expect(room().po?.[host.id]).toBe(30);
    advance();
    expect(room().poker).toMatchObject({phase:'opening',number:2});
    expect(room().poker?.players[0]?.stack).toBe(20);
  });

  it('o serviço aceita o saldo padrão, rejeita saldo explícito sem fichas e protege cartas privadas', () => {
    let now = 1000;
    const sessions = new MemorySessionStore();
    const service = new RoomService(new MemoryRoomRepository(), sessions, { now: () => now, codeGenerator: () => 'ABCDEFGH' });
    const host = sessions.connect(undefined, 'host').session;
    const guest = sessions.connect(undefined, 'guest').session;
    const send = (who: typeof host, input: RoomInput) => service.execute(who, who.socketId, { ...input, requestId: randomUUID() }).response;
    const room = () => service.snapshot('ABCDEFGH')!;
    expect(send(host, { action:'create', nickname:'Dália', gameId:'poker' }).ok).toBe(true);
    expect(send(guest, { action:'join', nickname:'Lia', code:room().code }).ok).toBe(true);
    expect(send(host, { action:'decide', targetId:guest.id, approve:true }).ok).toBe(true);
    const start = () => send(host, { action:'start-round', playerIds:[host.id,guest.id], expectedRoomRevision:room().revision });
    expect(send(host, {action:'fund-poker',playerId:guest.id,amount:0}).ok).toBe(true);
    expect(start()).toMatchObject({ok:false,code:'POKER_FUNDS'});
    expect(send(guest, { action:'fund-poker',playerId:guest.id,amount:100 })).toMatchObject({ok:false,code:'FORBIDDEN'});
    expect(send(host,{action:'fund-poker',playerId:guest.id,amount:100}).ok).toBe(true);
    expect(start().ok).toBe(true);
    expect(room().poker?.players.map(seat=>seat.stack)).toEqual([195,90]);
    expect(room().poker?.players.every(seat=>seat.cards.length===0)).toBe(true);
    expect(service.gameView(guest)?.poker?.hands.map(hand=>hand.playerId)).toEqual([guest.id]);
    const clock = service.deadline(room().code)!;
    now = clock.at;
    expect(service.expire(room().code,clock.key)).toBe(true);
    const poker = room().poker!;
    expect(send(guest,{action:'poker-action',playerId:host.id, handId:poker.handId,expectedRevision:poker.revision,move:{type:'fold'}}))
      .toMatchObject({ok:false,code:'NOT_A_PLAYER'});
  });
});
