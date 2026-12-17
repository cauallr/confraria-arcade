import type {PoolAim} from '@confrade/shared';
import { useCallback, useRef, useState } from 'react';
import { BASIC_CONFIG,BASIC_DISCARD_CONFIG,DEFAULT_TABLE_SETTINGS,TABLE_21_DEFAULTS,tableMessageSchema,gameViewSchema, roomClosedSchema, roomErrorMessages, roomResponseSchema, roomSchema, sessionReadySchema } from '@confrade/shared';
import type { GameView, Room, RoomInput, TableMessage, TableMessageInput } from '@confrade/shared';
import type { ArcadeSocket } from './connection.js';
import { createRequestId } from './connection.js';
import {readRulePreferences,saveRulePreferences} from './rulePreferences.js';
import { saveNickname, saveSessionToken } from './sessionStorage.js';

export function bingoMarkKey(ticketId: string, ball: number) {
  return ticketId + ':' + ball;
}

export function useRooms() {
  const socketRef = useRef<ArcadeSocket | null>(null);
  const generation = useRef(0);
  const busyRef = useRef(false);
  const marksInFlight = useRef(new Set<string>());
  const [room, setRoom] = useState<Room | null>(null);
  const [gameView, setGameView] = useState<GameView | null>(null);
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [poolAims,setPoolAims]=useState<PoolAim[]>([]);
  const aimPool=useCallback((aim:PoolAim)=>{socketRef.current?.volatile.emit('pool:aim',aim);},[]);
  const [tableMessages,setTableMessages]=useState<TableMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingBingoMarks, setPendingBingoMarks] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [replaced, setReplaced] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);

  const acceptRoom = useCallback((next: Room | null) => {
    setRoom((previous) => previous && next && previous.id === next.id && previous.revision > next.revision ? previous : next);
    if (next && (location.pathname !== '/' || location.search !== `?room=${next.code}`)) {
      history.replaceState(null, '', `/?room=${next.code}`);
    }
  }, []);
  const bindSocket = useCallback((socket: ArcadeSocket) => {
    socketRef.current = socket;
    function ready(payload: unknown) {
      const parsed = sessionReadySchema.safeParse(payload);
      if (!parsed.success) { setError('Resposta de sessão incompatível. Recarregue a página.'); return; }
      setStorageWarning(!saveSessionToken(parsed.data.token));
      setParticipantId(parsed.data.participantId);
      marksInFlight.current.clear(); setPendingBingoMarks(new Set());
      setGameView(null);acceptRoom(parsed.data.room); setReplaced(false); setError(null);
    }
    function state(payload: unknown) {
      const parsed = roomSchema.safeParse(payload);
      if (parsed.success) acceptRoom(parsed.data);
    }
    function closed(payload: unknown) {
      if (!roomClosedSchema.safeParse(payload).success) return;
      acceptRoom(null); setGameView(null); history.replaceState(null, '', '/'); setNotice('O anfitrião encerrou a sala.');
    }
    function removed(payload:unknown) {
      if(!roomClosedSchema.safeParse(payload).success) return;
      generation.current+=1;busyRef.current=false;setBusy(false);acceptRoom(null);setGameView(null);history.replaceState(null,'','/');setNotice('O anfitrião removeu você desta sala. Sua sessão precisa ser liberada antes de entrar novamente.');
    }
    function sessionReplaced() {
      generation.current += 1;
      setReplaced(true); setBusy(false); busyRef.current = false;
      acceptRoom(null); setParticipantId(null);
      setGameView(null);
      setNotice('Esta sessão está ativa em outra aba. Continue por lá ou recarregue esta página para assumir.');
    }
    function disconnected() {
      generation.current += 1; setBusy(false); busyRef.current = false; setGameView(null);
      marksInFlight.current.clear(); setPendingBingoMarks(new Set());
    }
    function gameState(payload: unknown) {
      const parsed = gameViewSchema.safeParse(payload);
      if(parsed.success) setGameView(previous=>{
        if(previous?.roomId===parsed.data.roomId&&previous.roomRevision>parsed.data.roomRevision) return previous;
        if(previous?.round&&parsed.data.round&&previous.roomId===parsed.data.roomId&&previous.round.id===parsed.data.round.id&&previous.round.revision>parsed.data.round.revision) return previous;
        const before=previous?.discard?.state.round;const after=parsed.data.discard?.state.round;
        if(before&&after&&previous?.roomId===parsed.data.roomId&&before.id===after.id&&before.revision>after.revision) return previous;
        return parsed.data;
      });
    }
    function tableMessage(payload:unknown){const parsed=tableMessageSchema.safeParse(payload);if(parsed.success){
      const event=parsed.data;
      setTableMessages(before=>[...before.slice(-15),event]);
      window.setTimeout(()=>setTableMessages(before=>before.filter(item=>item.id!==event.id)),3500);
    }}
    function receiveAim(aim:PoolAim){
      setPoolAims(previous=>[aim,...previous.filter(p=>p.id!==aim.id).slice(0,2)]);
    }
    socket.on('pool:aim',receiveAim);
    socket.on('table:message',tableMessage);
    socket.on('session:ready', ready);
    socket.on('room:state', state);
    socket.on('room:closed', closed);socket.on('room:removed',removed);
    socket.on('session:replaced', sessionReplaced);
    socket.on('disconnect', disconnected);
    socket.on('game:state', gameState);
    return () => {
      generation.current += 1;
      socket.off('session:ready', ready); socket.off('room:state', state);
      socket.off('room:closed', closed);socket.off('room:removed',removed); socket.off('session:replaced', sessionReplaced);
      socket.off('disconnect', disconnected); socketRef.current = null;
      socket.off('pool:aim',receiveAim);
      socket.off('game:state', gameState);socket.off('table:message',tableMessage);
    };
  }, [acceptRoom]);

  const command = useCallback(async (input: RoomInput) => {
    const socket = socketRef.current;
    const mark = input.action === 'bingo-mark' ? bingoMarkKey(input.ticketId, input.ball) : null;
    const pulse = input.action === 'arm-input' || (input.action==='arena' && input.move.type==='tap');
    if (!socket?.connected || (mark ? marksInFlight.current.has(mark) : busyRef.current)) return;
    if (mark) {
      marksInFlight.current.add(mark);
      setPendingBingoMarks(new Set(marksInFlight.current));
    } else if (!pulse) {
      busyRef.current = true;
      setBusy(true);
    }
    if (!pulse) { setError(null); setNotice(null); }
    const current = generation.current;
    const requestId = createRequestId();
    const stored=input.action==='create'?readRulePreferences():undefined;
    const preferences=input.action==='create'?{
      settings:stored?.settings.manualTwentyOne!==undefined?{...stored.settings,decisionSeconds:0}:{...(stored?.settings??{...BASIC_CONFIG,mode:'competitive' as const,cardVisibility:'open' as const}),...TABLE_21_DEFAULTS,...(stored?.settings.turnSeconds?{turnSeconds:stored.settings.turnSeconds}:{})},
      discardSettings:stored?.discardSettings??BASIC_DISCARD_CONFIG,maxPlayers:stored?.maxPlayers??10,
      tableSettings:stored?.tableSettings??DEFAULT_TABLE_SETTINGS,
      ...(stored?.pokerSettings?{pokerSettings:stored.pokerSettings}:{}),
    }:undefined;
    try {
      const result = roomResponseSchema.parse(await socket.timeout(5000).emitWithAck('room:command', { ...input,...(preferences?{preferences}:{}),requestId }));
      if (current !== generation.current) return;
      if (result.requestId !== requestId) throw new Error('Response mismatch');
      if (!result.ok) { if (!pulse || result.code === 'RATE_LIMITED') setError(roomErrorMessages[result.code]); return; }
      acceptRoom(result.room);
      if(input.action==='game-action'&&(input.move==='double'||input.move==='split')) window.dispatchEvent(new CustomEvent('confrade:effect',{detail:input.move}));
      if(result.room?.hostId===participantId&&['configure-game','configure-discard','configure-table','configure-poker','configure-shared-table'].includes(input.action)) {
        if(!saveRulePreferences({...readRulePreferences(),settings:result.room.settings,discardSettings:result.room.discardSettings,maxPlayers:result.room.maxPlayers,...(result.room.tableSettings?{tableSettings:result.room.tableSettings}:{}),...(result.room.pokerSettings ? {pokerSettings:result.room.pokerSettings} : {})})) setStorageWarning(true);
      }
      if ('nickname' in input) saveNickname(input.nickname.trim());
      if (!result.room) {
        history.replaceState(null, '', '/');
        setNotice(input.action === 'close' ? 'Sala encerrada para todos.' : 'Você saiu da sala.');
      }
      return true;
    } catch {
      if (!pulse && current === generation.current) setError('Não foi possível confirmar a ação. Confira a conexão antes de tentar novamente.');
    } finally {
      if (current === generation.current) {
        if (mark) {
          marksInFlight.current.delete(mark);
          setPendingBingoMarks(new Set(marksInFlight.current));
        } else if (!pulse) {
          busyRef.current = false;
          setBusy(false);
        }
      }
    }
  }, [acceptRoom,participantId]);
  const sendTableMessage=useCallback(async (message:TableMessageInput)=>{
    const socket=socketRef.current;if(!socket?.connected)return false;
    try{return await socket.timeout(2500).emitWithAck('table:message',message)===true;}catch{return false;}
  },[]);
  const privateAuthorized=room&&gameView?.roomId===room.id&&gameView.roomRevision===room.revision;
  const hand = privateAuthorized && room?.round && gameView?.roomId === room.id && gameView.round?.id === room.round.id && gameView.round.revision === room.round.revision ? gameView.hand : null;
  const controlledHands=privateAuthorized&&room?.round&&gameView?.roomId===room.id&&gameView.round?.id===room.round.id&&gameView.round.revision===room.round.revision?gameView.controlledHands??[]:[];
  const discardHands=privateAuthorized&&room?.discard&&gameView?.roomId===room.id&&gameView.discard?.state.round.id===room.discard.round.id&&gameView.discard.state.round.revision===room.discard.round.revision?gameView.discard.hands:[];
  const bingo = room?.bingo;
  const bingoTickets = bingo && gameView?.roomId === room.id && gameView.bingo?.roundId === bingo.id
    ? gameView.bingo.tickets.filter(ticket => bingo.players.some(player => player.id === ticket.playerId && !player.withdrawn
      && (player.kind === 'npc' ? room.npcs.some(npc => npc.id === player.id && npc.controllerId === participantId) : player.id === participantId)))
    : null;
  const poker = room?.poker;
  const pokerHands = poker && gameView?.roomId === room.id && gameView.poker?.handId === poker.handId
    ? gameView.poker.hands.filter(hand => poker.players.some(player => player.id === hand.playerId && !player.withdrawn
      && (player.kind === 'npc' ? room.hostId === participantId : player.id === participantId)))
      .map(hand => privateAuthorized ? hand : { ...hand, actions: null })
    : [];
  const administration=privateAuthorized&&room?.hostId===participantId?gameView?.administration:null;
  const intents=privateAuthorized?gameView?.intents:undefined;
  return { partnerCards:room && gameView?.roomId===room.id && gameView.roomRevision===room.revision ? gameView.partnerCards : undefined, arenaCards:room && gameView?.roomId===room.id && gameView.roomRevision===room.revision ? gameView.arenaCards : undefined, room, poolAims,aimPool,tableMessages,sendTableMessage,intents,hand, controlledHands, discardHands, bingoTickets,pokerHands,pendingBingoMarks,administration,participantId, busy, error, notice, replaced, storageWarning, bindSocket, command };
}
