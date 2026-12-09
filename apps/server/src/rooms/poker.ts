import { randomUUID } from 'node:crypto';
import { minimumPokerStack } from '@confrade/shared';
import type { Card, PokerActions, PokerMove, PokerSeat, PokerSettings, PublicPoker } from '@confrade/shared';
import { anteMultiplier, comparePoker, rankPoker } from './poker-ranking.ts';

type Seat = Omit<PokerSeat, 'hidden'> & { actedAt: number | null; shown: boolean };
export type PokerEntrant = Pick<Seat, 'id' | 'nickname' | 'kind' | 'stack'>;
export interface PokerState extends Omit<PublicPoker, 'players' | 'serverTime' | 'pot'> {
  players: Seat[];
  deck: Card[];
  currentBet: number;
  minRaise: number;
  showdown: boolean;
}

const openingMs = 930;
const streetMs = 820;
const streets = ['preflop', 'flop', 'turn', 'river'] as const;

function orderedFrom(state: PokerState, after: string) {
  const index = state.players.findIndex(seat => seat.id === after);
  return [...state.players.slice(index + 1), ...state.players.slice(0, index + 1)];
}

function living(state: PokerState) {
  return state.players.filter(seat => seat.cards.length && !seat.folded);
}

function funded(state: PokerState) {
  return state.players.filter(seat => !seat.withdrawn && seat.stack >= minimumPokerStack(state.settings));
}

function risk(seat: Seat, amount: number) {
  const chips = Math.min(amount, seat.stack);
  seat.stack -= chips;
  seat.wager += chips;
  seat.invested += chips;
  return chips;
}

function event(state: PokerState, type: PublicPoker['event']['type'], playerId: string | null = null, amount = 0) {
  state.event = { type, playerId, amount };
}

function give(seat: Seat, amount: number) {
  seat.stack += amount;
  seat.payout += amount;
}

function complete(state: PokerState, showdown: boolean) {
  state.showdown = showdown;
  state.phase = 'result';
  state.actorId = null;
  state.deadline = null;
  state.endReason = state.settings.handLimit && state.number >= state.settings.handLimit
    ? 'limit' : funded(state).length < (state.settings.mode === 'table' ? 2 : 1) ? 'players' : null;
}

function settleTable(state: PokerState) {
  const live = living(state);
  const showdown = live.length > 1;
  const ranks = new Map(live.filter(() => showdown).map(seat => {
    const rank = rankPoker([...state.board, ...seat.cards]);
    seat.handName = rank.name;
    return [seat.id, rank] as const;
  }));
  const levels = [...new Set(state.players.map(seat => seat.invested).filter(Boolean))].sort((a, b) => a - b);
  let previous = 0;
  const winners = new Set<string>();
  for (const level of levels) {
    const contributors = state.players.filter(seat => seat.invested >= level);
    const amount = (level - previous) * contributors.length;
    previous = level;
    if (contributors.length === 1) {
      give(contributors[0]!, amount);
      continue;
    }
    const contenders = live.filter(seat => seat.invested >= level);
    const eligible = contenders.length ? contenders : live;
    if (!eligible.length) {
      for (const seat of contributors) give(seat, amount / contributors.length);
      continue;
    }
    const best = showdown ? eligible.map(seat => ranks.get(seat.id)!).sort((a, b) => comparePoker(b, a))[0]! : undefined;
    const tied = orderedFrom(state, state.buttonId).filter(seat => eligible.includes(seat)
      && (!best || comparePoker(ranks.get(seat.id)!, best) === 0));
    tied.forEach((seat, index) => {
      give(seat, Math.floor(amount / tied.length) + Number(index < amount % tied.length));
      winners.add(seat.id);
      if (tied.length === 1 || seat.outcome !== 'win') seat.outcome = tied.length > 1 ? 'tie' : 'win';
    });
  }
  for (const seat of state.players) {
    if (!seat.cards.length || seat.outcome) continue;
    seat.outcome = seat.folded ? 'fold' : 'loss';
  }
  state.winnerIds = [...winners];
  complete(state, showdown);
}

