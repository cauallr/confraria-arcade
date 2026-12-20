import {createParallelPool,createCup,playCup,ongoing,withdrawCup,advanceCup} from './pool-cup.ts';
import type {Arena,PoolTableSetup} from '@confrade/shared';
import {AvatarStore} from '../avatars.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { shuffle } from '@confrade/game-core';
import { blackjack, BlackjackError, createDeck } from '@confrade/game-21';
import { controlledMatchHands, createMatch, endMatch, expireMatchTurn, legalMoves, MatchError, moveDealer, moveMatch, nextMatchRound, publicMatch, publicMatchRound, withdrawMatch } from '@confrade/game-21';
import { BASIC_BINGO_SETTINGS, BASIC_CONFIG, BASIC_DISCARD_CONFIG, BASIC_POKER_SETTINGS, DEFAULT_POKER_PO, DEFAULT_TABLE_PO, getCatalogGame, minimumPokerStack, POKER_CHIP_COLLECTION_MS, ROOM_CAPACITY } from '@confrade/shared';
import {createDiscardModule,createRuneDeck,DiscardError,endDiscard,forceDiscardTurn,nextDiscardRound,withdrawDiscard} from '@confrade/game-uno';
import type { ArcadeSeat, BingoPlayer, Card, GameId, GameView, Member, Room, RoomCommand, RoomErrorCode, RoomResponse,DiscardConfig,RuneCard, PokerSeat, TableMessage, TableMessageInput } from '@confrade/shared';
import { advanceBingo, claimBingo, copyBingoTicket, createBingo, finishBingo, markBingo, publicBingo, setBingoPaused, withdrawBingo } from './bingo.ts';
import { actPoker, advancePoker, createPoker, endPoker, nextPokerHand, pokerActions, publicPoker, seatPokerPlayers, skipPokerTurn, withdrawPoker } from './poker.ts';
import { privatePokerCombination } from './poker-ranking.ts';
import type { PokerEntrant } from './poker.ts';
import type { RoomRepository, StoredRoom } from './repository.ts';
import type { MemorySessionStore, Session } from '../sessions/store.ts';
import { advanceArmDuel, cancelArmDuel, createArmDuel, inputArm, publicArmDuel, withdrawArmDuel } from './arm-wrestling.ts';
import { advanceHorseRace, cancelHorseRace, createHorseRace, horsePayout, publicHorseRace, startHorseRace } from './horse-racing.ts';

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
const pausedActions = new Set<RoomCommand['action']>(['game-action', 'game-intent', 'discard-action', 'poker-action', 'poker-next', 'start-round', 'skip-turn', 'dealer-action', 'bingo-claim', 'bingo-mark', 'bingo-control', 'horse-bet', 'horse-start', 'arm-input','arena']);
const resumeGames = new Set<GameId>(['bingo', 'poker', 'horse-racing', 'arm-wrestling','truco','pool']);

