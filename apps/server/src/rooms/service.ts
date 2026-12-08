import {AvatarStore} from '../avatars.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { shuffle } from '@confrade/game-core';
import { blackjack, BlackjackError, createDeck } from '@confrade/game-21';
import { controlledMatchHands, createMatch, endMatch, expireMatchTurn, MatchError, moveDealer, moveMatch, nextMatchRound, publicMatch, publicMatchRound, withdrawMatch } from '@confrade/game-21';
import { BASIC_BINGO_SETTINGS, BASIC_CONFIG, BASIC_DISCARD_CONFIG, BASIC_POKER_SETTINGS, DEFAULT_POKER_PO, getCatalogGame, minimumPokerStack, POKER_CHIP_COLLECTION_MS, ROOM_CAPACITY } from '@confrade/shared';
import {createDiscardModule,createRuneDeck,DiscardError,endDiscard,forceDiscardTurn,nextDiscardRound,withdrawDiscard} from '@confrade/game-uno';
import type { BingoPlayer, Card, GameId, GameView, Member, Room, RoomCommand, RoomErrorCode, RoomResponse,RuneCard, PokerSeat } from '@confrade/shared';
import { advanceBingo, claimBingo, copyBingoTicket, createBingo, finishBingo, markBingo, publicBingo, setBingoPaused, withdrawBingo } from './bingo.ts';
import { actPoker, advancePoker, createPoker, endPoker, nextPokerHand, pokerActions, publicPoker, seatPokerPlayers, skipPokerTurn, withdrawPoker } from './poker.ts';
import type { PokerEntrant } from './poker.ts';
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

