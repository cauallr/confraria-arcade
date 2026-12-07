import type { Card } from '@confrade/shared';
import type { GamePlayer } from '@confrade/game-core';
import { score } from './cards.js';
import { BlackjackError } from './types.js';
import type { BlackjackAction, BlackjackState, RoundConfig } from './types.js';

function draw(state: BlackjackState): Card {
  const card = state.deck.shift();
  if (!card) throw new BlackjackError('DECK_EXHAUSTED');
  return card;
}
function finish(state: BlackjackState) {
  const anyContender = state.players.some((player) => !['bust', 'withdrawn'].includes(player.status));
  if (anyContender) while (score(state.dealer).total < 17) state.dealer.push(draw(state));
  const dealer = score(state.dealer);
  state.phase = 'finished'; state.currentPlayerId = null;state.dealerRevealed=true;
  for (const player of state.players) {
    const hand = score(player.cards);
    player.result = player.status === 'withdrawn' || hand.total > 21 ? 'loss'
      : dealer.blackjack ? hand.blackjack ? 'push' : 'loss'
        : hand.blackjack || dealer.total > 21 || hand.total > dealer.total ? 'win'
          : hand.total === dealer.total ? 'push' : 'loss';
  }
}
function advance(state: BlackjackState,afterPlayerId?:string) {
  const after=afterPlayerId?state.players.findIndex(p=>p.id===afterPlayerId):-1;
  const first=state.players.find(p=>p.status==='playing');let next=state.players.slice(after+1).find(p=>p.status==='playing');
  if(!next&&first){
    if(!state.dealerRevealed||score(state.dealer).total<17){state.dealerRevealed=true;if(score(state.dealer).total<17)state.dealer.push(draw(state));state.turn+=1;}
    next=first;
  }
  state.currentPlayerId = next?.id ?? null;
  if (!state.currentPlayerId) finish(state);
}
export function createRound(config: RoundConfig, players: readonly GamePlayer[]): BlackjackState {
  if (players.length < 1 || players.length > 10 || new Set(players.map((player) => player.id)).size !== players.length) throw new Error('Invalid roster');
  const state: BlackjackState = { id: config.id, number: config.number, revision: 1, turn:1, phase: 'playing', currentPlayerId: null, deck: config.deck.map((card) => ({ ...card })), dealer: [], dealerRevealed:false, players: players.map((player) => ({ ...player, cards: [], status: 'playing', result: null })) };
  for (let deal = 0; deal < 2; deal += 1) {
    for (const player of state.players) player.cards.push(draw(state));
    state.dealer.push(draw(state));
  }
  for (const player of state.players) if (score(player.cards).blackjack) player.status = 'blackjack';
  if (score(state.dealer).blackjack) finish(state); else advance(state);
  return state;
}
export function act(state: BlackjackState, actorId: string, action: BlackjackAction): BlackjackState {
  if (state.phase !== 'playing') throw new BlackjackError('ROUND_NOT_PLAYING');
  const index = state.players.findIndex((player) => player.id === actorId);
  if (index < 0) throw new BlackjackError('NOT_A_PLAYER');
  if (action !== 'withdraw' && state.currentPlayerId !== actorId) throw new BlackjackError('NOT_YOUR_TURN');
  const next: BlackjackState = { ...state, revision: state.revision + 1, deck: [...state.deck], dealer: [...state.dealer], players: state.players.map((player) => ({ ...player, cards: [...player.cards] })) };
  const player = next.players[index]!;
  if (action === 'withdraw') player.status = 'withdrawn';
  else if (action === 'stand') player.status = 'stood';
  else {
    player.cards.push(draw(next));
    const value = score(player.cards).total;
    if (value > 21) player.status = 'bust'; else if (value === 21) player.status = 'stood';
  }
  if(action!=='withdraw'||state.currentPlayerId===actorId){next.turn+=1;advance(next,actorId);}
  return next;
}

