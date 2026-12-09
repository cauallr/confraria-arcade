import type {DiscardConfig,RuneCard,RuneColor,RuneDrawValue,RuneEvent} from '@confrade/shared';
export interface DiscardRoster {id:string;nickname:string;kind:'human'|'npc';controllerId:string}
export interface DiscardPlayer extends DiscardRoster {points:number;withdrawn:boolean}
export interface RuneHand {id:string;nickname:string;cards:RuneCard[];announced:boolean;withdrawn:boolean}
export interface DiscardRound {id:string;number:number;revision:number;eventSequence:number;events:RuneEvent[];turn:number;phase:'playing'|'finished';players:RuneHand[];currentIndex:number;direction:1|-1;color:RuneColor;drawPile:RuneCard[];discardPile:RuneCard[];pendingDraw:number;lastDrawValue:RuneDrawValue|null;hasDrawn:boolean;drawnCardId:string|null;winnerId:string|null;pointsAwarded:number;lastEvent:string;cancelled:boolean}
export interface DiscardState {id:string;config:DiscardConfig;phase:'active'|'finished';players:DiscardPlayer[];round:DiscardRound;completedRounds:number;winnerIds:string[];endReason:string|null}
export interface DiscardCreation {id:string;roundId:string;settings:DiscardConfig;deck:readonly RuneCard[]}
export type RuneRandom=(upperExclusive:number)=>number;
export class DiscardError extends Error {
  readonly code:'ILLEGAL_MOVE'|'NOT_A_PLAYER'|'NOT_YOUR_TURN'|'ROUND_NOT_PLAYING'|'INVALID_ROSTER'|'MATCH_FINISHED';
  constructor(code:DiscardError['code']){super(code);this.code=code;}
}
