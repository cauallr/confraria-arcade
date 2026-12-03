import type { GameId, Member, MatchConfig,DiscardConfig } from '@confrade/shared';
import type { BlackjackState, MatchState } from '@confrade/game-21';
import type {DiscardState} from '@confrade/game-uno';

export interface StoredRoom { id: string; code: string; hostId: string; cohostId:string|null; blocked:Map<string,{id:string;nickname:string}>; revision: number; members: Map<string, Member>; selectedGameId: GameId | null; round: BlackjackState | null; maxPlayers: number; settings:MatchConfig; npcs:Map<string,{id:string;nickname:string;controllerId:string}>; characterGold:Record<string,number>; match:MatchState|null; turnKey:string|null; turnDeadline:number|null;discardSettings:DiscardConfig;discard:DiscardState|null }
export interface RoomRepository {
  size():number;
  get(code: string): StoredRoom | undefined;
  save(room: StoredRoom): void;
  delete(code: string): void;
}
export class MemoryRoomRepository implements RoomRepository {
  private readonly rooms = new Map<string, StoredRoom>();
  size(){return this.rooms.size;}
  get(code: string) { return this.rooms.get(code); }
  save(room: StoredRoom) { this.rooms.set(room.code, room); }
  delete(code: string) { this.rooms.delete(code); }
}
