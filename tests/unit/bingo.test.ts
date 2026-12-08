import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BASIC_BINGO_SETTINGS, BINGO_CLAIM_MS, bingoLineTargets, bingoProgress, gameViewSchema, hasBingo, roomSchema } from '@confrade/shared';
import type { BingoCard, BingoPrize, BingoSettings, BingoTicket, RoomInput } from '@confrade/shared';
import { RoomService } from '../../apps/server/src/rooms/service.js';
import { MemoryRoomRepository } from '../../apps/server/src/rooms/repository.js';
import { MemorySessionStore } from '../../apps/server/src/sessions/store.js';
import type { Session } from '../../apps/server/src/sessions/store.js';

function harness() {
  let now = 1000;
  const sessions = new MemorySessionStore();
  const service = new RoomService(new MemoryRoomRepository(), sessions, { now: () => now, codeGenerator: () => 'ABCDEFGH' });
  const connect = (token?: string) => sessions.connect(token, randomUUID()).session;
  const host = connect();
  const send = (actor: Session, input: RoomInput) =>
    service.execute(actor, actor.socketId, { requestId: randomUUID(), ...input }).response;
  expect(send(host, { action: 'create', nickname: 'Mestre', gameId: 'bingo' }).ok).toBe(true);
  const room = () => service.snapshot('ABCDEFGH')!;
  const round = () => room().bingo!;
  const tickets = (session: Session) => service.gameView(session)?.bingo?.tickets;
  function join(nickname: string, approve = true) {
    const session = connect();
    expect(send(session, { action: 'join', nickname, code: room().code }).ok).toBe(true);
    if (approve) expect(send(host, { action: 'decide', targetId: session.id, approve }).ok).toBe(true);
    return session;
  }
  function configure(settings: Partial<BingoSettings>) {
    return send(host, { action: 'configure-bingo', settings: { ...BASIC_BINGO_SETTINGS, ...settings }, expectedRoomRevision: room().revision });
  }
  function start(players: Session[]) {
    return send(host, { action: 'start-round', playerIds: players.map(player => player.id), expectedRoomRevision: room().revision });
  }
  function claim(player: Session, prize: BingoPrize, ticket = tickets(player)?.[0]?.id ?? randomUUID()) {
    return send(player, { action: 'bingo-claim', prize, roundId: round().id, ticketId: ticket });
  }
  function mark(player: Session, ticket: BingoTicket, ball: number, marked = true) {
    return send(player, { action: 'bingo-mark', roundId: round().id, ticketId: ticket.id, playerId: ticket.playerId, ball, marked });
  }
  function tick() {
    const next = service.deadline(room().code)!;
    now = next.at;
    expect(service.expire(room().code, next.key)).toBe(true);
  }
  return { service, host, send, join, configure, start, claim, mark, tick, room, round, tickets, connect };
}

