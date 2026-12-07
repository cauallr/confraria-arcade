import type { Card, HandResult, HandStatus, MatchConfig } from '@confrade/shared';
export interface MatchPlayer { id:string; nickname:string; kind:'human'|'npc'; controllerId:string; initialGold:number; gold:number; points:number; lives:number; eliminated:boolean; withdrawn:boolean }
export interface MatchHand { cards:Card[]; status:HandStatus; result:HandResult|null; stake:number; multiplier:number; natural:boolean; splitAces:boolean }
export interface RoundPlayer { id:string; nickname:string; hands:MatchHand[] }
export interface MatchRound { id:string; number:number; revision:number; turn:number; phase:'playing'|'finished'; stage:'players'|'dealer'; currentPlayerId:string|null; currentHandIndex:number; players:RoundPlayer[]; deck:Card[]; dealer:Card[]; dealerRevealed:boolean; cancelled:string|null }
export interface MatchState { id:string; phase:'active'|'finished'; config:MatchConfig; players:MatchPlayer[]; round:MatchRound; completedRounds:number; winnerIds:string[]; endReason:string|null }
export type MatchMove = 'hit'|'stand'|'double'|'split';
export interface MatchRoster { id:string; nickname:string; kind:'human'|'npc'; controllerId:string; gold:number }
export class MatchError extends Error {
  readonly code:'NOT_YOUR_TURN'|'NOT_A_PLAYER'|'ROUND_NOT_PLAYING'|'ILLEGAL_MOVE'|'INSUFFICIENT_GOLD'|'INVALID_ROSTER'|'MATCH_FINISHED';
  constructor(code:MatchError['code']) { super(code); this.code=code; }
}