const nextRoundMs = 7000;
const pausedActions = new Set<RoomCommand['action']>(['game-action', 'discard-action', 'poker-action', 'poker-next', 'start-round', 'skip-turn', 'dealer-action', 'bingo-claim', 'bingo-mark', 'bingo-control']);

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
    if (!room) return null;
    const bingo = room.selectedGameId === 'bingo' ? {
      bingoSettings: { ...(room.bingoSettings ?? BASIC_BINGO_SETTINGS) },
      bingoCardCounts: { ...room.bingoCardCounts },
      bingoAutoNpcs: [...(room.bingoAutoNpcs ?? [])],
      bingo: room.bingo ? publicBingo(room.bingo, this.now()) : null,
    } : {};
    const poker = room.selectedGameId === 'poker' ? {
      pokerSettings: { ...(room.pokerSettings ?? BASIC_POKER_SETTINGS) },
      pokerFunds: { ...room.pokerFunds },
      poker: room.poker ? publicPoker(room.poker, this.clockNow(room)) : null,
      pokerParticipants: [...(room.roster ?? [])],
      pokerQueue: [...(room.pokerQueue ?? [])],
      pokerIncoming: room.poker ? this.pokerRoster(room).filter(id => room.pokerQueue?.includes(id)) : [],
      pokerAdjustments: { ...room.pokerAdjustments },
    } : {};
    if (room.roster && room.flowSample?.revision !== room.revision) room.flowSample = {revision: room.revision, serverTime: this.now()};
    const flow = room.roster ? {
      serverTime: room.flowSample!.serverTime,
      nextAt: room.nextAt ?? null,
      pausedAt: room.pausedAt ?? null,
      waiting: this.betweenGames(room) && room.nextAt == null,
    } : undefined;
    return { ...(flow ? {flow} : {}), id: room.id, code: room.code, hostId: room.hostId, cohostId:room.cohostId, revision: room.revision, selectedGameId: room.selectedGameId, maxPlayers: room.maxPlayers, round:this.roundView(room), settings:{...room.settings},npcs:[...room.npcs.values()].map(p=>({...p})),characterGold:{...room.characterGold},match:room.match?publicMatch(room.match,room.turnDeadline):null,discardSettings:{...room.discardSettings},discard:this.discardSnapshot(room), ...bingo, ...poker, capacity: ROOM_CAPACITY, members: [...room.members.values()].map(({ id, nickname, connected, participation, request, joinedAt,disconnectedAt,absent,avatarId }) => ({ id, nickname, connected, participation, request, joinedAt,disconnectedAt,absent,avatarId })) };
  }

  gameView(session: Session): GameView | null {
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    if (!room) return null;
    const member = room.members.get(session.id);
    const administration=session.id===room.hostId?{blocked:[...room.blocked.values()].map(p=>({...p}))}:undefined;
    if (room.poker) {
      const state = room.poker;
      const hands = state.players.filter(player => player.cards.length && this.controlsPokerSeat(room, member, player))
        .map(player => ({ playerId: player.id, cards: [...player.cards], actions: room.pausedAt == null ? pokerActions(state, player) : null, handName: player.handName }));
      return { ...(administration ? { administration } : {}), roomId: room.id, roomRevision: room.revision,
        round: null, hand: null, poker: { handId: state.handId, hands } };
    }
    if (room.bingo) {
      const round = room.bingo;
      const tickets = round.players.filter(player => this.controlsBingoPlayer(room, member, player))
        .flatMap(player => round.tickets.get(player.id) ?? []).map(copyBingoTicket);
      return {
        ...(administration ? { administration } : {}), roomId: room.id, roomRevision: room.revision,
        round: null, hand: null, ...(tickets.length ? { bingo: { roundId: round.id, tickets } } : {}),
      };
    }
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
    if (!member.connected && member.id !== room.hostId && room.selectedGameId !== 'bingo' && room.selectedGameId !== 'poker') {
      member.participation = 'spectator'; member.request = 'pending';
    }
    member.connected = true; member.disconnectedAt=null;member.absent=false;room.revision += 1;
    this.refreshFlow(room);
  }

  disconnect(session: Session, socketId: string) {
    if (session.socketId !== socketId) return;
    session.socketId = '';
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    const member = room?.members.get(session.id);
    if (member && room) { if (room.selectedGameId !== 'bingo' && room.selectedGameId !== 'poker') this.withdraw(room, session.id); member.connected = false;member.disconnectedAt=this.now();member.absent=false; room.revision += 1; this.refreshFlow(room); }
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
      if (pausedActions.has(command.action) && session.roomCode && this.repository.get(session.roomCode)?.pausedAt != null) throw new RoomFailure('TABLE_PAUSED');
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
          this.repository.save({ id: randomUUID(), code, hostId: session.id,cohostId:null,blocked:new Map(), revision: 1, selectedGameId: gameId, maxPlayers: command.preferences?.maxPlayers??10, round: null, members: new Map([[session.id, member]]),settings:{...(command.preferences?.settings??BASIC_CONFIG)},npcs:new Map(),characterGold:{},match:null,turnKey:null,turnDeadline:null,discard:null,discardSettings:{...(command.preferences?.discardSettings??BASIC_DISCARD_CONFIG)}, ...(command.preferences?.pokerSettings ? {pokerSettings:{...command.preferences.pokerSettings}} : {}) });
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
          if (command.approve && room.poker && room.roster) this.queuePokerPlayer(room, member.id);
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
                delete room.bingoCardCounts?.[target.id];
                delete room.pokerFunds?.[target.id];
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
          if (room.poker && room.poker.phase !== 'result') endPoker(room.poker);
          this.applyPokerAdjustments(room, Object.keys(room.pokerAdjustments ?? {}));
          this.preserveGold(room);this.clearFlow(room);room.round=null;room.match=null;room.discard=null;room.bingo=null;room.poker=null;room.selectedGameId=command.gameId;this.syncClock(room);room.revision+=1;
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
            this.clearFlow(room);
            room.selectedGameId = command.gameId; room.round = null;room.match=null;room.discard=null;room.bingo=null;room.poker=null; room.revision += 1;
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
        case 'configure-poker':
        case 'fund-poker': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          this.requireEditable(room);
          if (room.selectedGameId !== 'poker') throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (command.action === 'configure-poker') {
            if (room.revision !== command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
            room.pokerSettings = { ...command.settings };
          } else {
            if (!room.npcs.has(command.playerId) && room.members.get(command.playerId)?.participation !== 'approved') {
              throw new RoomFailure('MEMBER_NOT_FOUND');
            }
            room.pokerFunds ??= {};
            room.pokerFunds[command.playerId] = command.amount;
          }
          room.revision++;
          break;
        }
        case 'pause-table': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if (!room.roster) throw new RoomFailure('ROUND_NOT_PLAYING');
          this.pauseTable(room, command.paused);
          break;
        }
        case 'poker-seat-next': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if (!room.poker || !room.roster || !this.validPlayer(room, command.playerId)) throw new RoomFailure('NOT_A_PLAYER');
          this.queuePokerPlayer(room, command.playerId);
          room.revision++;
          break;
        }
        case 'poker-adjust': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if (!room.poker || !this.validPlayer(room, command.playerId, false)) throw new RoomFailure('NOT_A_PLAYER');
          room.pokerAdjustments ??= {};
          const id = command.playerId;
          const credit = (room.pokerAdjustments[id] ?? 0) + command.delta;
          const available = this.pokerStack(room, id);
          if (available + credit < 0 || !Number.isSafeInteger(available + credit)) throw new RoomFailure('POKER_FUNDS');
          room.pokerAdjustments[id] = credit;
          if (!room.poker.players.some(seat => seat.id === id) || room.poker.phase === 'result') this.applyPokerAdjustments(room, [id]);
          room.revision++;
          break;
        }
        case 'poker-show': {
          const room = this.requireRoom(session);
          const state = room.poker;
          if (!state || command.handId !== state.handId) throw new RoomFailure('STALE_STATE');
          if (state.phase !== 'result') throw new RoomFailure('ROUND_IN_PROGRESS');
          const player = state.players.find(seat => seat.id === command.playerId);
          if (!player?.cards.length || !this.controlsPokerSeat(room, room.members.get(session.id), player)) throw new RoomFailure('NOT_A_PLAYER');
          if (!player.shown) {
            player.shown = true;
            room.revision++;
          }
          break;
        }
        case 'poker-action':
        case 'poker-next': {
          const room = this.requireRoom(session);
          const state = room.poker;
          if (!state || state.handId !== command.handId || state.revision !== command.expectedRevision) throw new RoomFailure('STALE_STATE');
          if (command.action === 'poker-next') {
            this.requireHost(room, session);
            if (state.phase !== 'result') throw new RoomFailure('ROUND_IN_PROGRESS');
            this.restartPoker(room);
            room.nextAt = null;
          } else {
            const seat = state.players.find(player => player.id === command.playerId);
            if (!seat || !this.controlsPokerSeat(room, room.members.get(session.id), seat)) throw new RoomFailure('NOT_A_PLAYER');
            if (state.actorId !== seat.id) throw new RoomFailure('NOT_YOUR_TURN');
            if (!actPoker(state, seat.id, command.move, this.now(), POKER_CHIP_COLLECTION_MS)) throw new RoomFailure('ILLEGAL_MOVE');
          }
          room.revision++;
          break;
        }
        case 'configure-bingo': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          this.requireEditable(room);
          if (room.selectedGameId !== 'bingo') throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (room.revision !== command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          room.bingoSettings = { ...command.settings };
          room.revision += 1;
          break;
        }
        case 'configure-bingo-cards': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          this.requireEditable(room);
          if (room.selectedGameId !== 'bingo') throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (room.revision !== command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          if (!room.npcs.has(command.playerId) && room.members.get(command.playerId)?.participation !== 'approved') {
            throw new RoomFailure('MEMBER_NOT_FOUND');
          }
          room.bingoCardCounts ??= {};
          if (command.count === null) delete room.bingoCardCounts[command.playerId];
          else room.bingoCardCounts[command.playerId] = command.count;
          room.revision += 1;
          break;
        }
        case 'configure-bingo-npc': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          this.requireEditable(room);
          if (room.selectedGameId !== 'bingo') throw new RoomFailure('GAME_NOT_AVAILABLE');
          if (room.revision !== command.expectedRoomRevision) throw new RoomFailure('STALE_STATE');
          if (!room.npcs.has(command.npcId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          room.bingoAutoNpcs ??= new Set();
          if (command.autoMark) room.bingoAutoNpcs.add(command.npcId);
          else room.bingoAutoNpcs.delete(command.npcId);
          room.revision += 1;
          break;
        }
        case 'bingo-control': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          const round = room.bingo;
          if (!round || round.phase === 'finished') throw new RoomFailure('ROUND_NOT_PLAYING');
          if (round.id !== command.roundId) throw new RoomFailure('STALE_STATE');
          const paused = command.move === 'pause';
          if (round.phase !== (paused ? 'drawing' : 'paused')) throw new RoomFailure('STALE_STATE');
          setBingoPaused(round, paused, this.now());
          room.revision += 1;
          break;
        }
        case 'bingo-mark':
        case 'bingo-claim': {
          const room = this.requireRoom(session);
          const round = room.bingo;
          if (!round || round.phase === 'finished') throw new RoomFailure('ROUND_NOT_PLAYING');
          if (round.id !== command.roundId) throw new RoomFailure('STALE_STATE');
          const actorId = command.playerId ?? session.id;
          const player = round.players.find(entry => entry.id === actorId);
          if (!player || !this.controlsBingoPlayer(room, room.members.get(session.id), player)) throw new RoomFailure('NOT_A_PLAYER');
          const ticket = round.tickets.get(actorId)?.find(entry => entry.id === command.ticketId);
          if (!ticket) throw new RoomFailure('NOT_A_PLAYER');
          const submitted = round.claimants.some(claim => claim.ticketId === ticket.id);
          if (command.action === 'bingo-mark') {
            if (player.kind === 'npc' && player.autoMark) throw new RoomFailure('BINGO_NPC_AUTOMATIC');
            if (submitted) throw new RoomFailure('BINGO_SUBMITTED');
            if (!markBingo(round, ticket, command.ball, command.marked)) throw new RoomFailure('BINGO_NOT_DRAWN');
          } else {
            if (round.prize !== command.prize) throw new RoomFailure('STALE_STATE');
            if (round.phase === 'paused') throw new RoomFailure('BINGO_PAUSED');
            if (submitted) break;
            if (!claimBingo(round, ticket, this.now())) throw new RoomFailure('BINGO_INCOMPLETE');
          }
          room.revision += 1;
          break;
        }
        case 'add-npc': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(room.npcs.size>=10) throw new RoomFailure('INVALID_ROSTER');
          const id=randomUUID();room.npcs.set(id,{id,nickname:command.nickname,controllerId:session.id});room.revision+=1;break;
        }
        case 'remove-npc': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(!room.npcs.delete(command.targetId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          delete room.bingoCardCounts?.[command.targetId];
          room.bingoAutoNpcs?.delete(command.targetId);
          this.withdraw(room,command.targetId);
          delete room.pokerFunds?.[command.targetId];
          delete room.characterGold[command.targetId];room.revision+=1;break;
        }
        case 'set-gold': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(!room.members.has(command.targetId)&&!room.npcs.has(command.targetId)) throw new RoomFailure('MEMBER_NOT_FOUND');
          room.characterGold[command.targetId]=command.gold;room.revision+=1;break;
        }
        case 'end-match': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if (room.poker) {
            endPoker(room.poker);
            this.clearFlow(room);
            room.revision++;
            break;
          }
          if (room.bingo) {
            if (room.bingo.phase === 'claiming') throw new RoomFailure('ROUND_IN_PROGRESS');
            if (room.bingo.phase === 'finished') throw new RoomFailure('MATCH_FINISHED');
            finishBingo(room.bingo, 'ended');
            this.clearFlow(room);
            room.revision += 1;
            break;
          }
          if(room.discard) {room.discard=endDiscard(room.discard);this.clearFlow(room);room.revision+=1;this.syncClock(room);break;}
          if(!room.match&&room.round) {room.round=null;this.clearFlow(room);room.revision+=1;break;}
          if(!room.match||room.match.phase!=='active') throw new RoomFailure('MATCH_FINISHED');
          room.match=endMatch(room.match);this.clearFlow(room);room.revision+=1;this.syncClock(room);break;
        }
        case 'skip-turn': case 'dealer-action': {
          const room=this.requireRoom(session);this.requireHost(room,session);
          if (room.poker && command.action === 'skip-turn') {
            if (room.poker.handId !== command.roundId || room.poker.revision !== command.expectedRevision) throw new RoomFailure('STALE_STATE');
            if (!skipPokerTurn(room.poker, this.now())) throw new RoomFailure('ROUND_NOT_PLAYING');
            room.revision++;
            break;
          }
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
          this.clearFlow(room);
          room.discard=null;
          room.bingo=null;
          room.poker=null;
          room.round = null;room.match=null;this.syncClock(room); room.revision += 1; break;
        }
        case 'start-round': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          this.startSelected(room, command.playerIds, command.expectedRoomRevision);
          room.roster ??= [...command.playerIds];
          if (!room.match && !room.discard && !room.poker) room.roster = [...command.playerIds];
          room.nextAt = null;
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
          delete room.bingoCardCounts?.[session.id];
          delete room.pokerFunds?.[session.id];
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
      for (const code of new Set([previousCode, session.roomCode])) {
        const room = code ? this.repository.get(code) : undefined;
        if (room) this.refreshFlow(room);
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
    if (room.bingo) withdrawBingo(room.bingo, id);
    if (room.poker) withdrawPoker(room.poker, id, this.clockNow(room));
    if (room.roster) room.roster = room.roster.filter(playerId => playerId !== id);
    if (room.pokerQueue) room.pokerQueue = room.pokerQueue.filter(playerId => playerId !== id);
    delete room.pokerAdjustments?.[id];
    if(room.discard?.phase==='active') {room.discard=withdrawDiscard(room.discard,id);this.syncClock(room);}
    if(room.match?.phase==='active') {room.match=withdrawMatch(room.match,id);this.syncClock(room);}
    if (room.round?.phase === 'playing' && room.round.players.some((player) => player.id === id && player.status !== 'withdrawn')) room.round = blackjack.act(room.round, id, 'withdraw');
  }
  private roundView(room:StoredRoom) {return room.match?publicMatchRound(room.match):room.round?blackjack.getPublicState(room.round):null;}
  private preserveGold(room:StoredRoom) {if(room.match) for(const p of room.match.players) if(room.members.has(p.id)||room.npcs.has(p.id)) room.characterGold[p.id]=p.gold; this.savePokerStacks(room);}
  private requireEditable(room:StoredRoom) {if (room.poker && room.poker.phase !== 'result') throw new RoomFailure('MATCH_IN_PROGRESS');if (room.bingo && room.bingo.phase !== 'finished') throw new RoomFailure('MATCH_IN_PROGRESS');if(room.match?.phase==='active'||room.discard?.phase==='active') throw new RoomFailure('MATCH_IN_PROGRESS');if(room.round?.phase==='playing') throw new RoomFailure('ROUND_IN_PROGRESS');}
  private discardSnapshot(room:StoredRoom) {return room.discard?{...this.discardModule.getPublicState(room.discard),turnDeadline:room.turnDeadline}:null;}
  private controlsPokerSeat(room: StoredRoom, member: Member | undefined, seat: Pick<PokerSeat, 'id' | 'kind' | 'withdrawn'>) {
    return Boolean(member?.connected && !seat.withdrawn && (seat.kind === 'npc'
      ? room.npcs.get(seat.id)?.controllerId === member.id
      : member.id === seat.id && member.participation === 'approved'));
  }
  private pokerDeck() { return shuffle(createDeck(), randomInt); }
  private startPoker(room: StoredRoom, ids: string[], revision: number) {
    if (room.revision !== revision) throw new RoomFailure('STALE_STATE');
    if (room.poker) throw new RoomFailure('ROUND_IN_PROGRESS');
    const settings = room.pokerSettings ?? BASIC_POKER_SETTINGS;
    if (ids.length < (settings.mode === 'table' ? 2 : 1) || ids.length > room.maxPlayers) throw new RoomFailure('INVALID_ROSTER');
    const entrants = ids.map(id => {
      const npc = room.npcs.get(id);
      const member = room.members.get(id);
      if (!npc && (!member?.connected || member.participation !== 'approved')) throw new RoomFailure('INVALID_ROSTER');
      const stack = this.pokerStack(room, id);
      if (stack < minimumPokerStack(settings)) throw new RoomFailure('POKER_FUNDS');
      return { id, nickname: npc?.nickname ?? member!.nickname, kind: npc ? 'npc' as const : 'human' as const, stack };
    });
    room.poker = createPoker(entrants, settings, this.pokerDeck(), this.now(), true);
    room.revision++;
  }
  private controlsBingoPlayer(room: StoredRoom, member: Member | undefined, player: BingoPlayer) {
    if (!member?.connected || player.withdrawn) return false;
    return player.kind === 'npc'
      ? room.npcs.get(player.id)?.controllerId === member.id
      : player.id === member.id && member.participation === 'approved';
  }
  private startBingo(room: StoredRoom, ids: string[], revision: number) {
    if (room.revision !== revision) throw new RoomFailure('STALE_STATE');
    if (room.bingo && room.bingo.phase !== 'finished') throw new RoomFailure('ROUND_IN_PROGRESS');
    if (!ids.length || ids.length > room.maxPlayers) throw new RoomFailure('INVALID_ROSTER');
    const settings = room.bingoSettings ?? BASIC_BINGO_SETTINGS;
    const players = ids.map((id): Omit<BingoPlayer, 'withdrawn'> => {
      const cardCount = room.bingoCardCounts?.[id] ?? settings.cardsPerPlayer;
      const npc = room.npcs.get(id);
      if (npc) return { id, nickname: npc.nickname, kind: 'npc', cardCount, autoMark: room.bingoAutoNpcs?.has(id) ?? false };
      const member = room.members.get(id);
      if (!member?.connected || member.participation !== 'approved') throw new RoomFailure('INVALID_ROSTER');
      return { id, nickname: member.nickname, kind: 'human', cardCount, autoMark: false };
    });
    room.bingo = createBingo(players, (room.bingo?.number ?? 0) + 1, settings, this.now());
    room.revision += 1;
  }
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

  private clockNow(room: StoredRoom) { return room.pausedAt ?? this.now(); }

  private clearFlow(room: StoredRoom) {
    delete room.roster;
    delete room.flowSample;
    delete room.pokerQueue;
    room.nextAt = null;
    room.pausedAt = null;
  }

  private pauseTable(room: StoredRoom, paused: boolean) {
    if (paused === (room.pausedAt != null)) return;
    if (paused) room.pausedAt = this.now();
    else {
      const elapsed = this.now() - room.pausedAt!;
      if (room.nextAt != null) room.nextAt += elapsed;
      if (room.turnDeadline != null) room.turnDeadline += elapsed;
      if (room.poker?.deadline != null) room.poker.deadline += elapsed;
      if (room.bingo?.deadline != null) room.bingo.deadline += elapsed;
      room.pausedAt = null;
    }
    room.revision++;
  }

  private validPlayer(room: StoredRoom, id: string, connected = true) {
    const member = room.members.get(id);
    return room.npcs.has(id) || member?.participation === 'approved' && (!connected || member.connected);
  }

  private queuePokerPlayer(room: StoredRoom, id: string) {
    room.pokerQueue ??= [];
    if (!room.roster?.includes(id) && !room.pokerQueue.includes(id)) room.pokerQueue.push(id);
  }

  private pokerStack(room: StoredRoom, id: string) {
    return room.poker?.players.find(seat => seat.id === id)?.stack ?? room.pokerFunds?.[id] ?? DEFAULT_POKER_PO;
  }

  private applyPokerAdjustments(room: StoredRoom, ids: string[]) {
    for (const id of ids) {
      const delta = room.pokerAdjustments?.[id];
      if (delta === undefined) continue;
      delete room.pokerAdjustments![id];
      if (!this.validPlayer(room, id, false)) continue;
      const amount = Math.max(0, this.pokerStack(room, id) + delta);
      room.pokerFunds ??= {};
      room.pokerFunds[id] = amount;
      const seat = room.poker?.players.find(player => player.id === id);
      if (seat) seat.stack = amount;
    }
  }

  private savePokerStacks(room: StoredRoom) {
    if (!room.poker) return;
    room.pokerFunds ??= {};
    for (const seat of room.poker.players) {
      if (room.members.has(seat.id) || room.npcs.has(seat.id)) room.pokerFunds[seat.id] = seat.stack;
    }
  }

  private pokerRoster(room: StoredRoom) {
    const settings = room.poker?.settings ?? BASIC_POKER_SETTINGS;
    const candidates = [...new Set([...(room.roster ?? []), ...(room.pokerQueue ?? [])])];
    return candidates.filter(id => this.validPlayer(room, id) && this.pokerStack(room, id) >= minimumPokerStack(settings)).slice(0, room.maxPlayers);
  }

  private restartPoker(room: StoredRoom) {
    const state = room.poker!;
    const ids = this.pokerRoster(room);
    if (state.endReason === 'manual') throw new RoomFailure('MATCH_FINISHED');
    if (ids.length < (state.settings.mode === 'table' ? 2 : 1)) throw new RoomFailure('POKER_FUNDS');
    this.savePokerStacks(room);
    const entrants: PokerEntrant[] = ids.map(id => {
      const npc = room.npcs.get(id);
      return { id, stack: this.pokerStack(room, id), nickname: npc?.nickname ?? room.members.get(id)!.nickname, kind: npc ? 'npc' : 'human' };
    });
    room.roster = [...new Set([...(room.roster ?? []), ...ids])];
    room.pokerQueue = (room.pokerQueue ?? []).filter(id => !ids.includes(id));
    seatPokerPlayers(state, entrants);
    if (state.endReason === 'limit') state.number = 0;
    nextPokerHand(state, this.pokerDeck(), this.now(), true);
  }

  private betweenGames(room: StoredRoom) {
    if (!room.roster) return false;
    if (room.poker) return room.poker.phase === 'result' && room.poker.endReason !== 'manual';
    if (room.bingo) return room.bingo.phase === 'finished';
    if (room.discard) return room.discard.round.phase === 'finished';
    return (room.match?.round ?? room.round)?.phase === 'finished';
  }

  private nextRoster(room: StoredRoom) {
    if (room.poker) return this.pokerRoster(room);
    if (room.match?.phase === 'active') return room.match.players
      .filter(player => !player.withdrawn && !player.eliminated && (room.match!.config.scoring !== 'gold' || player.gold >= room.match!.config.stake)).map(player => player.id);
    const eligible = (room.roster ?? []).filter(id => this.validPlayer(room, id)).slice(0, room.maxPlayers);
    if (room.selectedGameId !== 'twenty-one' || room.settings.scoring !== 'gold') return eligible;
    return eligible.filter(id => {
      const gold = room.match?.players.find(player => player.id === id)?.gold ?? room.characterGold[id] ?? 0;
      return gold >= room.settings.stake;
    });
  }

  private refreshFlow(room: StoredRoom) {
    if (room.poker?.phase === 'result') this.applyPokerAdjustments(room, Object.keys(room.pokerAdjustments ?? {}));
    const minimum = room.poker ? (room.poker.settings.mode === 'table' ? 2 : 1)
      : room.selectedGameId === 'discard' || room.selectedGameId === 'twenty-one' && room.settings.mode === 'competitive' ? 2 : 1;
    const ready = this.betweenGames(room) && this.nextRoster(room).length >= minimum;
    const nextAt = ready ? room.nextAt ?? this.clockNow(room) + nextRoundMs : null;
    if (nextAt !== (room.nextAt ?? null)) {
      room.nextAt = nextAt;
      room.revision++;
    }
  }

  private restartTable(room: StoredRoom) {
    const ids = this.nextRoster(room);
    room.nextAt = null;
    if (room.poker) {
      this.restartPoker(room);
      room.revision++;
      return;
    }
    if (room.discard?.phase === 'finished') room.discard = null;
    if (room.match?.phase === 'finished') {
      this.preserveGold(room);
      room.match = null;
    }
    this.startSelected(room, ids, room.revision);
  }

  private startSelected(room: StoredRoom, ids: string[], revision: number) {
    if (room.selectedGameId === 'poker') this.startPoker(room, ids, revision);
    else if (room.selectedGameId === 'bingo') this.startBingo(room, ids, revision);
    else if (room.selectedGameId === 'discard') this.startDiscard(room, ids, revision);
    else this.startTwentyOne(room, ids, revision);
  }

  private startTwentyOne(room: StoredRoom, ids: string[], revision: number) {
    if (room.revision !== revision) throw new RoomFailure('STALE_STATE');
    if (room.match) {
      if (room.match.phase !== 'active') throw new RoomFailure('MATCH_FINISHED');
      if (room.match.round.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
      const allowed = this.nextRoster(room);
      if (ids.length !== allowed.length || ids.some(id => !allowed.includes(id))) throw new RoomFailure('INVALID_ROSTER');
      room.match = nextMatchRound(room.match, randomUUID(), this.deckFactory());
    } else {
      if (room.round?.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
      if (room.selectedGameId !== 'twenty-one') throw new RoomFailure('GAME_NOT_AVAILABLE');
      if (ids.length > room.maxPlayers || ids.some(id => !this.validPlayer(room, id))) throw new RoomFailure('INVALID_ROSTER');
      const advanced = ids.some(id => room.npcs.has(id)) || room.npcs.size > 0 || JSON.stringify(room.settings) !== JSON.stringify(BASIC_CONFIG);
      if (advanced) {
        const roster = ids.map(id => {
          const npc = room.npcs.get(id);
          const member = room.members.get(id);
          if (room.settings.scoring === 'gold' && room.characterGold[id] === undefined) throw new RoomFailure('GOLD_REQUIRED');
          return { id, nickname: npc?.nickname ?? member!.nickname, kind: npc ? 'npc' as const : 'human' as const, controllerId: npc?.controllerId ?? id, gold: room.characterGold[id] ?? 0 };
        });
        room.match = createMatch(randomUUID(), room.settings, roster, randomUUID(), this.deckFactory());
        room.round = null;
      } else {
        const roster = [...room.members.values()].filter(member => ids.includes(member.id));
        room.round = blackjack.create({ id: randomUUID(), number: (room.round?.number ?? 0) + 1, deck: this.deckFactory() }, roster.map(({ id, nickname }) => ({ id, nickname })));
      }
    }
    room.revision++;
    this.syncClock(room);
  }

  private requireRoundRevision(room:StoredRoom,id:string,revision:number) {if(!room.match||room.match.round.id!==id||room.match.round.revision!==revision) throw new RoomFailure('STALE_STATE');}
  private syncClock(room:StoredRoom) {
    if(room.discard) {
      const state=room.discard;const r=state.round;const key=state.phase==='active'&&r.phase==='playing'&&state.config.turnSeconds>0?`discard:${r.id}:${r.turn}`:null;
      if(key!==room.turnKey||key===null) {room.turnKey=key;room.turnDeadline=key?this.clockNow(room)+state.config.turnSeconds*1000:null;}return;
    }
    const match=room.match;const r=match?.round;
    const key=match?.phase==='active'&&r?.phase==='playing'&&match.config.turnSeconds>0?`${r.id}:${r.stage}:${r.currentPlayerId}:${r.currentHandIndex}:${r.turn}`:null;
    if(key!==room.turnKey||key===null) {room.turnKey=key;room.turnDeadline=key?this.clockNow(room)+match!.config.turnSeconds*1000:null;}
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
    if (room.pausedAt == null && room.nextAt != null) deadlines.push({at: room.nextAt, key: 'next:' + room.nextAt});
    if (room.pausedAt == null && room.poker?.deadline != null) {
      deadlines.push({ at: room.poker.deadline, key: 'poker:' + room.poker.handId + ':' + room.poker.revision });
    }
    if (room.pausedAt == null && room.bingo?.deadline != null) {
      const { id, phase, deadline, drawn } = room.bingo;
      deadlines.push({ at: deadline, key: 'bingo:' + id + ':' + phase + ':' + drawn.length + ':' + deadline });
    }
    if(room.pausedAt == null && room.turnDeadline!==null) deadlines.push({at:room.turnDeadline,key:room.turnKey!});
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
    if (room.pausedAt != null) return changed;
    if (room.nextAt != null && this.now() >= room.nextAt) {
      this.restartTable(room);
      this.refreshFlow(room);
      return true;
    }
    if (room.poker?.deadline != null && this.now() >= room.poker.deadline && advancePoker(room.poker, this.now())) {
      room.revision++;
      changed = true;
    }
    if (room.bingo?.deadline != null && this.now() >= room.bingo.deadline) {
      advanceBingo(room.bingo, this.now());
      room.revision += 1;
      changed = true;
    }
    if(room.turnDeadline!==null&&this.now()>=room.turnDeadline) {
      if(room.discard?.phase==='active'&&room.discard.round.phase==='playing') room.discard=forceDiscardTurn(room.discard,randomInt);
      else if(room.match?.phase==='active'&&room.match.round.phase==='playing') room.match=expireMatchTurn(room.match);
      room.revision+=1;room.turnKey=null;this.syncClock(room);changed=true;
    }
    if (changed) this.refreshFlow(room);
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


