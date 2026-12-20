import type {PoolCup} from '@confrade/shared';
import type { GameId, Member, MatchConfig,DiscardConfig, TableSettings } from '@confrade/shared';
import type { BlackjackState, MatchState } from '@confrade/game-21';
import type {DiscardState} from '@confrade/game-uno';

import type { BingoCardCount, BingoSettings, HorseResult, PokerSettings } from '@confrade/shared';
import type { BingoRound } from './bingo.ts';
import type { PokerState } from './poker.ts';
import type { HorseRace } from './horse-racing.ts';
import type { ArmDuel } from './arm-wrestling.ts';

export interface StoredRoom { id: string; code: string; hostId: string; cohostId:string|null; blocked:Map<string,{id:string;nickname:string}>; revision: number; members: Map<string, Member>; selectedGameId: GameId | null; round: BlackjackState | null; maxPlayers: number; settings:MatchConfig; npcs:Map<string,{id:string;nickname:string;controllerId:string}>; characterGold:Record<string,number>; match:MatchState|null; turnKey:string|null; turnDeadline:number|null;discardSettings:DiscardConfig;discard:DiscardState|null; bingoSettings?: BingoSettings; bingoCardCounts?: Record<string, BingoCardCount>; bingoAutoNpcs?: Set<string>; bingo?: BingoRound | null; horseRace?: HorseRace | null; horseHistory?: HorseResult[]; poolSize?:0|3|6|8|10|12; poolCup?:PoolCup; arena?:ArenaState; armDuel?: ArmDuel | null; poker?: PokerState | null; pokerSettings?: PokerSettings; pokerFunds?: Record<string, number>; seatQueue?: string[]; pokerAdjustments?: Record<string, number>; roster?: string[]; nextAt?: number | null; pausedAt?: number | null; flowSample?: { revision: number; serverTime: number }; tableSettings?: TableSettings; tablePot?: {key:string; amount:number; stake:number; ids:string[]; settled:boolean; winners:string[]}; decisionAt?:number|null; openingMoveAt?:number|null; decisions?:Map<string,'hit'|'stand'>; shownHands?:Set<string> }
export interface RoomRepository {
  size():number;
  get(code: string): StoredRoom | undefined;
  save(room: StoredRoom): void;
  delete(code: string): void;
}
export class MemoryRoomRepository implements RoomRepository {
  private readonly rooms: Map<string, StoredRoom>;
  constructor(rooms = new Map<string, StoredRoom>()) { this.rooms = rooms; }
  size(){return this.rooms.size;}
  get(code: string) { return this.rooms.get(code); }
  save(room: StoredRoom) { this.rooms.set(room.code, room); }
  delete(code: string) { this.rooms.delete(code); }
}

import type {State as ArenaState} from './arena.ts';
