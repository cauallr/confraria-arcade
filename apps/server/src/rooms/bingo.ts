import { randomInt, randomUUID } from 'node:crypto';
import { shuffle } from '@confrade/game-core';
import { BINGO_BALL_COUNT, BINGO_CARD_COUNTS, BINGO_CLAIM_MS, BINGO_PRIZES_BY_MODE, bingoDrawSeconds, hasBingo } from '@confrade/shared';
import type { BingoCard, BingoPlayer, BingoSettings, BingoTicket, PublicBingo } from '@confrade/shared';

export interface BingoRound extends Omit<PublicBingo, 'serverTime' | 'publicTickets'> {
  tickets: Map<string, BingoTicket[]>;
  bag: number[];
}

const balls = Array.from({ length: BINGO_BALL_COUNT }, (_, index) => index + 1);
const lastBallMs = 20_000;

function createCard(): BingoCard {
  const columns = Array.from({ length: 5 }, (_, column) =>
    shuffle(balls.slice(column * 15, column * 15 + 15), randomInt).slice(0, 5));
  return Array.from({ length: 25 }, (_, index) =>
    index === 12 ? null : columns[index % 5]![Math.floor(index / 5)]!);
}

export function createBingo(players: Omit<BingoPlayer, 'withdrawn'>[], number: number, settings: BingoSettings, now: number): BingoRound {
  const tickets = new Map<string, BingoTicket[]>();
  for (const player of players) {
    tickets.set(player.id, BINGO_CARD_COUNTS.slice(0, player.cardCount).map(cardNumber => ({
      id: randomUUID(), playerId: player.id, number: cardNumber, cells: createCard(), marked: [],
    })));
  }
  return {
    id: randomUUID(), number, settings: { ...settings }, phase: 'drawing', prize: BINGO_PRIZES_BY_MODE[settings.mode][0], deadline: now + 3000,
    players: players.map(player => ({ ...player, withdrawn: false })),
    tickets, bag: shuffle(balls, randomInt), drawn: [], claimants: [], winners: { line: [], full: [] }, finish: null,
  };
}

export function copyBingoTicket(ticket: BingoTicket): BingoTicket {
  return { ...ticket, cells: [...ticket.cells], marked: [...ticket.marked] };
}

export function publicBingo(round: BingoRound, serverTime: number): PublicBingo {
  const { id, number, settings, players, drawn, phase, prize, deadline, claimants, winners, finish } = round;
  return {
    id, number, phase, prize, deadline, finish, serverTime, settings: { ...settings },
    players: players.map(player => ({ ...player })),
    publicTickets: settings.visibility === 'public' ? [...round.tickets.values()].flat().map(copyBingoTicket) : null,
    drawn: [...drawn], claimants: claimants.map(claim => ({ ...claim })),
    winners: { line: winners.line.map(claim => ({ ...claim })), full: winners.full.map(claim => ({ ...claim })) },
  };
}

function nextDraw(round: BingoRound, now: number) {
  round.phase = 'drawing';
  round.deadline = now + (round.bag.length ? bingoDrawSeconds(round.settings, round.drawn.length) * 1000 : lastBallMs);
}

export function finishBingo(round: BingoRound, result: NonNullable<PublicBingo['finish']>) {
  round.phase = 'finished';
  round.deadline = null;
  round.claimants = [];
  round.finish = result;
}

export function advanceBingo(round: BingoRound, now: number) {
  if (round.phase === 'claiming') {
    round.winners[round.prize] = round.claimants;
    round.claimants = [];
    if (round.prize === 'full' || round.settings.mode === 'line') {
      finishBingo(round, 'won');
      return;
    }
    round.prize = 'full';
    if (round.players.every(player => player.withdrawn)) finishBingo(round, 'ended');
    else nextDraw(round, now);
    return;
  }
  const ball = round.bag.pop();
  if (ball === undefined) {
    finishBingo(round, 'exhausted');
    return;
  }
  round.drawn.push(ball);
  for (const player of round.players) {
    if (player.kind !== 'npc' || !player.autoMark || player.withdrawn) continue;
    for (const ticket of round.tickets.get(player.id) ?? []) {
      if (ticket.cells.includes(ball)) ticket.marked.push(ball);
    }
  }
  nextDraw(round, now);
}

export function setBingoPaused(round: BingoRound, paused: boolean, now: number) {
  if (paused) {
    round.phase = 'paused';
    round.deadline = null;
  } else {
    nextDraw(round, now);
  }
}

export function markBingo(round: BingoRound, ticket: BingoTicket, ball: number, marked: boolean) {
  if (!ticket.cells.includes(ball) || !round.drawn.includes(ball)) return false;
  if (marked && !ticket.marked.includes(ball)) ticket.marked.push(ball);
  if (!marked) ticket.marked = ticket.marked.filter(value => value !== ball);
  return true;
}

export function claimBingo(round: BingoRound, ticket: BingoTicket, now: number) {
  if (round.claimants.some(claim => claim.ticketId === ticket.id)) return true;
  if (!hasBingo(ticket.cells, new Set(ticket.marked), round.prize, round.settings.linePattern)) return false;
  if (round.phase !== 'claiming') {
    round.phase = 'claiming';
    round.deadline = now + BINGO_CLAIM_MS;
  }
  round.claimants.push({ playerId: ticket.playerId, ticketId: ticket.id, number: ticket.number });
  return true;
}

export function withdrawBingo(round: BingoRound, id: string) {
  const player = round.players.find(candidate => candidate.id === id);
  if (!player) return;
  player.withdrawn = true;
  if (round.phase !== 'finished' && round.phase !== 'claiming' && round.players.every(candidate => candidate.withdrawn)) {
    finishBingo(round, 'ended');
  }
}