function settleHouse(state: PokerState) {
  const dealer = rankPoker([...state.board, ...state.dealer]);
  const qualified = dealer.category >= 2 || dealer.category === 1 && dealer.tiebreak[0]! >= 4;
  state.houseQualified = qualified;
  for (const seat of state.players) {
    if (!seat.cards.length) continue;
    if (seat.folded) {
      seat.outcome = 'fold';
      continue;
    }
    const rank = rankPoker([...state.board, ...seat.cards]);
    seat.handName = rank.name;
    const comparison = comparePoker(rank, dealer);
    const prize = state.settings.ante * (state.settings.payout === 'standard' ? anteMultiplier(rank) : 1);
    if (!qualified || comparison > 0) {
      give(seat, seat.invested + prize + (qualified ? 2 * state.settings.ante : 0));
      seat.outcome = 'win';
      state.winnerIds.push(seat.id);
    } else if (comparison === 0) {
      give(seat, seat.invested);
      seat.outcome = 'tie';
    } else seat.outcome = 'loss';
  }
  complete(state, true);
}

function stageDeal(state: PokerState, now: number) {
  state.phase = 'dealing';
  state.actorId = null;
  state.deadline = now + streetMs;
}

function actingSeats(state: PokerState) {
  return living(state).filter(seat => seat.stack > 0);
}

function matchAmount(state: PokerState, seat: Seat, canBetAgainstOthers: boolean) {
  return canBetAgainstOthers ? state.currentBet : Math.max(0, ...living(state).filter(other => other !== seat).map(other => other.wager));
}

function advanceActor(state: PokerState, after: string, now: number) {
  const live = living(state);
  if (state.settings.mode === 'table' && live.length < 2) {
    settleTable(state);
    return;
  }
  const able = actingSeats(state);
  const actor = orderedFrom(state, after).find(seat => able.includes(seat) && (
    state.settings.mode === 'house' ? seat.actedAt === null
      : able.length > 1 ? seat.actedAt === null || seat.wager < state.currentBet
        : seat.wager < matchAmount(state, seat, false)
  ));
  if (actor) {
    state.actorId = actor.id;
    state.phase = 'acting';
    state.deadline = state.settings.turnSeconds ? now + state.settings.turnSeconds * 1000 : null;
    return;
  }
  if (state.settings.mode === 'house' && !live.length) settleHouse(state);
  else stageDeal(state, now);
}

export function pokerActions(state: PokerState, seat: Seat): PokerActions | null {
  if (state.phase !== 'acting' || state.actorId !== seat.id) return null;
  if (state.settings.mode === 'house') return { check: false, call: 2 * state.settings.ante, wager: null };
  const othersCanAct = actingSeats(state).length > 1;
  const call = Math.min(seat.stack, Math.max(0, matchAmount(state, seat, othersCanAct) - seat.wager));
  const max = seat.stack + seat.wager;
  const mayRaise = seat.actedAt === null || state.currentBet - seat.actedAt >= state.minRaise;
  return {
    check: call === 0,
    call,
    wager: othersCanAct && mayRaise && max > state.currentBet
      ? { min: Math.min(max, state.currentBet + state.minRaise), max, raise: state.currentBet > 0 } : null,
  };
}