describe('Bingo da Confraria', () => {
  it('reconhece linhas, colunas, diagonais e o centro livre', () => {
    const card: BingoCard = Array.from({ length: 25 }, (_, index) => index === 12 ? null : index + 1);
    expect(hasBingo(card, new Set([1, 2, 3, 4, 5]), 'line')).toBe(true);
    expect(hasBingo(card, new Set([3, 8, 18, 23]), 'line')).toBe(true);
    expect(hasBingo(card, new Set([3, 8, 18, 23]), 'line', 'horizontal')).toBe(false);
    expect(hasBingo(card, new Set([1, 2, 3, 4, 5]), 'line', 'horizontal')).toBe(true);
    expect(hasBingo(card, new Set([1, 7, 19, 25]), 'line')).toBe(true);
    expect(hasBingo(card, new Set([5, 9, 17, 21]), 'line')).toBe(true);
    expect(bingoProgress(card, new Set([5, 9, 17]), 'line')).toBe(4);
    expect([...bingoLineTargets(card, new Set([5, 9, 17]))]).toEqual([21]);
    const fullCard = new Set(card.filter(ball => ball !== null));
    expect(hasBingo(card, fullCard, 'full')).toBe(true);
    fullCard.delete(1);
    expect(hasBingo(card, fullCard, 'full')).toBe(false);
  });

  it('valida as duas premiações com empate e exige marcação manual em cartelas privadas', () => {
    const h = harness();
    const guest = h.join('Barda');
    const spectator = h.join('Visitante', false);
    expect(h.start([h.host, spectator])).toMatchObject({ ok: false, code: 'INVALID_ROSTER' });
    expect(h.start([h.host, guest]).ok).toBe(true);
    const bingoId = h.round().id;
    const players = [h.host, guest];
    const tickets = players.map(player => h.tickets(player)![0]!);
    for (const { cells } of tickets) {
      expect(cells).toHaveLength(25);
      expect(cells[12]).toBeNull();
      expect(new Set(cells).size).toBe(25);
      cells.forEach((ball, index) => {
        if (ball !== null) expect(Math.floor((ball - 1) / 15)).toBe(index % 5);
      });
    }
    expect(roomSchema.safeParse(h.room()).success).toBe(true);
    expect(gameViewSchema.safeParse(h.service.gameView(guest)).success).toBe(true);
    expect(h.round().publicTickets).toBeNull();
    expect(h.round()).not.toHaveProperty('tickets');
    expect(h.round()).not.toHaveProperty('bag');
    expect(h.tickets(spectator)).toBeUndefined();
    expect(h.mark(h.host, tickets[0]!, tickets[0]!.cells[0]!)).toMatchObject({ ok: false, code: 'BINGO_NOT_DRAWN' });
    expect(h.claim(spectator, 'line', tickets[0]!.id)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });

    for (const prize of ['line', 'full'] as const) {
      for (let draw = 0; draw < 75 && tickets.some(ticket => !hasBingo(ticket.cells, new Set(h.round().drawn), prize)); draw++) h.tick();
      if (prize === 'line') expect(h.claim(h.host, prize)).toMatchObject({ ok: false, code: 'BINGO_INCOMPLETE' });
      for (const player of players) {
        const ticket = h.tickets(player)![0]!;
        for (const ball of ticket.cells) {
          if (ball !== null && h.round().drawn.includes(ball) && !ticket.marked.includes(ball)) {
            expect(h.mark(player, ticket, ball).ok).toBe(true);
          }
        }
      }
      expect(h.claim(h.host, prize).ok).toBe(true);
      const claimWindow = h.round();
      expect(claimWindow.deadline! - claimWindow.serverTime).toBe(BINGO_CLAIM_MS);
      expect(h.claim(h.host, prize).ok).toBe(true);
      expect(h.claim(guest, prize).ok).toBe(true);
      expect(h.round().claimants.map(claim => claim.ticketId)).toEqual(tickets.map(ticket => ticket.id));
      expect(h.round().deadline).toBe(claimWindow.deadline);
      h.tick();
      expect(h.round().drawn).toEqual(claimWindow.drawn);
      expect(h.round().winners[prize].map(claim => claim.playerId)).toEqual(players.map(player => player.id));
    }
    expect(h.round()).toMatchObject({ phase: 'finished', finish: 'won', deadline: null });
    expect(h.service.deadline(h.room().code)?.key).toMatch(/^next:/);
    expect(h.room().flow!.nextAt! - h.room().flow!.serverTime).toBe(7000);
    h.tick();
    expect(h.round()).toMatchObject({ number: 2, drawn: [], phase: 'drawing' });
    expect(h.round().id).not.toBe(bingoId);
  });

  it('publica cartelas e marcações quando autorizado e aceita duas cartelas da mesma pessoa', () => {
    const h = harness();
    const guest = h.join('Barda');
    const spectator = h.join('Torcida', false);
    expect(h.send(guest, { action: 'configure-bingo', settings: BASIC_BINGO_SETTINGS, expectedRoomRevision: h.room().revision }))
      .toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(h.configure({ cardsPerPlayer: 2, visibility: 'public' }).ok).toBe(true);
    expect(h.start([h.host, guest]).ok).toBe(true);
    expect(h.configure({ visibility: 'private' })).toMatchObject({ ok: false, code: 'MATCH_IN_PROGRESS' });
    const tickets = h.tickets(h.host)!;
    expect(tickets.map(ticket => ticket.number)).toEqual([1, 2]);
    expect(new Set(h.round().publicTickets?.map(ticket => ticket.id)).size).toBe(4);
    expect(h.tickets(spectator)).toBeUndefined();
    const first = tickets[0]!;
    const second = tickets[1]!;
    for (let count = 0; count < 75; count++) h.tick();
    const sample = first.cells[0]!;
    expect(h.mark(guest, first, sample)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(h.mark(spectator, first, sample)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(h.mark(h.host, first, sample).ok).toBe(true);
    expect(h.round().publicTickets?.find(ticket => ticket.id === first.id)?.marked).toEqual([sample]);
    expect(h.round().publicTickets?.find(ticket => ticket.id === second.id)?.marked).toEqual([]);
    expect(h.mark(h.host, first, sample, false).ok).toBe(true);
    expect(h.tickets(h.host)?.[0]?.marked).toEqual([]);
    for (const ticket of tickets) {
      for (const ball of ticket.cells.slice(0, 5)) expect(h.mark(h.host, ticket, ball!).ok).toBe(true);
      expect(h.claim(h.host, 'line', ticket.id).ok).toBe(true);
    }
    expect(h.mark(h.host, first, sample, false)).toMatchObject({ ok: false, code: 'BINGO_SUBMITTED' });
    h.tick();
    expect(h.round().winners.line).toEqual(tickets.map(ticket => ({ playerId: h.host.id, number: ticket.number, ticketId: ticket.id })));
  });

  it('distribui quantidades individuais e transfere somente as cartelas dos NPCs ao novo anfitrião', () => {
    const h = harness();
    const guest = h.join('Barda');
    expect(h.send(h.host, { action: 'add-npc', nickname: 'Monge' }).ok).toBe(true);
    const npc = h.room().npcs[0]!;
    const assign = (playerId: string, count: BingoSettings['cardsPerPlayer'] | null) => h.send(h.host, {
      action: 'configure-bingo-cards', playerId, count, expectedRoomRevision: h.room().revision,
    });
    expect(assign(h.host.id, 2).ok).toBe(true);
    expect(assign(guest.id, 4).ok).toBe(true);
    expect(assign(guest.id, null).ok).toBe(true);
    expect(assign(npc.id, 1).ok).toBe(true);
    expect(h.configure({ cardsPerPlayer: 3 }).ok).toBe(true);
    expect(h.send(h.host, { action: 'start-round', playerIds: [h.host.id, guest.id, npc.id], expectedRoomRevision: h.room().revision }).ok).toBe(true);
    expect(h.round().players.map(({ kind, cardCount }) => ({ kind, cardCount }))).toEqual([
      { kind: 'human', cardCount: 2 }, { kind: 'human', cardCount: 3 }, { kind: 'npc', cardCount: 1 },
    ]);
    expect(h.round().publicTickets).toBeNull();
    expect(h.tickets(h.host)?.map(ticket => ticket.playerId)).toEqual([h.host.id, h.host.id, npc.id]);
    expect(h.tickets(guest)?.map(ticket => ticket.playerId)).toEqual([guest.id, guest.id, guest.id]);
    expect(assign(npc.id, 2)).toMatchObject({ ok: false, code: 'MATCH_IN_PROGRESS' });

    const npcTicket = h.tickets(h.host)!.find(ticket => ticket.playerId === npc.id)!;
    const oldHostTicket = h.tickets(h.host)![0]!;
    for (let count = 0; count < 75; count++) h.tick();
    expect(h.mark(guest, npcTicket, npcTicket.cells[0]!)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(h.mark(h.host, npcTicket, npcTicket.cells[0]!).ok).toBe(true);
    expect(h.send(h.host, { action: 'transfer-host', targetId: guest.id, expectedRoomRevision: h.room().revision }).ok).toBe(true);
    expect(h.tickets(h.host)?.map(ticket => ticket.playerId)).toEqual([h.host.id, h.host.id]);
    expect(h.tickets(guest)?.find(ticket => ticket.playerId === npc.id)?.marked).toEqual([npcTicket.cells[0]]);
    expect(h.mark(h.host, npcTicket, npcTicket.cells[1]!)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(h.mark(guest, oldHostTicket, oldHostTicket.cells[0]!)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    for (const ball of npcTicket.cells.slice(1, 5)) expect(h.mark(guest, npcTicket, ball!).ok).toBe(true);
    expect(h.send(guest, { action: 'bingo-claim', roundId: h.round().id, prize: 'line', ticketId: npcTicket.id, playerId: npc.id }).ok).toBe(true);
    h.tick();
    expect(h.round().winners.line).toEqual([{ playerId: npc.id, ticketId: npcTicket.id, number: 1 }]);
  });

  it('permite iniciar a rodada só com NPCs e limpa a configuração de um NPC removido', () => {
    const h = harness();
    expect(h.send(h.host, { action: 'add-npc', nickname: 'Monge' }).ok).toBe(true);
    const npc = h.room().npcs[0]!;
    expect(h.send(h.host, { action: 'configure-bingo-cards', playerId: npc.id, count: 4, expectedRoomRevision: h.room().revision }).ok).toBe(true);
    expect(h.send(h.host, { action: 'start-round', playerIds: [npc.id], expectedRoomRevision: h.room().revision }).ok).toBe(true);
    expect(h.tickets(h.host)?.map(ticket => ticket.playerId)).toEqual(Array.from({ length: 4 }, () => npc.id));
    expect(h.send(h.host, { action: 'end-match' }).ok).toBe(true);
    expect(h.send(h.host, { action: 'remove-npc', targetId: npc.id }).ok).toBe(true);
    expect(h.room().bingoCardCounts?.[npc.id]).toBeUndefined();
  });

  it.each(['line', 'full'] as const)('encerra a rodada de prêmio único %s após a conferência', prize => {
    const h = harness();
    expect(h.configure({ mode: prize, linePattern: 'horizontal' }).ok).toBe(true);
    expect(h.start([h.host]).ok).toBe(true);
    expect(h.round().prize).toBe(prize);
    const ticket = h.tickets(h.host)![0]!;
    for (let count = 0; count < 75; count++) h.tick();
    if (prize === 'line') {
      for (const index of [0, 6, 18, 24]) expect(h.mark(h.host, ticket, ticket.cells[index]!).ok).toBe(true);
      expect(h.claim(h.host, 'line')).toMatchObject({ ok: false, code: 'BINGO_INCOMPLETE' });
    }
    const targets = prize === 'line' ? ticket.cells.slice(0, 5) : ticket.cells;
    for (const ball of targets) if (ball !== null) expect(h.mark(h.host, ticket, ball).ok).toBe(true);
    expect(h.claim(h.host, prize).ok).toBe(true);
    h.tick();
    expect(h.round()).toMatchObject({ phase: 'finished', prize, finish: 'won', deadline: null });
    expect(h.round().winners[prize]).toHaveLength(1);
    expect(h.round().winners[prize === 'line' ? 'full' : 'line']).toEqual([]);
  });

  it('acelera o sorteio e marca somente as cartelas dos NPCs habilitados, sem pedir Bingo', () => {
    const h = harness();
    for (const nickname of ['Monge', 'Barda']) expect(h.send(h.host, { action: 'add-npc', nickname }).ok).toBe(true);
    const [automatic, manual] = h.room().npcs;
    const auto = (npcId: string, autoMark: boolean) => h.send(h.host, {
      action: 'configure-bingo-npc', npcId, autoMark, expectedRoomRevision: h.room().revision,
    });
    expect(auto(h.host.id, true)).toMatchObject({ ok: false, code: 'MEMBER_NOT_FOUND' });
    expect(auto(automatic!.id, true).ok).toBe(true);
    expect(h.configure({ mode: 'full', accelerate: true, hintCurrent: false, hintMissed: false }).ok).toBe(true);
    expect(h.send(h.host, {
      action: 'start-round', playerIds: [h.host.id, automatic!.id, manual!.id], expectedRoomRevision: h.room().revision,
    }).ok).toBe(true);

    for (let draw = 1; draw <= 75; draw++) {
      h.tick();
      const state = h.round();
      const interval = state.deadline! - state.serverTime;
      expect(interval).toBe(draw === 75 ? 20_000 : draw >= 30 ? 3000 : draw >= 15 ? 5000 : 7000);
    }
    const tickets = h.tickets(h.host)!;
    const automaticTicket = tickets.find(ticket => ticket.playerId === automatic!.id)!;
    expect(automaticTicket.marked).toHaveLength(24);
    expect(tickets.filter(ticket => ticket.playerId !== automatic!.id).every(ticket => ticket.marked.length === 0)).toBe(true);
    expect(h.round()).toMatchObject({ phase: 'drawing', claimants: [] });
    expect(h.mark(h.host, automaticTicket, automaticTicket.marked[0]!, false)).toMatchObject({ ok: false, code: 'BINGO_NPC_AUTOMATIC' });
    const human = tickets.find(ticket => ticket.playerId === h.host.id)!;
    expect(h.mark(h.host, human, human.cells[0]!).ok).toBe(true);
    expect(h.send(h.host, {
      action: 'bingo-claim', prize: 'full', roundId: h.round().id, playerId: automatic!.id, ticketId: automaticTicket.id,
    }).ok).toBe(true);
    h.tick();
    expect(h.round().winners.full[0]?.playerId).toBe(automatic!.id);
  });

  it('encerra após a última bola e libera a troca de jogo sem prazos antigos', () => {
    const h = harness();
    expect(h.start([h.host]).ok).toBe(true);
    for (let count = 0; count < 75; count++) h.tick();
    const last = h.round();
    expect(new Set(last.drawn).size).toBe(75);
    expect(last.phase).toBe('drawing');
    expect(last.deadline! - last.serverTime).toBe(20_000);
    h.tick();
    expect(h.round()).toMatchObject({ phase: 'finished', finish: 'exhausted', deadline: null });
    expect(h.send(h.host, {
      action: 'switch-game', gameId: 'discard', confirmEnd: true, expectedRoomRevision: h.room().revision,
    })).toMatchObject({ ok: true, room: { selectedGameId: 'discard', discard: null } });
    expect(h.service.deadline(h.room().code)).toBeNull();
  });

  it('pausa, preserva as marcações após reconexão e volta ao lobby', () => {
    const h = harness();
    const guest = h.join('Barda');
    expect(h.configure({ seconds: 4, cardsPerPlayer: 3 }).ok).toBe(true);
    expect(h.start([h.host, guest]).ok).toBe(true);
    const id = h.round().id;
    const original = h.tickets(guest)![0]!;
    while (!h.round().drawn.some(ball => original.cells.includes(ball))) h.tick();
    const ball = h.round().drawn.find(value => original.cells.includes(value))!;
    expect(h.mark(guest, original, ball).ok).toBe(true);
    const guestTickets = h.tickets(guest);
    expect(guestTickets?.[0]?.marked).toEqual([ball]);
    expect(h.send(guest, { action: 'bingo-control', move: 'pause', roundId: id })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(h.send(h.host, { action: 'bingo-control', move: 'pause', roundId: id }).ok).toBe(true);
    expect(h.round().deadline).toBeNull();
    expect(h.claim(guest, 'line')).toMatchObject({ ok: false, code: 'BINGO_PAUSED' });
    h.service.disconnect(guest, guest.socketId);
    expect(h.tickets(guest)).toBeUndefined();
    const restored = h.connect(guest.token);
    h.service.restore(restored);
    expect(h.tickets(restored)).toEqual(guestTickets);
    expect(h.round().players.find(player => player.id === restored.id)?.withdrawn).toBe(false);
    expect(h.send(h.host, { action: 'bingo-control', move: 'resume', roundId: id }).ok).toBe(true);
    expect(h.round().deadline! - h.round().serverTime).toBe(4000);
    expect(h.send(h.host, { action: 'end-match' }).ok).toBe(true);
    expect(h.send(h.host, { action: 'return-lobby' })).toMatchObject({ ok: true, room: { selectedGameId: 'bingo', bingo: null } });
    expect(h.service.deadline(h.room().code)).toBeNull();
  });
});
