import {AvatarStore} from '../avatars.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { shuffle } from '@confrade/game-core';
import { blackjack, BlackjackError, createDeck } from '@confrade/game-21';
import { controlledMatchHands, createMatch, endMatch, expireMatchTurn, MatchError, moveDealer, moveMatch, nextMatchRound, publicMatch, publicMatchRound, withdrawMatch } from '@confrade/game-21';
import { BASIC_CONFIG, BASIC_DISCARD_CONFIG,getCatalogGame, ROOM_CAPACITY } from '@confrade/shared';
import {createDiscardModule,createRuneDeck,DiscardError,endDiscard,forceDiscardTurn,nextDiscardRound,withdrawDiscard} from '@confrade/game-uno';
import type { Card, GameId, GameView, Member, Room, RoomCommand, RoomErrorCode, RoomResponse,RuneCard } from '@confrade/shared';
import type { RoomRepository, StoredRoom } from './repository.ts';
import type { MemorySessionStore, Session } from '../sessions/store.ts';

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
}
class RoomFailure extends Error {
  readonly code: RoomErrorCode;
  constructor(code: RoomErrorCode) { super(code); this.code = code; }
}
export interface RoomChange { response: RoomResponse; changedCodes: string[]; closedCode: string | null }
export interface RoomAudit { action: 'approve' | 'reject' | 'close' | 'select-game' | 'kick' | 'unblock' | 'deactivate' | 'transfer-host' | 'set-cohost'; roomId: string; actorId: string; targetId?: string; gameId?: GameId }

export class RoomService {
  private readonly avatars=new AvatarStore();
  avatar(id:string){return this.avatars.get(id);}
  private readonly repository: RoomRepository;
  private readonly sessions: MemorySessionStore;
  private readonly codeGenerator: () => string;
  private readonly audit: (event: RoomAudit) => void;
  private readonly deckFactory: () => Card[];
  private readonly now:()=>number;
  private readonly maxRooms:number;
  private readonly discardModule=createDiscardModule(randomInt);
  private readonly discardDeckFactory:(players:number)=>RuneCard[];
  constructor(repository: RoomRepository, sessions: MemorySessionStore, options: { maxRooms?:number;codeGenerator?: () => string; audit?: (event: RoomAudit) => void; deckFactory?: () => Card[]; now?:()=>number;discardDeckFactory?:(players:number)=>RuneCard[] } = {}) {
    this.repository = repository; this.sessions = sessions;
    this.codeGenerator = options.codeGenerator ?? generateRoomCode;
    this.audit = options.audit ?? (() => {});
    this.deckFactory = options.deckFactory ?? (() => shuffle(createDeck(), randomInt));
    this.now=options.now??Date.now;this.maxRooms=options.maxRooms??250;
    this.discardDeckFactory=options.discardDeckFactory??(()=>shuffle(createRuneDeck(),randomInt));
  }

  snapshot(code: string | null): Room | null {
    const room = code ? this.repository.get(code) : undefined;
    return room ? { id: room.id, code: room.code, hostId: room.hostId, cohostId:room.cohostId, revision: room.revision, selectedGameId: room.selectedGameId, maxPlayers: room.maxPlayers, round:this.roundView(room), settings:{...room.settings},npcs:[...room.npcs.values()].map(p=>({...p})),characterGold:{...room.characterGold},match:room.match?publicMatch(room.match,room.turnDeadline):null,discardSettings:{...room.discardSettings},discard:this.discardSnapshot(room), capacity: ROOM_CAPACITY, members: [...room.members.values()].map(({ id, nickname, connected, participation, request, joinedAt,disconnectedAt,absent,avatarId }) => ({ id, nickname, connected, participation, request, joinedAt,disconnectedAt,absent,avatarId })) } : null;
  }