export function actPoker(state: PokerState, id: string, move: PokerMove, now: number, collectMs = 0) {
  const seat = state.players.find(p => p.id === id);
  const actions = seat && pokerActions(state, seat);
  if (!seat || !actions) return false;
  if (move.type === 'fold') {
    seat.folded = true;
    event(state, 'fold', id);
  } else if (move.type === 'check' && actions.check) {
    event(state, 'check', id);
  } else if (move.type === 'call' && actions.call > 0) {
    event(state, 'call', id, risk(seat, actions.call));
  } else if (move.type === 'bet' && actions.wager && move.total >= actions.wager.min && move.total <= actions.wager.max) {
    const increase = move.total - state.currentBet;
    if (increase >= state.minRaise) state.minRaise = increase;
    event(state, actions.wager.raise ? 'raise' : 'bet', id, risk(seat, move.total - seat.wager));
    state.currentBet = move.total;
  } else return false;
  const {type,amount}=state.event;
  if(type!=='deal'&&type!=='result')state.lastAction={id:state.revision+1,playerId:id,type,amount,total:state.currentBet};
  seat.actedAt = state.currentBet;
  state.revision++;
  if (state.event.amount && collectMs) {
    state.phase = 'collecting';
    state.actorId = null;
    state.deadline = now + collectMs;
  } else advanceActor(state, id, now);
  return true;
}

function drawBoard(state: PokerState, count: number) {
  state.deck.shift();
  state.board.push(...state.deck.splice(0, count));
}

export function nextPokerHand(state: PokerState, deck: Card[], now: number, slower = false) {
  delete state.lastAction;
  const players = funded(state);
  const button = orderedFrom(state, state.buttonId).find(seat => players.includes(seat))!;
  const order = orderedFrom(state, button.id).filter(seat => players.includes(seat));
  const house = state.settings.mode === 'house';
  const small = house ? undefined : players.length === 2 ? button : order[0]!;
  const big = house ? undefined : order[players.length === 2 ? 0 : 1]!;
  for (const seat of state.players) {
    Object.assign(seat, { cards: [], invested: 0, wager: 0, payout: 0, folded: false, handName: null, outcome: null, actedAt: null, shown: false });
  }
  state.handId = randomUUID();
  state.number++;
  state.revision++;
  state.buttonId = button.id;
  state.smallId = small?.id ?? null;
  state.bigId = big?.id ?? null;
  state.actorId = null;
  state.phase = 'opening';
  state.street = 'preflop';
  state.deadline = now + (slower ? 1530 : openingMs);
  state.board = [];
  state.deck = [...deck];
  state.dealer = [];
  state.winnerIds = [];
  state.endReason = null;
  state.showdown = false;
  state.houseQualified = null;
  state.currentBet = house ? 0 : state.settings.bigBlind;
  state.minRaise = state.settings.bigBlind;
  for (let card = 0; card < 2; card++) {
    for (const seat of order) seat.cards.push(state.deck.shift()!);
    if (house) state.dealer.push(state.deck.shift()!);
  }
  if (house) for (const seat of players) risk(seat, state.settings.ante);
  if (small) risk(small, state.settings.smallBlind);
  if (big) risk(big, state.settings.bigBlind);
  event(state, 'deal');
}

function makeSeat(entrant: PokerEntrant): Seat {
  return {
    ...entrant, shown: false, actedAt: null, cards: [], invested: 0, wager: 0,
    payout: 0, folded: false, withdrawn: false, handName: null, outcome: null,
  };
}

export function seatPokerPlayers(state: PokerState, entrants: PokerEntrant[]) {
  const ids = new Set(entrants.map(entrant => entrant.id));
  if (!ids.has(state.buttonId)) {
    state.buttonId = orderedFrom(state, state.buttonId).reverse().find(seat => ids.has(seat.id))?.id ?? entrants.at(-1)!.id;
  }
  state.players = entrants.map(makeSeat);
}

export function createPoker(entrants: PokerEntrant[], settings: PokerSettings, deck: Card[], now: number, slower = false) {
  const state: PokerState = {
    id: randomUUID(), handId: '', revision: 0, number: 0, settings: { ...settings },
    buttonId: entrants.at(-1)!.id, smallId: null, bigId: null, actorId: null, phase: 'opening', street: 'preflop',
    players: entrants.map(makeSeat),
    board: [], dealer: [], deck: [], currentBet: 0, minRaise: 0, showdown: false, houseQualified: null,
    winnerIds: [], endReason: null, deadline: null, event: { type: 'deal', playerId: null, amount: 0 },
  };
  nextPokerHand(state, deck, now, slower);
  return state;
}

