import type { HandResult, PrivateHand, PublicRound } from '@confrade/shared';
import type { GameModule } from '@confrade/game-core';
import type { BlackjackAction, BlackjackState, RoundConfig } from './types.js';
import { createRound, act } from './round.js';
import { getPublicState, getPrivateState } from './views.js';

export { createDeck, score } from './cards.js';
export { createRound, act } from './round.js';
export { getPublicState, getPrivateState } from './views.js';
export { BlackjackError } from './types.js';
export type { BlackjackPlayer, BlackjackState, RoundConfig, BlackjackAction } from './types.js';
export * from './match-types.js';
export * from './match-engine.js';
export * from './match-views.js';

export const blackjack: GameModule<BlackjackState, BlackjackAction, RoundConfig, PublicRound, PrivateHand, Record<string, HandResult>> = {
  id: 'twenty-one', minPlayers: 1, maxPlayers: 10, create: createRound, act, getPublicState, getPrivateState,
  getResult: (state) => state.phase === 'finished' ? Object.fromEntries(state.players.map((player) => [player.id, player.result!])) : null,
};