  gameView(session: Session): GameView | null {
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    if (!room) return null;
    const member = room.members.get(session.id);
    const administration=session.id===room.hostId?{blocked:[...room.blocked.values()].map(p=>({...p}))}:undefined;
    if(room.discard) {
      const authorized=member?.connected&&(member.participation==='approved'||session.id===room.hostId);
      return {...(administration?{administration}:{}),roomId:room.id,roomRevision:room.revision,round:null,hand:null,discard:{state:this.discardSnapshot(room)!,hands:authorized?this.discardModule.getPrivateState(room.discard,session.id)??[]:[]}};
    }
    if(room.match) {
      const authorized=member?.connected&&(member.participation==='approved'||session.id===room.hostId);
      const hands=authorized?controlledMatchHands(room.match,session.id):[];
      return {...(administration?{administration}:{}),roomId:room.id,roomRevision:room.revision,round:this.roundView(room),hand:hands.find(p=>p.playerId===session.id)?.hands[room.match.round.currentPlayerId===session.id?room.match.round.currentHandIndex:0]?.view??null,controlledHands:hands};
    }
    return { ...(administration?{administration}:{}),roomId: room.id,roomRevision:room.revision, round: this.roundView(room), hand: room.round && member?.participation === 'approved' && member.connected ? blackjack.getPrivateState(room.round, session.id) : null };
  }

  restore(session: Session) {
    if(session.roomCode) this.settlePresence(this.repository.get(session.roomCode));
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    const member = room?.members.get(session.id);
    if (!room || !member) { session.roomCode = null; return; }
    if (!member.connected && member.id !== room.hostId) {
      member.participation = 'spectator'; member.request = 'pending';
    }
    member.connected = true; member.disconnectedAt=null;member.absent=false;room.revision += 1;
  }

  disconnect(session: Session, socketId: string) {
    if (session.socketId !== socketId) return;
    session.socketId = '';
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    const member = room?.members.get(session.id);
    if (member && room) { this.withdraw(room, session.id); member.connected = false;member.disconnectedAt=this.now();member.absent=false; room.revision += 1; }
  }

