import type { PrivateHand, PublicRound } from '@confrade/shared';
import { score } from './cards.js';
import type { BlackjackState } from './types.js';

export function getPublicState(state: BlackjackState): PublicRound {
  const finished = state.phase === 'finished'||state.dealerRevealed;
  return { id: state.id, number: state.number, revision: state.revision, turn:state.turn,phase: state.phase, currentPlayerId: state.currentPlayerId,
    players: state.players.map(({ id, nickname, cards, status, result }) => ({ id, nickname, cardCount: cards.length, status, result })),
    dealer: { cards: (finished ? state.dealer : state.dealer.slice(0, 1)).map((card) => ({ ...card })), hiddenCount: finished ? 0 : state.dealer.length - 1, total: finished ? score(state.dealer).total : null, blackjack: finished ? score(state.dealer).blackjack : null },
  };
}
export function getPrivateState(state: BlackjackState, viewerId: string): PrivateHand | null {
  const player = state.players.find((entry) => entry.id === viewerId && entry.status !== 'withdrawn');
  return player ? score(player.cards) : null;
}