export function skipPokerTurn(state: PokerState, now: number) {
  const seat = state.players.find(player => player.id === state.actorId);
  if (!seat) return false;
  return actPoker(state, seat.id, { type: pokerActions(state, seat)?.check ? 'check' : 'fold' }, now);
}

export function advancePoker(state: PokerState, now: number) {
  if (state.phase === 'acting') return skipPokerTurn(state, now);
  if (state.phase === 'result') return false;
  state.revision++;
  if (state.phase === 'collecting') {
    advanceActor(state, state.event.playerId ?? state.buttonId, now);
    return true;
  }
  if (state.phase === 'opening') {
    if (state.settings.mode === 'house') {
      drawBoard(state, 3);
      state.street = 'flop';
    }
    advanceActor(state, state.bigId ?? state.buttonId, now);
    return true;
  }
  if (state.street === 'river') {
    if (state.settings.mode === 'house') settleHouse(state);
    else settleTable(state);
    event(state, 'result');
    return true;
  }
  const street = streets[streets.indexOf(state.street) + 1]!;
  state.street = street;
  drawBoard(state, street === 'flop' ? 3 : 1);
  event(state, 'deal');
  if (state.settings.mode === 'house') stageDeal(state, now);
  else {
    for (const seat of state.players) { seat.wager = 0; seat.actedAt = null; }
    state.currentBet = 0;
    state.minRaise = state.settings.bigBlind;
    advanceActor(state, state.buttonId, now);
  }
  return true;
}

export function withdrawPoker(state: PokerState, id: string, now: number) {
  const seat = state.players.find(player => player.id === id && !player.withdrawn);
  if (!seat) return;
  seat.withdrawn = true;
  if (state.phase === 'result') {
    if (funded(state).length < (state.settings.mode === 'table' ? 2 : 1)) state.endReason ??= 'players';
    return;
  }
  if (!seat.cards.length || seat.folded || seat.stack === 0 && state.settings.mode === 'table') return;
  seat.folded = true;
  state.revision++;
  if (state.phase !== 'collecting') event(state, 'fold', id);
  if (state.settings.mode === 'table' && living(state).length < 2) settleTable(state);
  else if (state.phase === 'acting' && state.actorId === id) advanceActor(state, id, now);
}

export function endPoker(state: PokerState) {
  if (state.phase !== 'result') {
    for (const seat of state.players) {
      give(seat, seat.invested);
      if (seat.cards.length) seat.outcome = 'refund';
    }
    complete(state, false);
    event(state, 'result');
  }
  state.endReason = 'manual';
  state.revision++;
}

export function publicPoker(state: PokerState, serverTime: number): PublicPoker {
  const {
    id, handId, revision, number, settings, buttonId, smallId, bigId, actorId, phase, street,
    board, showdown, players, dealer, houseQualified, winnerIds, endReason, deadline, event,
  } = state;
  return {
    id, handId, revision, number, settings, buttonId, smallId, bigId, actorId, phase, street,
    board, houseQualified, winnerIds, endReason, deadline, event, serverTime,
    pot: players.reduce((sum, seat) => sum + seat.invested, 0),
    ...(state.lastAction?{lastAction:state.lastAction}:{}),
    dealer: showdown ? dealer : [],
    players: players.map(seat => {
      const { id, nickname, kind, stack, invested, wager, payout, folded, withdrawn, cards, handName, outcome } = seat;
      const reveal = seat.shown;
      return {
        id, nickname, kind, stack, invested, wager, payout, folded, withdrawn, handName: reveal ? handName : null, outcome,
        cards: reveal ? cards : [], hidden: reveal ? 0 : cards.length,
      };
    }),
  };
}
