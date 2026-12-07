import type { Card, HandResult, HandStatus } from '@confrade/shared';
import type { GamePlayer } from '@confrade/game-core';

export interface BlackjackPlayer extends GamePlayer { cards: Card[]; status: HandStatus; result: HandResult | null }
export interface BlackjackState { id: string; number: number; revision: number; turn:number; phase: 'playing' | 'finished'; currentPlayerId: string | null; players: BlackjackPlayer[]; dealer: Card[]; dealerRevealed:boolean; deck: Card[] }
export interface RoundConfig { id: string; number: number; deck: readonly Card[] }
export type BlackjackAction = 'hit' | 'stand' | 'withdraw';
export class BlackjackError extends Error {
  readonly code: 'NOT_YOUR_TURN' | 'NOT_A_PLAYER' | 'ROUND_NOT_PLAYING' | 'DECK_EXHAUSTED';
  constructor(code: BlackjackError['code']) { super(code); this.code = code; }
}