export class RoomService {
  private readonly avatars:AvatarStore;
  private readonly reconnectGrace:boolean;
  avatar(id:string){return this.avatars.get(id);}
  private readonly repository: RoomRepository;
  private readonly sessions: MemorySessionStore;
  private readonly codeGenerator: () => string;
  private readonly audit: (event: RoomAudit) => void;
  private readonly deckFactory: () => Card[];
  private readonly now:()=>number;
  private readonly maxRooms:number;
  private readonly discardModule=createDiscardModule(randomInt);
  private readonly discardDeckFactory:(players:number,settings:DiscardConfig)=>RuneCard[];
  constructor(repository: RoomRepository, sessions: MemorySessionStore, options: { avatars?:AvatarStore;reconnectGrace?:boolean;maxRooms?:number;codeGenerator?: () => string; audit?: (event: RoomAudit) => void; deckFactory?: () => Card[]; now?:()=>number;discardDeckFactory?:(players:number,settings:DiscardConfig)=>RuneCard[] } = {}) {
    this.avatars = options.avatars ?? new AvatarStore();
    this.reconnectGrace = options.reconnectGrace ?? false;
    this.repository = repository; this.sessions = sessions;
    this.codeGenerator = options.codeGenerator ?? generateRoomCode;
    this.audit = options.audit ?? (() => {});
    this.deckFactory = options.deckFactory ?? (() => shuffle(createDeck(), randomInt));
    this.now=options.now??Date.now;this.maxRooms=options.maxRooms??250;
    this.discardDeckFactory=options.discardDeckFactory??((_players,settings)=>shuffle(createRuneDeck(settings),randomInt));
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
      pokerQueue: [...(room.seatQueue ?? [])],
      pokerIncoming: room.poker ? this.pokerRoster(room).filter(id => room.seatQueue?.includes(id)) : [],
      pokerAdjustments: { ...room.pokerAdjustments },
    } : {};
    if (room.roster && room.flowSample?.revision !== room.revision) room.flowSample = {revision: room.revision, serverTime: this.now()};
    const flow = room.roster ? {
      serverTime: room.flowSample!.serverTime,
      nextAt: room.nextAt ?? null,
      pausedAt: room.pausedAt ?? null,
      waiting: this.betweenGames(room) && room.nextAt == null,
    } : undefined;
    const table = {
      ...(room.tableSettings?{tableSettings:room.tableSettings}:{}),
      ...(room.tableSettings||room.pokerFunds?{po:{...room.pokerFunds}}:{}),
    };
    const tablePot=room.tablePot?{amount:room.tablePot.amount,settled:room.tablePot.settled,winners:room.tablePot.winners}:undefined;
    const queued=room.seatQueue??[];
    const seating=queued.length?{seatQueue:[...queued],seatIncoming:this.nextRoster(room).filter(id=>queued.includes(id))}:{};
    const arcade = { ...(room.poolSize!==undefined?{poolSize:room.poolSize}:{}),...(room.poolCup?{poolCup:structuredClone(room.poolCup)}:{}), ...(room.arena?{arena:structuredClone(room.arena.a)}:{}), ...(room.horseRace ? { horseRace: publicHorseRace(room.horseRace) } : {}),
      ...(room.armDuel ? { armDuel: publicArmDuel(room.armDuel) } : {}) };
    return { ...table,...seating,...arcade,...(tablePot?{tablePot}:{}),...(room.decisionAt!=null?{decisionAt:room.decisionAt}:{}),...(room.openingMoveAt!=null?{openingMoves:true}:{}),...(flow ? {flow} : {}), id: room.id, code: room.code, hostId: room.hostId, cohostId:room.cohostId, revision: room.revision, selectedGameId: room.selectedGameId, maxPlayers: room.maxPlayers, round:this.roundView(room), settings:{...room.settings},npcs:[...room.npcs.values()].map(p=>({...p})),characterGold:{...room.characterGold},match:room.match?publicMatch(room.match,room.turnDeadline):null,discardSettings:{...room.discardSettings},discard:this.discardSnapshot(room), ...bingo, ...poker, capacity: ROOM_CAPACITY, members: [...room.members.values()].map(({ id, nickname, fullName, connected, participation, request, joinedAt,disconnectedAt,absent,avatarId }) => ({ id, nickname, ...(fullName?{fullName}:{}), connected, participation, request, joinedAt,disconnectedAt,absent,avatarId })) };
  }

  gameView(session: Session): GameView | null {
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    if (!room) return null;
    const member = room.members.get(session.id);
    const administration=session.id===room.hostId?{blocked:[...room.blocked.values()].map(p=>({...p}))}:undefined;
    if(room.arena){
      const actor=this.arenaActor(room,session.id);
      return {roomId:room.id,roomRevision:room.revision,round:null,hand:null,arenaCards:handFor(room.arena,actor),
        partnerCards:actor===session.id?partnerHand(room.arena,session.id):[],...(administration?{administration}:{})};
    }
    if (room.poker) {
      const state = room.poker;
      const hands = state.players.filter(player => player.cards.length && this.controlsPokerSeat(room, member, player))
        .map(player => {
          const combination=privatePokerCombination(player.cards,state.board);
          return {playerId:player.id,cards:[...player.cards],actions:room.pausedAt==null?pokerActions(state,player):null,
            handName:player.handName,...(combination?{combination}:{})};
        });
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
      const intents=room.decisions?Object.fromEntries(hands.flatMap(p=>{const move=room.decisions?.get(p.playerId);return move?[[p.playerId,move]]:[];})):undefined;
      return {...(administration?{administration}:{}),...(intents?{intents}:{}),roomId:room.id,roomRevision:room.revision,round:this.roundView(room),hand:hands.find(p=>p.playerId===session.id)?.hands[room.match.round.currentPlayerId===session.id?room.match.round.currentHandIndex:0]?.view??null,controlledHands:hands};
    }
    return { ...(administration?{administration}:{}),roomId: room.id,roomRevision:room.revision, round: this.roundView(room), hand: room.round && member?.participation === 'approved' && member.connected ? blackjack.getPrivateState(room.round, session.id) : null };
  }

  restore(session: Session) {
    if(session.roomCode) this.settlePresence(this.repository.get(session.roomCode));
    const room = session.roomCode ? this.repository.get(session.roomCode) : undefined;
    const member = room?.members.get(session.id);
    if (!room || !member) { session.roomCode = null; return; }
    if ((!this.reconnectGrace || member.absent) && !member.connected && member.id !== room.hostId && !(room.selectedGameId && resumeGames.has(room.selectedGameId))) {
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
    if (member && room) { if (!this.reconnectGrace && !(room.selectedGameId && resumeGames.has(room.selectedGameId)) && !room.seatQueue?.includes(session.id)) this.withdraw(room, session.id); member.connected = false;member.disconnectedAt=this.now();member.absent=false; room.revision += 1; this.refreshFlow(room); }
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
          const member = this.member(session, command.nickname, true,command.avatarData,command.fullName);
          this.repository.save({ id: randomUUID(), code, hostId: session.id,cohostId:null,blocked:new Map(), revision: 1, selectedGameId: gameId, ...(gameId==='pool'?{poolSize:3 as const}:{}), maxPlayers: command.preferences?.maxPlayers??10, round: null, members: new Map([[session.id, member]]),settings:{...(command.preferences?.settings??BASIC_CONFIG)},npcs:new Map(),characterGold:{},match:null,turnKey:null,turnDeadline:null,discard:null,discardSettings:{...(command.preferences?.discardSettings??BASIC_DISCARD_CONFIG)}, ...(command.preferences?.pokerSettings ? {pokerSettings:{...command.preferences.pokerSettings}} : {}), ...(command.preferences?.tableSettings?{tableSettings:structuredClone(command.preferences.tableSettings)}:{}) });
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
            room.members.set(session.id, this.member(session, command.nickname, false,command.avatarData,command.fullName));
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
          if (command.approve && room.roster) this.queuePlayer(room, member.id);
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
          this.preserveGold(room);this.clearFlow(room);room.round=null;room.match=null;room.discard=null;room.bingo=null;room.poker=null;room.horseRace=null;room.armDuel=null;if(command.gameId==='pool')room.poolSize=3;else delete room.poolSize;delete room.poolCup;delete room.arena;room.selectedGameId=command.gameId;this.syncClock(room);room.revision+=1;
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
            if(command.gameId==='pool')room.poolSize=3;else delete room.poolSize;room.selectedGameId = command.gameId; room.round = null;room.match=null;room.discard=null;room.bingo=null;room.poker=null;room.horseRace=null;room.armDuel=null;delete room.poolCup;delete room.arena; room.revision += 1;
            this.audit({ action: 'select-game', roomId: room.id, actorId: session.id, gameId: command.gameId });
          }
          break;
        }
        case 'configure-shared-table':
        case 'fund-table': {
          const room=this.requireRoom(session);this.requireHost(room,session);this.requireEditable(room);
          if(command.action==='configure-shared-table') room.tableSettings=structuredClone(command.settings);
          else {
            if(!this.validPlayer(room,command.playerId,false)) throw new RoomFailure('NOT_A_PLAYER');
            room.pokerFunds??={};room.pokerFunds[command.playerId]=command.amount;
          }
          room.revision++;
          break;
        }
        case 'configure-pool': {
          const room=this.requireRoom(session);
          this.requireHost(room,session);this.requireEditable(room);
          if(room.selectedGameId!=='pool'||room.poolCup||room.arena)throw new RoomFailure('ILLEGAL_MOVE');
          room.poolSize=command.size;room.revision++;break;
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
        case 'seat-next':
        case 'poker-seat-next': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          if (!room.roster || command.action==='poker-seat-next'&&!room.poker) throw new RoomFailure('ROUND_NOT_PLAYING');
          const member=room.members.get(command.playerId);
          if(!member?.connected) throw new RoomFailure('MEMBER_NOT_FOUND');
          if(member.participation!=='approved') {
            member.participation='approved';
            member.request='approved';
            this.audit({action:'approve',roomId:room.id,actorId:session.id,targetId:member.id});
          }
          this.queuePlayer(room, command.playerId);
          room.revision++;
          break;
        }
        case 'adjust-table-po':
        case 'poker-adjust': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          const id = command.playerId;
          if (!this.validPlayer(room, id, false) || (command.action === 'poker-adjust' && !room.poker)) {
            throw new RoomFailure('NOT_A_PLAYER');
          }
          const poker = room.poker;
          if (poker && (this.usesPokerWallet(room) || command.action === 'poker-adjust')) {
            const credit = (room.pokerAdjustments?.[id] ?? 0) + command.delta;
            const balance = this.pokerStack(room, id) + credit;
            if (balance < 0 || !Number.isSafeInteger(balance)) throw new RoomFailure('POKER_FUNDS');
            room.pokerAdjustments ??= {};
            room.pokerAdjustments[id] = credit;
            if (poker.phase === 'result' || !poker.players.some(seat => seat.id === id)) {
              this.applyPokerAdjustments(room, [id]);
            }
          } else {
            const balance = this.poBalance(room, id) + command.delta;
            const pendingBet = room.horseRace?.bets.find(bet => bet.playerId === id && bet.returned === null);
            const possiblePayout = pendingBet ? horsePayout(pendingBet.horse, pendingBet.amount) : 0;
            if (balance < 0 || !Number.isSafeInteger(balance + possiblePayout)) throw new RoomFailure('POKER_FUNDS');
            room.pokerFunds ??= {};
            room.pokerFunds[id] = balance;
          }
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
        case 'horse-bet':
        case 'horse-start': {
          const room = this.requireRoom(session);
          const race = room.horseRace;
          if (!race || race.id !== command.roundId) throw new RoomFailure('STALE_STATE');
          if (race.phase !== 'betting' || race.deadline! <= this.now()) throw new RoomFailure('ROUND_NOT_PLAYING');
          if (command.action === 'horse-start') {
            this.requireHost(room, session);
            if (!race.bets.length) throw new RoomFailure('ILLEGAL_MOVE');
            startHorseRace(race, this.now());
          } else {
            const seat = race.players.find(player => player.id === command.playerId);
            if (!seat || !this.controlsArcadeSeat(room, session, seat)) throw new RoomFailure('NOT_A_PLAYER');
            const previous=race.bets.find(bet=>bet.playerId===seat.id&&bet.horse===command.horse);
            const balance = this.poBalance(room, seat.id) - command.amount;
            const possiblePayout = horsePayout(command.horse, command.amount);
            if (balance < 0 || !Number.isSafeInteger(balance + possiblePayout)) throw new RoomFailure('WAGER_FUNDS');
            room.pokerFunds ??= {};
            room.pokerFunds[seat.id] = balance;
            if(previous)previous.amount+=command.amount;
            else race.bets.push({ playerId: seat.id, horse: command.horse, amount: command.amount, returned: null });
          }
          room.revision++;
          break;
        }
        case 'arena': {
          const room=this.requireRoom(session);
          if(room.poolCup){
            const table=room.poolCup.tables.find(a=>a.id===command.roundId);
            if(!table)throw new RoomFailure('STALE_STATE');
            if(!playCup(room.poolCup,table,this.arenaActor(room,session.id,table),command.rev,command.move,this.now()))throw new RoomFailure('ILLEGAL_MOVE');
            room.revision++;break;
          }
          if(!room.arena||room.arena.a.id!==command.roundId)throw new RoomFailure('STALE_STATE');
          if(!moveArena(room.arena,this.arenaActor(room,session.id),command.rev,command.move,this.now()))throw new RoomFailure('ILLEGAL_MOVE');
          room.revision++;break;
        }
        case 'arm-input': {
          const room = this.requireRoom(session);
          const duel = room.armDuel;
          if (!duel || duel.id !== command.roundId || duel.beat !== command.beat) throw new RoomFailure('STALE_STATE');
          const index = duel.players[0].id === command.playerId ? 0 : 1;
          const seat = duel.players[index];
          if (seat.id !== command.playerId || !this.controlsArcadeSeat(room, session, seat)) throw new RoomFailure('NOT_A_PLAYER');
          const now = this.now();
          if (!inputArm(duel, index, command.move, now)) throw new RoomFailure('ILLEGAL_MOVE');
          if (duel.players.every((player, side) => player.id === duel.botId || duel.attempts[side]!.score !== null)) advanceArmDuel(duel, now);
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
          if(room.npcs.size>=(room.poolSize===12||room.poolSize===3?12:10)) throw new RoomFailure('INVALID_ROSTER');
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
          if(room.poolCup){
            if(!ongoing(room.poolCup))throw new RoomFailure('ROUND_NOT_PLAYING');
            this.clearFlow(room);room.revision++;break;
          }
          if(room.arena){this.clearFlow(room);room.arena.a.note='Partida encerrada';room.revision++;break;}
          if (room.poker) {
            endPoker(room.poker);
            this.clearFlow(room);
            room.revision++;
            break;
          }
          const arcade = room.horseRace ?? room.armDuel;
          if (arcade) {
            if (arcade.phase === 'finished' && arcade.deadline === null) throw new RoomFailure('MATCH_FINISHED');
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
          if(room.decisionAt!=null||room.openingMoveAt!=null) throw new RoomFailure('ILLEGAL_MOVE');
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
          room.horseRace=null;
          room.armDuel=null;delete room.poolCup;delete room.arena;
          room.round = null;room.match=null;this.syncClock(room); room.revision += 1; break;
        }
        case 'start-round': {
          const room = this.requireRoom(session);
          this.requireHost(room, session);
          const selected=this.canSeatBetweenRounds(room)&&room.match?.round.phase==='finished' ? this.nextRoster(room) : command.playerIds;
          const ids=this.orderSeats(room,selected);
          this.startSelected(room,ids,command.expectedRoomRevision,command.gallop,command.variant,command.poolTables);
          this.rememberSeated(room,ids);
          if (!room.match && !room.discard && !room.poker) room.roster = ids;
          room.nextAt = null;
          break;
        }
        case 'game-intent':
        case 'game-show': {
          const room=this.requireRoom(session);
          const state=room.match;
          if(!state||state.round.id!==command.roundId) throw new RoomFailure('STALE_STATE');
          const owner=state.players.find(p=>p.id===command.playerId&&!p.withdrawn);
          const cards=state.round.players.find(p=>p.id===command.playerId)?.hands;
          if(owner?.controllerId!==session.id||!cards) throw new RoomFailure('NOT_A_PLAYER');
          if(command.action==='game-show') {
            if(state.config.bustVisibility!=='optional'||!cards.some(hand=>hand.status==='bust')) throw new RoomFailure('ILLEGAL_MOVE');
            room.shownHands??=new Set();room.shownHands.add(command.playerId);
          } else {
            if(room.decisionAt==null||state.round.phase!=='playing') throw new RoomFailure('ROUND_NOT_PLAYING');
            room.decisions??=new Map();room.decisions.set(command.playerId,command.move);
          }
          room.revision++;
          break;
        }
        case 'game-action': {
          const room = this.requireRoom(session);
          if(room.decisionAt!=null||room.openingMoveAt!=null) throw new RoomFailure('ILLEGAL_MOVE');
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
    const bettor = room.horseRace?.players.find(seat => seat.id === id);
    if (bettor) bettor.withdrawn = true;
    if(room.poolCup)withdrawCup(room.poolCup,id,this.clockNow(room));
    if(room.arena&&!room.arena.a.finished&&room.arena.a.players.some(p=>p.id===id)){
      const a=room.arena.a;a.finished=true;a.deadline=null;a.note='Partida encerrada por saída';
      if(a.game!=='gallop')a.winners=a.players.flatMap((_,i)=>i%2!==a.players.findIndex(p=>p.id===id)%2?[i]:[]);
    }
    if (room.armDuel) withdrawArmDuel(room.armDuel, id, this.clockNow(room));
    if (room.bingo) withdrawBingo(room.bingo, id);
    if (room.poker) withdrawPoker(room.poker, id, this.clockNow(room));
    if (room.roster) room.roster = room.roster.filter(playerId => playerId !== id);
    if (room.seatQueue) room.seatQueue = room.seatQueue.filter(playerId => playerId !== id);
    delete room.pokerAdjustments?.[id];
    if(room.discard?.phase==='active') {room.discard=withdrawDiscard(room.discard,id);this.syncClock(room);}
    if(room.match?.phase==='active') {room.match=withdrawMatch(room.match,id);this.syncClock(room);}
    if (room.round?.phase === 'playing' && room.round.players.some((player) => player.id === id && player.status !== 'withdrawn')) room.round = blackjack.act(room.round, id, 'withdraw');
  }
  private roundView(room:StoredRoom) {return room.match?publicMatchRound(room.match,room.shownHands):room.round?blackjack.getPublicState(room.round):null;}
  private preserveGold(room:StoredRoom) {if(room.match) for(const p of room.match.players) if(room.members.has(p.id)||room.npcs.has(p.id)) room.characterGold[p.id]=p.gold; this.savePokerStacks(room);}
  private requireEditable(room:StoredRoom) {if(room.poolCup&&ongoing(room.poolCup))throw new RoomFailure('MATCH_IN_PROGRESS');if(room.arena&&!room.arena.a.finished)throw new RoomFailure('MATCH_IN_PROGRESS');const arcade=room.horseRace??room.armDuel;if(arcade&&(arcade.phase!=='finished'||arcade.deadline!==null)) throw new RoomFailure('MATCH_IN_PROGRESS');if (room.poker && room.poker.phase !== 'result') throw new RoomFailure('MATCH_IN_PROGRESS');if (room.bingo && room.bingo.phase !== 'finished') throw new RoomFailure('MATCH_IN_PROGRESS');if(room.match?.phase==='active'||room.discard?.phase==='active') throw new RoomFailure('MATCH_IN_PROGRESS');if(room.round?.phase==='playing') throw new RoomFailure('ROUND_IN_PROGRESS');}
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
    const settings = this.effectivePokerSettings(room);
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
  private controlsArcadeSeat(room: StoredRoom, session: Session, seat: ArcadeSeat) {
    if (!room.members.get(session.id)?.connected || seat.withdrawn) return false;
    return seat.kind === 'npc'
      ? room.npcs.get(seat.id)?.controllerId === session.id
      : seat.id === session.id && this.validPlayer(room, seat.id);
  }

  private startArcade(room: StoredRoom, game: 'horse-racing' | 'arm-wrestling', ids: string[], revision: number) {
    if (room.revision !== revision) throw new RoomFailure('STALE_STATE');
    this.requireEditable(room);
    const limit = Math.min(room.maxPlayers, getCatalogGame(game).maxPlayers);
    if (!ids.length || ids.length > limit || new Set(ids).size !== ids.length || !ids.every(id => this.validPlayer(room, id))) {
      throw new RoomFailure('INVALID_ROSTER');
    }
    const players: ArcadeSeat[] = ids.map(id => {
      const npc = room.npcs.get(id);
      return { id, nickname: npc?.nickname ?? room.members.get(id)!.nickname, kind: npc ? 'npc' : 'human', withdrawn: false };
    });
    if (game === 'horse-racing') {
      room.horseRace = createHorseRace(players, (room.horseRace?.number ?? room.horseHistory?.at(-1)?.number ?? 0) + 1,
        this.now(), room.horseHistory);
    } else {
      room.armDuel = createArmDuel(players, (room.armDuel?.number ?? 0) + 1, this.now());
      this.openTablePot(room,ids);
    }
    room.revision++;
  }

  private settleHorseBets(room: StoredRoom) {
    const race = room.horseRace;
    if (race?.phase !== 'finished') return;
    room.horseHistory = race.history;
    for (const bet of race.bets) {
      if (bet.returned !== null) continue;
      const payout = race.cancelled ? bet.amount : race.order[0] === bet.horse
        ? horsePayout(bet.horse, bet.amount) : 0;
      bet.returned = payout;
      if (payout && (room.members.has(bet.playerId) || room.npcs.has(bet.playerId))) {
        room.pokerFunds ??= {};
        room.pokerFunds[bet.playerId] = this.poBalance(room, bet.playerId) + payout;
      }
    }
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
      room.discard=nextDiscardRound(room.discard,randomUUID(),this.discardDeckFactory(allowed.length,room.discard.config));
    } else {
      if(ids.length<2||ids.length>room.maxPlayers) throw new RoomFailure('INVALID_ROSTER');
      const roster=ids.map(id=>{const npc=room.npcs.get(id);const member=room.members.get(id);if(!npc&&(!member?.connected||member.participation!=='approved')) throw new RoomFailure('INVALID_ROSTER');return {id,nickname:npc?.nickname??member!.nickname,kind:npc?'npc' as const:'human' as const,controllerId:npc?.controllerId??id};});
      room.discard=this.discardModule.create({id:randomUUID(),roundId:randomUUID(),settings:room.discardSettings,deck:this.discardDeckFactory(roster.length,room.discardSettings)},roster);
      room.round=null;room.match=null;
    }
    room.revision+=1;this.syncClock(room);
  }

  private clockNow(room: StoredRoom) { return room.pausedAt ?? this.now(); }

  private clearFlow(room: StoredRoom) {
    if(room.poolCup&&ongoing(room.poolCup)){
      room.poolCup.stage='cancelled';room.poolCup.advanceAt=null;
      for(const a of room.poolCup.tables){a.finished=true;a.ready=0;a.shot=null;}
    }
    if(room.arena){room.arena.a.finished=true;room.arena.a.deadline=null;}
    if (room.horseRace) cancelHorseRace(room.horseRace);
    if (room.armDuel) cancelArmDuel(room.armDuel);
    this.settleHorseBets(room);
    delete room.roster;
    delete room.flowSample;
    delete room.seatQueue;
    this.finishTablePot(room,true);
    delete room.tablePot;delete room.shownHands;delete room.decisions;room.decisionAt=null;room.openingMoveAt=null;
    room.nextAt = null;
    room.pausedAt = null;
  }

  private pauseTable(room: StoredRoom, paused: boolean) {
    if (paused === (room.pausedAt != null)) return;
    if (paused) room.pausedAt = this.now();
    else {
      const elapsed = this.now() - room.pausedAt!;
      if(room.poolCup){
        if(room.poolCup.advanceAt!==null)room.poolCup.advanceAt+=elapsed;
        for(const a of room.poolCup.tables){a.start+=elapsed;a.ready+=elapsed;if(a.shot)a.shot.at+=elapsed;}
      }
      if(room.arena){
        const {a,last}=room.arena;a.start+=elapsed;a.ready+=elapsed;
        if(a.deadline!==null)a.deadline+=elapsed;
        if(a.shot)a.shot.at+=elapsed;
        room.arena.last=last.map(v=>v+elapsed);
      }
      if (room.nextAt != null) room.nextAt += elapsed;
      if (room.turnDeadline != null) room.turnDeadline += elapsed;
      if (room.decisionAt != null) room.decisionAt += elapsed;
      if (room.openingMoveAt != null) room.openingMoveAt += elapsed;
      if (room.poker?.deadline != null) room.poker.deadline += elapsed;
      if (room.bingo?.deadline != null) room.bingo.deadline += elapsed;
      const arcade = room.horseRace ?? room.armDuel;
      if (arcade?.deadline != null) arcade.deadline += elapsed;
      room.pausedAt = null;
    }
    room.revision++;
  }

  arenaActor(room:StoredRoom,viewer:string,a=room.arena?.a){
    if(!a||a.game==='gallop'||viewer!==room.hostId)return viewer;
    const seat=a.players[a.ask?a.answer:a.turn];
    return seat&&room.npcs.get(seat.id)?.controllerId===viewer?seat.id:viewer;
  }

  private validPlayer(room: StoredRoom, id: string, connected = true) {
    const member = room.members.get(id);
    return room.npcs.has(id) || member?.participation === 'approved' && (!connected || member.connected);
  }

  private queuePlayer(room: StoredRoom, id: string) {
    room.seatQueue ??= [];
    if (!room.roster?.includes(id) && !room.seatQueue.includes(id)) room.seatQueue.push(id);
  }

  private pokerStack(room: StoredRoom, id: string) {
    return room.poker?.players.find(seat => seat.id === id)?.stack ?? (this.usesPokerWallet(room) ? this.poBalance(room,id) : Math.max(DEFAULT_POKER_PO,minimumPokerStack(this.effectivePokerSettings(room))));
  }

  private applyPokerAdjustments(room: StoredRoom, ids: string[]) {
    for (const id of ids) {
      const delta = room.pokerAdjustments?.[id];
      if (delta === undefined) continue;
      delete room.pokerAdjustments![id];
      if (!this.validPlayer(room, id, false)) continue;
      const amount = Math.max(0, this.pokerStack(room, id) + delta);
      if(this.usesPokerWallet(room)) {room.pokerFunds??={};room.pokerFunds[id]=amount;}
      const seat = room.poker?.players.find(player => player.id === id);
      if (seat) seat.stack = amount;
    }
  }

  private savePokerStacks(room: StoredRoom) {
    if (!room.poker || !this.usesPokerWallet(room)) return;
    room.pokerFunds ??= {};
    for (const seat of room.poker.players) {
      if (room.members.has(seat.id) || room.npcs.has(seat.id)) room.pokerFunds[seat.id] = seat.stack;
    }
  }

  private pokerRoster(room: StoredRoom) {
    const settings = room.poker?.settings ?? BASIC_POKER_SETTINGS;
    const candidates = [...new Set([...(room.roster ?? []), ...(room.seatQueue ?? [])])];
    return candidates.filter(id => this.validPlayer(room, id) && this.pokerStack(room, id) >= minimumPokerStack(settings)).slice(0, room.maxPlayers);
  }

  private restartPoker(room: StoredRoom) {
    const state = room.poker!;
    const entrantsOrder=this.pokerRoster(room);
    const ids=state.endReason==='limit'?this.orderSeats(room,entrantsOrder,true):entrantsOrder;
    if (state.endReason === 'manual') throw new RoomFailure('MATCH_FINISHED');
    if (ids.length < (state.settings.mode === 'table' ? 2 : 1)) throw new RoomFailure('POKER_FUNDS');
    this.savePokerStacks(room);
    const entrants: PokerEntrant[] = ids.map(id => {
      const npc = room.npcs.get(id);
      return { id, stack: this.pokerStack(room, id), nickname: npc?.nickname ?? room.members.get(id)!.nickname, kind: npc ? 'npc' : 'human' };
    });
    room.roster = [...new Set([...(room.roster ?? []), ...ids])];
    room.seatQueue = (room.seatQueue ?? []).filter(id => !ids.includes(id));
    seatPokerPlayers(state, entrants);
    if (state.endReason === 'limit') state.number = 0;
    nextPokerHand(state, this.pokerDeck(), this.now(), true);
  }

  private betweenGames(room: StoredRoom) {
    if (!room.roster) return false;
    if (room.poker) return room.poker.phase === 'result' && room.poker.endReason !== 'manual';
    if (room.horseRace) return room.horseRace.phase === 'finished' && !room.horseRace.cancelled;
    if (room.armDuel) return false;
    if (room.bingo) return room.bingo.phase === 'finished';
    if (room.discard) return room.discard.round.phase === 'finished';
    return (room.match?.round ?? room.round)?.phase === 'finished';
  }

  private canSeatBetweenRounds(room:StoredRoom) {
    return room.match?.config.scoring==='free'&&room.match.config.ending==='manual';
  }

  private rememberSeated(room:StoredRoom, ids:string[]) {
    const queue=room.seatQueue??[];
    room.roster ??= ids;
    if(!queue.length)return;
    room.roster=[...new Set([...room.roster,...ids])];
    room.seatQueue=queue.filter(id=>!ids.includes(id));
  }

  private nextRoster(room: StoredRoom) {
    if (room.poker) return this.pokerRoster(room);
    const match=room.match;
    if(room.discard?.phase==='active'&&room.discard.config.mode!=='single') {
      return room.discard.players.filter(player=>!player.withdrawn).map(player=>player.id);
    }
    const activeMatch=match?.phase==='active';
    const current=activeMatch?match.players
      .filter(player=>!player.withdrawn&&!player.eliminated&&(match.config.scoring!=='gold'||player.gold>=match.config.stake))
      .map(player=>player.id):(room.roster??[]).filter(id=>this.validPlayer(room,id));
    if(activeMatch&&!this.canSeatBetweenRounds(room))return current;
    const queued=(room.seatQueue??[]).filter(id=>!current.includes(id)&&this.validPlayer(room,id)&&this.canFundTable(room,[id]));
    return [...current,...queued].filter(id=>{
      if(room.selectedGameId!=='twenty-one'||room.settings.scoring!=='gold')return true;
      const gold=match?.players.find(player=>player.id===id)?.gold??room.characterGold[id]??0;
      return gold>=room.settings.stake;
    }).slice(0, Math.min(room.maxPlayers, room.selectedGameId ? getCatalogGame(room.selectedGameId).maxPlayers : room.maxPlayers));
  }

  private refreshFlow(room: StoredRoom) {
    this.finishTablePot(room);
    this.settleHorseBets(room);
    if (room.poker?.phase === 'result') this.applyPokerAdjustments(room, Object.keys(room.pokerAdjustments ?? {}));
    const minimum = room.poker ? (room.poker.settings.mode === 'table' ? 2 : 1)
      : room.selectedGameId === 'discard' || room.selectedGameId === 'twenty-one' && room.settings.mode === 'competitive' ? 2 : 1;
    const ready = this.betweenGames(room) && this.nextRoster(room).length >= minimum && this.canFundTable(room,this.nextRoster(room));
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
    const ordered=this.orderSeats(room,ids);
    this.startSelected(room,ordered,room.revision);
    this.rememberSeated(room,ordered);
    if(!room.match&&!room.discard) room.roster=ordered;
  }

  private startSelected(room: StoredRoom, ids: string[], revision: number,gallop=false,variant:Arena['variant']='paulista',poolTables?:PoolTableSetup) {
    const game=room.selectedGameId;
    if(poolTables&&(game!=='pool'||room.poolSize!==3))throw new RoomFailure('INVALID_ROSTER');
    if(game==='pool'&&room.poolSize===3){
      this.requireEditable(room);
      if(room.revision!==revision)throw new RoomFailure('STALE_STATE');
      const assigned=poolTables?.flatMap(t=>t.teams.flatMap(team=>team.ids))??[];
      if(!poolTables||assigned.length!==ids.length||new Set(assigned).size!==ids.length||
        new Set(poolTables.map(t=>t.number)).size!==poolTables.length||
        poolTables.some(t=>t.teams[0].ids.length!==t.teams[1].ids.length||t.teams[0].color===t.teams[1].color)||
        !assigned.every(id=>ids.includes(id)&&this.validPlayer(room,id)))throw new RoomFailure('INVALID_ROSTER');
      if(!this.canFundTable(room,ids))throw new RoomFailure('POKER_FUNDS');
      delete room.arena;
      room.poolCup=createParallelPool(poolTables,ids.map(id=>({id,nickname:room.members.get(id)?.nickname??room.npcs.get(id)!.nickname})),this.now());
      this.openTablePot(room,ids);
      room.revision++;return;
    }
    if(game==='pool'&&room.poolSize){
      this.requireEditable(room);
      if(room.revision!==revision)throw new RoomFailure('STALE_STATE');
      if(ids.length!==room.poolSize||new Set(ids).size!==ids.length||!ids.every(id=>this.validPlayer(room,id)))
        throw new RoomFailure('INVALID_ROSTER');
      if(!this.canFundTable(room,ids))throw new RoomFailure('POKER_FUNDS');
      delete room.arena;
      room.poolCup=createCup(ids.map(id=>({id,nickname:room.members.get(id)?.nickname??room.npcs.get(id)!.nickname})),this.now());
      this.openTablePot(room,ids);
      room.revision++;return;
    }
    if(ids.length>10)throw new RoomFailure('INVALID_ROSTER');
    if(game==='truco'||game==='pool'||game==='horse-racing'&&gallop){
      this.requireEditable(room);
      if(room.revision!==revision)throw new RoomFailure('STALE_STATE');
      if(ids.length<2||ids.length>Math.min(room.maxPlayers,getCatalogGame(game).maxPlayers)||game!=='horse-racing'&&ids.length===3||
        !ids.every(id=>room.members.has(id)?this.validPlayer(room,id):game!=='horse-racing'&&room.npcs.get(id)?.controllerId===room.hostId))throw new RoomFailure('INVALID_ROSTER');
      if(new Set(ids).size!==ids.length)throw new RoomFailure('INVALID_ROSTER');
      const stake=room.tableSettings?.bets[game]?.enabled?room.tableSettings.bets[game].amount:0;
      if(ids.some(id=>this.poBalance(room,id)<stake))throw new RoomFailure('POKER_FUNDS');
      room.horseRace=null;
      room.arena=createArena(game==='horse-racing'?'gallop':game,ids.map(id=>({id,nickname:room.members.get(id)?.nickname??room.npcs.get(id)!.nickname})),this.now(),game==='truco'?variant:'paulista');
      this.openTablePot(room,ids);room.revision++;return;
    }
    if(room.arena){this.requireEditable(room);delete room.poolCup;delete room.arena;}
    if(room.selectedGameId==='twenty-one'&&room.settings.scoring==='gold'&&this.tableStake(room)>0) {
      throw new RoomFailure('DUPLICATE_21_WAGER');
    }
    if(!this.canFundTable(room,ids)) throw new RoomFailure('POKER_FUNDS');
    if (room.selectedGameId === 'horse-racing' || room.selectedGameId === 'arm-wrestling') {
      this.startArcade(room, room.selectedGameId, ids, revision);
      return;
    }
    if (room.selectedGameId === 'poker') this.startPoker(room, ids, revision);
    else if (room.selectedGameId === 'bingo') this.startBingo(room, ids, revision);
    else if (room.selectedGameId === 'discard') this.startDiscard(room, ids, revision);
    else this.startTwentyOne(room, ids, revision);
    this.openTablePot(room,ids);
  }

  private startTwentyOne(room: StoredRoom, ids: string[], revision: number) {
    if (room.revision !== revision) throw new RoomFailure('STALE_STATE');
    if (room.match) {
      if (room.match.phase !== 'active') throw new RoomFailure('MATCH_FINISHED');
      if (room.match.round.phase === 'playing') throw new RoomFailure('ROUND_IN_PROGRESS');
      const allowed = this.nextRoster(room);
      if (ids.length !== allowed.length || ids.some(id => !allowed.includes(id))) throw new RoomFailure('INVALID_ROSTER');
      const entrants=this.canSeatBetweenRounds(room)?ids.filter(id=>!room.match!.players.some(player=>player.id===id&&!player.withdrawn)).map(id=>{
        const member=room.members.get(id)!;
        return {id,nickname:member.nickname,kind:'human' as const,controllerId:id,gold:room.characterGold[id]??0};
      }):[];
      room.match = nextMatchRound(room.match, randomUUID(), this.deckFactory(), entrants);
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
        const roster = ids.map(id=>room.members.get(id)!).filter(Boolean);
        room.round = blackjack.create({ id: randomUUID(), number: (room.round?.number ?? 0) + 1, deck: this.deckFactory() }, roster.map(({ id, nickname }) => ({ id, nickname })));
      }
    }
    room.shownHands=new Set();room.decisions=new Map();room.openingMoveAt=null;
    room.decisionAt=room.match?.round.phase==='playing'&&room.settings.decisionSeconds ? this.now()+room.settings.decisionSeconds*1000:null;
    room.revision++;
    this.syncClock(room);
  }

  tableMessage(session:Session, socketId:string, message:TableMessageInput):TableMessage|null {
    if(session.socketId!==socketId||!session.roomCode) return null;
    const room=this.repository.get(session.roomCode);
    if(!room?.members.get(session.id)?.connected||!this.validPlayer(room,session.id)) return null;
    const arcade = room.horseRace?.players ?? room.armDuel?.roster;
    const seats=room.poolCup?.teams.flatMap(t=>t.players)??room.arena?.a.players??arcade?.filter(seat => !seat.withdrawn)??room.poker?.players??room.bingo?.players??room.discard?.round.players??this.roundView(room)?.players??[];
    if(!seats.some(seat=>seat.id===session.id)) return null;
    if(message.kind==='throw'&&(message.targetId===session.id||!seats.some(seat=>seat.id===message.targetId))) return null;
    return {id:randomUUID(),roomId:room.id,playerId:session.id,message};
  }

  private orderSeats(room:StoredRoom, ids:string[], fresh=false) {
    const ongoing=room.match?.phase==='active'||room.discard?.phase==='active'||room.poker&&room.poker.phase!=='result';
    return room.tableSettings?.order==='shuffle'&&(fresh||!ongoing)?shuffle([...ids],randomInt):[...ids];
  }

  private usesPokerWallet(room:StoredRoom) { return room.tableSettings?.bets.poker.enabled!==false; }

  private effectivePokerSettings(room:StoredRoom) {
    const settings=room.pokerSettings??BASIC_POKER_SETTINGS;
    const bet=room.tableSettings?.bets.poker;
    if(!bet?.enabled||!bet.amount) return settings;
    return settings.mode==='house'?{...settings,ante:bet.amount}:{...settings,bigBlind:bet.amount,smallBlind:Math.max(1,Math.floor(bet.amount/2))};
  }

  private poBalance(room:StoredRoom, id:string) { return room.pokerFunds?.[id]??DEFAULT_TABLE_PO; }

  private tableStake(room:StoredRoom) {
    const game = room.selectedGameId;
    if (!game || game === 'poker' || game === 'horse-racing' && !room.arena) return 0;
    const bet=room.tableSettings?.bets[game];
    return bet?.enabled?bet.amount:0;
  }

  private canFundTable(room:StoredRoom, ids:string[]) {
    const stake=this.tableStake(room);
    return ids.every(id=>this.poBalance(room,id)>=stake);
  }

  private openTablePot(room:StoredRoom,ids:string[]) {
    const stake=this.tableStake(room);
    const round=room.poolCup??room.arena?.a??room.armDuel??room.bingo??room.discard?.round??(room.match?.config.scoring==='points'&&room.match.config.ending==='rounds'?room.match:room.match?.round)??room.round;
    if(!stake||!round||room.tablePot?.key===round.id) return;
    room.pokerFunds??={};
    for(const id of ids) room.pokerFunds[id]=this.poBalance(room,id)-stake;
    room.tablePot={key:round.id,stake,ids:[...ids],amount:stake*(room.armDuel?.botId?2:ids.length),settled:false,winners:[]};
  }

  private finishTablePot(room:StoredRoom,cancel=false) {
    const pot=room.tablePot;
    if(!pot||pot.settled) return;
    const bingo=room.bingo, discard=room.discard?.round, round=this.roundView(room);
    const arena=room.arena?.a,arm=room.armDuel,series=room.match?.id===pot.key?room.match:null;
    if(!cancel&&(room.poolCup?ongoing(room.poolCup):arena?!arena.finished:arm?arm.phase!=='finished'||arm.deadline!==null:series?series.phase!=='finished':bingo?.phase!=='finished'&&discard?.phase!=='finished'&&round?.phase!=='finished')) return;
    const claim=bingo?.finish==='won'?bingo.winners[bingo.prize]:[];
    const winners=cancel||round?.cancelled||discard?.cancelled?[]:[...new Set(
      room.poolCup?room.poolCup.winners:arena?arena.winners.map(i=>arena.players[i]!.id):arm?(arm.championId?[arm.championId]:[]):series?series.winnerIds:bingo?claim.map(p=>p.playerId):discard?(discard.winnerId?[discard.winnerId]:[]):round?.players.filter(p=>p.result==='win').map(p=>p.id)??[],
    )].filter(id=>pot.ids.includes(id));
    room.pokerFunds??={};
    if(!cancel&&arm?.botId&&arm.championId===arm.botId){pot.settled=true;pot.winners=[arm.botId];return;}
    const recipients=winners.length?winners:pot.ids;
    const share=winners.length?Math.floor(pot.amount/winners.length):pot.stake;
    recipients.forEach((id,index)=>{
      if(room.members.has(id)||room.npcs.has(id)) room.pokerFunds![id]=this.poBalance(room,id)+share+(winners.length&&index<pot.amount%winners.length?1:0);
    });
    pot.settled=true;pot.winners=winners;
  }

  private beginOpeningMoves(room:StoredRoom) {
    room.decisionAt=null;
    room.revision++;
    this.syncClock(room);
  }

  private applyOpeningMove(room:StoredRoom) {
    const state=room.match;
    const id=state?.round.currentPlayerId;
    const intent=id?room.decisions?.get(id):undefined;
    room.openingMoveAt=null;
    if(state&&id&&intent&&state.round.phase==='playing'&&state.round.stage==='players') {
      room.decisions?.delete(id);
      if(legalMoves(state,id,state.round.currentHandIndex).includes(intent)) room.match=moveMatch(state,id,intent);
    }
    room.revision++;this.syncClock(room);
  }

  private requireRoundRevision(room:StoredRoom,id:string,revision:number) {if(!room.match||room.match.round.id!==id||room.match.round.revision!==revision) throw new RoomFailure('STALE_STATE');}
  private syncClock(room:StoredRoom) {
    if(room.discard) {
      const state=room.discard;const r=state.round;const key=state.phase==='active'&&r.phase==='playing'&&state.config.turnSeconds>0?`discard:${r.id}:${r.turn}`:null;
      if(key!==room.turnKey||key===null) {room.turnKey=key;room.turnDeadline=key?this.clockNow(room)+state.config.turnSeconds*1000:null;}return;
    }
    const match=room.match;const r=match?.round;
    if(room.decisionAt==null) {
      const actor=r?.phase==='playing'&&r.stage==='players'?r.currentPlayerId:null;
      room.openingMoveAt=actor&&room.decisions?.has(actor)?room.openingMoveAt??this.clockNow(room)+1250:null;
    }
    const key=room.decisionAt==null&&room.openingMoveAt==null&&match?.phase==='active'&&r?.phase==='playing'&&match.config.turnSeconds>0?`${r.id}:${r.stage}:${r.currentPlayerId}:${r.currentHandIndex}:${r.turn}`:null;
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
    for(const p of room.members.values()) if(!p.connected&&p.disconnectedAt!==null&&!p.absent&&this.now()>=p.disconnectedAt+30_000){p.absent=true;changed=true;
      if(room.poolCup)withdrawCup(room.poolCup,p.id,this.clockNow(room));
      if((room.arena&&!room.arena.a.finished&&room.arena.a.game!=='gallop')||(this.reconnectGrace&&!(room.selectedGameId&&resumeGames.has(room.selectedGameId))&&!room.seatQueue?.includes(p.id)))this.withdraw(room,p.id);}
    const host=room.members.get(room.hostId);const candidate=this.candidate(room);
    if(host&&!host.connected&&host.disconnectedAt!==null&&this.now()>=host.disconnectedAt+60_000&&candidate){
      this.transferHost(room,candidate.id);changed=true;this.audit({action:'transfer-host',roomId:room.id,actorId:candidate.id,targetId:candidate.id});
    }
    if(changed) room.revision+=1;return changed;
  }
  deadline(code:string) {
    const room=this.repository.get(code);if(!room) return null;
    const deadlines:{at:number;key:string}[]=[];
    if(room.pausedAt==null&&room.openingMoveAt!=null) deadlines.push({at:room.openingMoveAt,key:'opening:'+room.match?.round.revision});
    if(room.pausedAt==null&&room.decisionAt!=null) deadlines.push({at:room.decisionAt,key:'decision:'+room.match?.round.id});
    if (room.pausedAt == null && room.nextAt != null) deadlines.push({at: room.nextAt, key: 'next:' + room.nextAt});
    if (room.pausedAt == null && room.poker?.deadline != null) {
      deadlines.push({ at: room.poker.deadline, key: 'poker:' + room.poker.handId + ':' + room.poker.revision });
    }
    if(room.pausedAt==null&&room.poolCup?.advanceAt!=null)deadlines.push({at:room.poolCup.advanceAt,key:'cup:'+room.poolCup.id+':'+room.poolCup.advanceAt});
    if(room.pausedAt==null&&room.arena?.a.deadline!=null)deadlines.push({at:room.arena.a.deadline,key:'arena:'+room.arena.a.id+':'+room.arena.a.deadline});
    if (room.pausedAt == null && room.bingo?.deadline != null) {
      const { id, phase, deadline, drawn } = room.bingo;
      deadlines.push({ at: deadline, key: 'bingo:' + id + ':' + phase + ':' + drawn.length + ':' + deadline });
    }
    const arcade = room.horseRace ?? room.armDuel;
    if (room.pausedAt == null && arcade?.deadline != null) {
      deadlines.push({ at: arcade.deadline, key: 'arcade:' + arcade.id + ':' + arcade.deadline });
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
    if(room.poolCup?.advanceAt!=null&&this.now()>=room.poolCup.advanceAt){
      advanceCup(room.poolCup,this.now());this.finishTablePot(room);room.revision++;return true;
    }
    if(room.arena?.a.deadline!=null&&this.now()>=room.arena.a.deadline){tickArena(room.arena,this.now());this.finishTablePot(room);room.revision++;return true;}
    if(room.decisionAt!=null&&this.now()>=room.decisionAt){this.beginOpeningMoves(room);changed=true;}
    if(room.openingMoveAt!=null&&this.now()>=room.openingMoveAt){this.applyOpeningMove(room);changed=true;}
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
    if (room.horseRace?.deadline != null && this.now() >= room.horseRace.deadline) {
      advanceHorseRace(room.horseRace, this.now());
      room.revision++;
      changed = true;
    }
    if (room.armDuel?.deadline != null && this.now() >= room.armDuel.deadline) {
      advanceArmDuel(room.armDuel, this.now());
      room.revision++;
      changed = true;
    }
    if(room.turnDeadline!==null&&this.now()>=room.turnDeadline) {
      if(room.discard?.phase==='active'&&room.discard.round.phase==='playing') room.discard=forceDiscardTurn(room.discard,randomInt,true);
      else if(room.match?.phase==='active'&&room.match.round.phase==='playing') room.match=expireMatchTurn(room.match);
      room.revision+=1;room.turnKey=null;this.syncClock(room);changed=true;
    }
    if (changed) this.refreshFlow(room);
    return changed;
  }

  private member(session: Session, nickname: string, host: boolean,avatarData?:string|null,fullName?:string): Member {
    return { id: session.id, nickname,...(fullName?{fullName}:{}),avatarId:avatarData?this.avatars.put(avatarData):null, connected: true, participation: host ? 'approved' : 'spectator', request: host ? 'approved' : 'pending', joinedAt: new Date(this.now()).toISOString(),disconnectedAt:null,absent:false };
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



import {createArena,handFor,partnerHand,moveArena,tickArena} from './arena.ts';