  execute(session: Session, socketId: string, command: RoomCommand): RoomChange {
    let timedOutCode:string|null=null;
    const fail = (code: RoomErrorCode): RoomChange => ({ response: { ok: false, requestId: command.requestId, code }, changedCodes: timedOutCode?[timedOutCode]:[], closedCode: null });
    if (session.socketId !== socketId) return fail('SESSION_REPLACED');
    const due=session.roomCode?this.deadline(session.roomCode):null;
    if(due&&session.roomCode&&due.at<=this.now()&&this.expire(session.roomCode,due.key)) timedOutCode=session.roomCode;
    const fingerprint = JSON.stringify(command);
    const receipt = session.receipts.get(command.requestId);
    if (receipt) {
      if (receipt.fingerprint !== fingerprint) return fail('COMMAND_CONFLICT');
      return receipt.error ? fail(receipt.error) : { response: { ok: true, requestId: command.requestId, room: this.snapshot(session.roomCode) }, changedCodes: timedOutCode?[timedOutCode]:[], closedCode: null };
    }
    const now = Date.now();
    session.commandTimes = session.commandTimes.filter((time) => time > now - 10_000);
    if (session.commandTimes.length >= 60) return fail('RATE_LIMITED');
    session.commandTimes.push(now);
    const previousCode = session.roomCode;
    let closedCode: string | null = null;
    try {
      switch (command.action) {
        case 'create': {
          if (session.roomCode) throw new RoomFailure('ALREADY_IN_ROOM');
          if(this.repository.size()>=this.maxRooms)throw new RoomFailure('SERVER_BUSY');
          const gameId=command.gameId??'twenty-one';
          if(!getCatalogGame(gameId).available) throw new RoomFailure('GAME_NOT_AVAILABLE');
          let code = '';
          for (let attempt = 0; attempt < 16; attempt += 1) {
            const candidate = this.codeGenerator();
            if (!this.repository.get(candidate)) { code = candidate; break; }
          }
          if (!code) throw new RoomFailure('INTERNAL_ERROR');
          const member = this.member(session, command.nickname, true,command.avatarData);
          this.repository.save({ id: randomUUID(), code, hostId: session.id,cohostId:null,blocked:new Map(), revision: 1, selectedGameId: gameId, maxPlayers: command.preferences?.maxPlayers??10, round: null, members: new Map([[session.id, member]]),settings:{...(command.preferences?.settings??BASIC_CONFIG)},npcs:new Map(),characterGold:{},match:null,turnKey:null,turnDeadline:null,discard:null,discardSettings:{...(command.preferences?.discardSettings??BASIC_DISCARD_CONFIG)} });
          session.roomCode = code;
          break;
        }
        case 'join': {
          if (session.roomCode && session.roomCode !== command.code) throw new RoomFailure('ALREADY_IN_ROOM');
          const room = this.repository.get(command.code);
          if (!room) throw new RoomFailure('ROOM_NOT_FOUND');
          if(room.blocked.has(session.id)) throw new RoomFailure('ROOM_BLOCKED');
          if (!room.members.has(session.id)) {
            if (room.members.size >= ROOM_CAPACITY) throw new RoomFailure('ROOM_FULL');
            room.members.set(session.id, this.member(session, command.nickname, false,command.avatarData));
            room.revision += 1;
          }
          session.roomCode = room.code;
          break;
        }
        case 'decide': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          const member = room.members.get(command.targetId);
          if (!member) throw new RoomFailure('MEMBER_NOT_FOUND');
          if (member.request !== 'pending' || !member.connected || member.id === room.hostId) throw new RoomFailure('REQUEST_NOT_PENDING');
          member.request = command.approve ? 'approved' : 'rejected';
          member.participation = command.approve ? 'approved' : 'spectator';
          room.revision += 1;
          this.audit({ action: command.approve ? 'approve' : 'reject', roomId: room.id, actorId: session.id, targetId: member.id });
          break;
        }
        case 'set-cohost': case 'transfer-host': case 'kick': case 'unblock': case 'deactivate': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if(command.action==='unblock') {
            if(!room.blocked.delete(command.targetId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          } else if(command.action==='set-cohost'&&command.targetId===null) {room.cohostId=null;}
          else {
            const target=room.members.get(command.targetId!);
            if(!target||target.id===room.hostId) throw new RoomFailure('MEMBER_NOT_FOUND');
            if(command.action==='set-cohost'||command.action==='transfer-host') {
              if(!target.connected||target.participation!=='approved') throw new RoomFailure('NOT_A_PLAYER');
              if(command.action==='transfer-host') {
                if(room.revision!==command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
                this.transferHost(room,target.id);
              } else room.cohostId=target.id;
            } else {
              this.withdraw(room,target.id);
              if(room.cohostId===target.id) room.cohostId=null;
              if(command.action==='deactivate') {target.participation='spectator';target.request='pending';}
              else {
                room.blocked.set(target.id,{id:target.id,nickname:target.nickname});room.members.delete(target.id);
                delete room.characterGold[target.id];const removed=this.sessions.get(target.id);if(removed) removed.roomCode=null;
              }
            }
          }
          room.revision+=1;this.audit({action:command.action,roomId:room.id,actorId:session.id,...(command.targetId?{targetId:command.targetId}:{})});break;
        }
        case 'switch-game': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if(room.revision!==command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          if(!getCatalogGame(command.gameId).available) throw new RoomFailure('GAME_NOT_AVAILABLE');
          if(room.match?.phase==='active') room.match=endMatch(room.match);
          if(room.discard?.phase==='active') room.discard=endDiscard(room.discard);
          this.preserveGold(room);room.round=null;room.match=null;room.discard=null;room.selectedGameId=command.gameId;this.syncClock(room);room.revision+=1;
          this.audit({action:'select-game',roomId:room.id,actorId:session.id,gameId:command.gameId});break;
        }
        case 'select-game': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if (room.round?.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
          this.requireEditable(room);
          if (!getCatalogGame(command.gameId).available) throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (room.selectedGameId !== command.gameId) {
            this.preserveGold(room);
            room.selectedGameId = command.gameId; room.round = null;room.match=null;room.discard=null; room.revision += 1;
            this.audit({ action: 'select-game', roomId: room.id, actorId: session.id, gameId: command.gameId });
          }
          break;
        }
        case 'configure-table': {
          const room = this.requireRoom(session); this.requireHost(room, session);
          if (room.round?.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
          this.requireEditable(room);
          if (room.maxPlayers !== command.maxPlayers) { room.maxPlayers = command.maxPlayers; room.revision += 1; }
          break;
        }
        case 'configure-game': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(room.revision!==command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          room.settings={...command.settings};room.revision+=1;break;
        }
        case 'configure-discard': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(room.revision!==command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          room.discardSettings={...command.settings};room.revision+=1;break;
        }
        case 'discard-action': {
          const room=this.requireRoom(session);const state=room.discard;
          if(!state||state.round.phase!=='playing') throw new RoomFailure('ROUND_NOT_PLAYING');
          if(state.round.id!==command.roundId||state.round.revision!==command.expectedRevision) throw new RoomFailure('STALE_STATE');
          const actorId=command.playerId??session.id;const actor=state.players.find(p=>p.id===actorId);
          if(!actor||actor.controllerId!==session.id||actor.withdrawn) throw new RoomFailure('NOT_A_PLAYER');
          if(actor.kind==='human'&&room.members.get(actorId)?.participation!=='approved') throw new RoomFailure('NOT_A_PLAYER');
          room.discard=this.discardModule.act(state,actorId,command.move);room.revision+=1;this.syncClock(room);break;
        }
        case 'add-npc': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(room.npcs.size>=10) throw new RoomFailure('INVALID_ROSTER');
          const id=randomUUID();room.npcs.set(id,{id,nickname:command.nickname,controllerId:session.id});room.revision+=1;break;
        }
        case 'remove-npc': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(!room.npcs.delete(command.targetId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          delete room.characterGold[command.targetId];room.revision+=1;break;
        }
        case 'set-gold': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(!room.members.has(command.targetId)&&!room.npcs.has(command.targetId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          room.characterGold[command.targetId]=command.gold;room.revision+=1;break;
        }
        case 'end-match': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if(room.discard) {room.discard=endDiscard(room.discard);room.revision+=1;this.syncClock(room);break;}
          if(!room.match&&room.round) {room.round=null;room.revision+=1;break;}
          if(!room.match||room.match.phase!=='active') throw new RoomFailure('MATCH_FINISHED');
          room.match=endMatch(room.match);room.revision+=1;this.syncClock(room);break;
        }
        case 'skip-turn': case 'dealer-action': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if(room.discard&&command.action==='skip-turn') {
            if(room.discard.round.id!==command.roundId||room.discard.round.revision!==command.expectedRevision) throw new RoomFailure('STALE_STATE');
            room.discard=forceDiscardTurn(room.discard,randomInt);room.revision+=1;this.syncClock(room);break;
          }
          if(command.action==='skip-turn'&&!room.match&&room.round?.phase==='playing') {
            if(room.round.id!==command.roundId||room.round.revision!==command.expectedRevision) throw new RoomFailure('STALE_STATE');
            room.round=blackjack.act(room.round,room.round.currentPlayerId!,'stand');room.revision+=1;break;
          }
          if(!room.match||room.match.round.phase!=='playing') throw new RoomFailure('ROUND_NOT_PLAYING');
          this.requireRoundRevision(room,command.roundId,command.expectedRevision);
          room.match=command.action==='skip-turn'?expireMatchTurn(room.match):moveDealer(room.match,command.move);
          room.revision+=1;this.syncClock(room);break;
        }
        case 'return-lobby': {
          const room = this.requireRoom(session); this.requireHost(room, session);
          if (room.round?.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
          this.requireEditable(room);
          this.preserveGold(room);
          room.discard=null;
          room.round = null;room.match=null;this.syncClock(room); room.revision += 1; break;
        }
        case 'start-round': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if(room.selectedGameId==='discard') {this.startDiscard(room,command.playerIds,command.expectedRoomRevision);break;}
          if(room.match) {
            if(room.match.phase!=='active') throw new RoomFailure('MATCH_FINISHED');
            if(room.match.round.phase==='playing') throw new RoomFailure('ROUND_IN_PROGRESS');
            if(room.revision!==command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
            const allowed=room.match.players.filter(p=>!p.withdrawn&&!p.eliminated&&(room.match!.config.scoring!=='gold'||p.gold>=room.match!.config.stake)).map(p=>p.id);
            if(command.playerIds.length!==allowed.length||command.playerIds.some(id=>!allowed.includes(id))) throw new RoomFailure('INVALID_ROSTER');
            room.match=nextMatchRound(room.match,randomUUID(),this.deckFactory());room.revision+=1;this.syncClock(room);break;
          }
          if (room.round?.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
          if (room.selectedGameId !== 'twenty-one') throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (room.revision !== command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          const advanced=room.npcs.size>0||JSON.stringify(room.settings)!==JSON.stringify(BASIC_CONFIG);
          if(advanced) {
            const roster=command.playerIds.map(id=>{
              const npc=room.npcs.get(id);const member=room.members.get(id);
              if(!npc&&(!member?.connected||member.participation!=='approved')) throw new RoomFailure('INVALID_ROSTER');
              if(room.settings.scoring==='gold'&&room.characterGold[id]===undefined) throw new RoomFailure('GOLD_REQUIRED');
              return {id,nickname:npc?.nickname??member!.nickname,kind:npc?'npc' as const:'human' as const,controllerId:npc?.controllerId??id,gold:room.characterGold[id]??0};
            });
            if(roster.length>room.maxPlayers) throw new RoomFailure('INVALID_ROSTER');
            room.match=createMatch(randomUUID(),room.settings,roster,randomUUID(),this.deckFactory());room.round=null;room.revision+=1;this.syncClock(room);break;
          }
          const roster = [...room.members.values()].filter((member) => command.playerIds.includes(member.id));
          if (roster.length > room.maxPlayers || roster.length !== command.playerIds.length || roster.some((member) => !member.connected || member.participation !== 'approved')) throw new RoomFailure('INVALID_ROSTER');
          room.round = blackjack.create({ id: randomUUID(), number: (room.round?.number ?? 0) + 1, deck: this.deckFactory() }, roster.map(({ id, nickname }) => ({ id, nickname })));
          room.revision += 1;
          break;
        }
        case 'game-action': {
          const room = this.requireRoom(session);
          if(room.match) {
            this.requireRoundRevision(room,command.roundId,command.expectedRevision);
            const actorId=command.playerId??session.id;
            const actor=room.match.players.find(p=>p.id===actorId);
            if(!actor||actor.controllerId!==session.id) throw new RoomFailure('NOT_A_PLAYER');
            if(actor.kind==='human'&&room.members.get(actorId)?.participation!=='approved') throw new RoomFailure('NOT_A_PLAYER');
            room.match=moveMatch(room.match,actorId,command.move);room.revision+=1;this.syncClock(room);break;
          }
          if (!room.round || room.round.phase !== 'playing') throw new RoomFailure('ROUND_NOT_PLAYING');
          if (room.round.id !== command.roundId || room.round.revision !== command.expectedRevision) throw new RoomFailure('STALE_STATE');
          const member = room.members.get(session.id)!;
          if (member.participation !== 'approved') throw new RoomFailure('NOT_A_PLAYER');
          if(command.playerId&&command.playerId!==session.id) throw new RoomFailure('NOT_A_PLAYER');
          if(command.move==='double'||command.move==='split') throw new RoomFailure('ILLEGAL_MOVE');
          room.round = blackjack.act(room.round, session.id, command.move); room.revision += 1;
          break;
        }
        case 'withdraw': {
          const room=this.requireRoom(session);const member=room.members.get(session.id)!;
          this.withdraw(room,session.id);if(session.id!==room.hostId){member.participation='spectator';member.request='pending';}
          room.revision+=1;break;
        }
        case 'leave': {
          const room = this.requireRoom(session);
          if (room.hostId === session.id) throw new RoomFailure('HOST_MUST_CLOSE');
          this.withdraw(room, session.id);
          room.members.delete(session.id);if(room.cohostId===session.id) room.cohostId=null; room.revision += 1; session.roomCode = null;
          delete room.characterGold[session.id];
          break;
        }
        case 'close': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          closedCode = room.code;
          for (const member of room.members.values()) {
            const participant = this.sessions.get(member.id);
            if (participant) participant.roomCode = null;
          }
          this.repository.delete(room.code);
          this.audit({ action: 'close', roomId: room.id, actorId: session.id });
          break;
        }
      }
      this.remember(session, command.requestId, fingerprint, null);
      return { response: { ok: true, requestId: command.requestId, room: this.snapshot(session.roomCode) }, changedCodes: [...new Set([previousCode, session.roomCode].filter((code): code is string => code !== null && code !== closedCode))], closedCode };
    } catch (error) {
      if(error instanceof DiscardError) {this.remember(session,command.requestId,fingerprint,error.code);return fail(error.code);}
      if(error instanceof MatchError) {this.remember(session,command.requestId,fingerprint,error.code);return fail(error.code);}
      if (error instanceof BlackjackError && error.code !== 'DECK_EXHAUSTED') {
        this.remember(session, command.requestId, fingerprint, error.code);
        return fail(error.code);
      }
      if (!(error instanceof RoomFailure)) throw error;
      this.remember(session, command.requestId, fingerprint, error.code);
      return fail(error.code);
    }
  }

  private withdraw(room: StoredRoom, id: string) {
    if(room.discard?.phase==='active') {room.discard=withdrawDiscard(room.discard,id);this.syncClock(room);}
    if(room.match?.phase==='active') {room.match=withdrawMatch(room.match,id);this.syncClock(room);}
    if (room.round?.phase === 'playing' && room.round.players.some((player) => player.id === id && player.status !== 'withdrawn')) room.round = blackjack.act(room.round, id, 'withdraw');
  }
  private roundView(room:StoredRoom) {return room.match?publicMatchRound(room.match):room.round?blackjack.getPublicState(room.round):null;}
  private preserveGold(room:StoredRoom) {if(room.match) for(const p of room.match.players) if(room.members.has(p.id)||room.npcs.has(p.id)) room.characterGold[p.id]=p.gold;}
  private requireEditable(room:StoredRoom) {if(room.match?.phase==='active'||room.discard?.phase==='active') throw new RoomFailure('MATCH_IN_PROGRESS');if(room.round?.phase==='playing') throw new RoomFailure('ROUND_IN_PROGRESS');}
  private discardSnapshot(room:StoredRoom) {return room.discard?{...this.discardModule.getPublicState(room.discard),turnDeadline:room.turnDeadline}:null;}
  private startDiscard(room:StoredRoom,ids:string[],revision:number) {
    if(!getCatalogGame('discard').available) throw new RoomFailure('GAME_NOT_AVAILABLE');
    if(room.revision!==revision) throw new RoomFailure('STALE_STATE');
    if(room.round?.phase==='playing'||room.match?.phase==='active') throw new RoomFailure('ROUND_IN_PROGRESS');
    if(room.discard) {
      if(room.discard.phase!=='active') throw new RoomFailure('MATCH_FINISHED');
      if(room.discard.round.phase==='playing') throw new RoomFailure('ROUND_IN_PROGRESS');
      const allowed=room.discard.players.filter(p=>!p.withdrawn).map(p=>p.id);
      if(ids.length!==allowed.length||ids.some(id=>!allowed.includes(id))) throw new RoomFailure('INVALID_ROSTER');
      room.discard=nextDiscardRound(room.discard,randomUUID(),this.discardDeckFactory(allowed.length));
    } else {
      if(ids.length<2||ids.length>room.maxPlayers) throw new RoomFailure('INVALID_ROSTER');
      const roster=ids.map(id=>{const npc=room.npcs.get(id);const member=room.members.get(id);if(!npc&&(!member?.connected||member.participation!=='approved')) throw new RoomFailure('INVALID_ROSTER');return {id,nickname:npc?.nickname??member!.nickname,kind:npc?'npc' as const:'human' as const,controllerId:npc?.controllerId??id};});
      room.discard=this.discardModule.create({id:randomUUID(),roundId:randomUUID(),settings:room.discardSettings,deck:this.discardDeckFactory(roster.length)},roster);
      room.round=null;room.match=null;
    }
    room.revision+=1;this.syncClock(room);
  }
  private requireRoundRevision(room:StoredRoom,id:string,revision:number) {if(!room.match||room.match.round.id!==id||room.match.round.revision!==revision) throw new RoomFailure('STALE_STATE');}
  private syncClock(room:StoredRoom) {
    if(room.discard) {
      const state=room.discard;const r=state.round;const key=state.phase==='active'&&r.phase==='playing'&&state.config.turnSeconds>0?`discard:${r.id}:${r.turn}`:null;
      if(key!==room.turnKey||key===null) {room.turnKey=key;room.turnDeadline=key?this.now()+state.config.turnSeconds*1000:null;}return;
    }
    const match=room.match;const r=match?.round;
    const key=match?.phase==='active'&&r?.phase==='playing'&&match.config.turnSeconds>0?`${r.id}:${r.stage}:${r.currentPlayerId}:${r.currentHandIndex}:${match.config.mode==='competitive'?r.turn:0}`:null;
    if(key!==room.turnKey||key===null) {room.turnKey=key;room.turnDeadline=key?this.now()+match!.config.turnSeconds*1000:null;}
  }
  private candidate(room:StoredRoom) {
    const eligible=[...room.members.values()].filter(p=>p.connected&&p.participation==='approved'&&p.id!==room.hostId);
    return eligible.find(p=>p.id===room.cohostId)??eligible[0];
  }
  private transferHost(room:StoredRoom,id:string) {
    room.hostId=id;if(room.cohostId===id) room.cohostId=null;
    for(const npc of room.npcs.values()) npc.controllerId=id;
    if(room.match) {room.match=structuredClone(room.match);for(const p of room.match.players) if(p.kind==='npc') p.controllerId=id;}
    if(room.discard) {room.discard=structuredClone(room.discard);for(const p of room.discard.players) if(p.kind==='npc') p.controllerId=id;}
  }
  private settlePresence(room:StoredRoom|undefined) {
    if(!room) return false;let changed=false;
    for(const p of room.members.values()) if(!p.connected&&p.disconnectedAt!==null&&!p.absent&&this.now()>=p.disconnectedAt+30_000){p.absent=true;changed=true;}
    const host=room.members.get(room.hostId);const candidate=this.candidate(room);
    if(host&&!host.connected&&host.disconnectedAt!==null&&this.now()>=host.disconnectedAt+60_000&&candidate){
      this.transferHost(room,candidate.id);changed=true;this.audit({action:'transfer-host',roomId:room.id,actorId:candidate.id,targetId:candidate.id});
    }
    if(changed) room.revision+=1;return changed;
  }
  deadline(code:string) {
    const room=this.repository.get(code);if(!room) return null;
    const deadlines:{at:number;key:string}[]=[];
    if(room.turnDeadline!==null) deadlines.push({at:room.turnDeadline,key:room.turnKey!});
    for(const p of room.members.values()) if(!p.connected&&p.disconnectedAt!==null) {
      if(!p.absent) deadlines.push({at:p.disconnectedAt+30_000,key:'presence:'+p.id+':'+p.disconnectedAt});
      if(p.id===room.hostId&&this.candidate(room)) deadlines.push({at:p.disconnectedAt+60_000,key:'host:'+p.id+':'+p.disconnectedAt});
    }
    return deadlines.sort((a,b)=>a.at-b.at)[0]??null;
  }
  expire(code:string,key:string) {
    const room=this.repository.get(code);const due=this.deadline(code);
    if(!room||!due||due.key!==key||this.now()<due.at) return false;
    let changed=this.settlePresence(room);
    if(room.turnDeadline!==null&&this.now()>=room.turnDeadline) {
      if(room.discard?.phase==='active'&&room.discard.round.phase==='playing') room.discard=forceDiscardTurn(room.discard,randomInt);
      else if(room.match?.phase==='active'&&room.match.round.phase==='playing') room.match=expireMatchTurn(room.match);
      room.revision+=1;room.turnKey=null;this.syncClock(room);changed=true;
    }
    return changed;
  }

  private member(session: Session, nickname: string, host: boolean,avatarData?:string): Member {
    return { id: session.id, nickname,avatarId:avatarData?this.avatars.put(avatarData):null, connected: true, participation: host ? 'approved' : 'spectator', request: host ? 'approved' : 'pending', joinedAt: new Date(this.now()).toISOString(),disconnectedAt:null,absent:false };
  }
  private requireRoom(session: Session): StoredRoom {
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    if (!room || !room.members.has(session.id)) throw new RoomFailure('NOT_IN_ROOM');
    return room;
  }
  private requireHost(room: StoredRoom, session: Session) {
    if (room.hostId !== session.id) throw new RoomFailure('FORBIDDEN');
  }
  private remember(session: Session, requestId: string, fingerprint: string, error: RoomErrorCode | null) {
    session.receipts.set(requestId, { fingerprint, error });
    if (session.receipts.size > 100) session.receipts.delete(session.receipts.keys().next().value!);
  }
}


