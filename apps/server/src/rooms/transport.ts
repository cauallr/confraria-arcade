import {securityLimitsSchema,WindowLimiter} from '../security.ts';
import type {SecurityLimits} from '../security.ts';
import { poolAimSchema,roomCommandSchema, tableMessageInputSchema } from '@confrade/shared';
import type { ClientToServerEvents, ServerToClientEvents } from '@confrade/shared';
import type { Server } from 'socket.io';
import { MemorySessionStore } from '../sessions/store.ts';
import { MemoryRoomRepository } from './repository.ts';
import { RoomService } from './service.ts';
import type { DiscardConfig, Card,RuneCard } from '@confrade/shared';

export function registerRooms(io: Server<ClientToServerEvents, ServerToClientEvents>, options: { limits?:Partial<SecurityLimits>; deckFactory?: () => Card[];now?:()=>number;discardDeckFactory?:(players:number,settings:DiscardConfig)=>RuneCard[] } = {}) {
  const limits=securityLimitsSchema.parse(options.limits??{});const sourceRates=new WindowLimiter();const tableRates=new WindowLimiter(Date.now,limits.maxConnections);const socketRates=new WindowLimiter(Date.now,limits.maxConnections);
  const sessions = new MemorySessionStore();
  io.use((socket,next)=>{
    const ip=socket.handshake.address;
    if((io.sockets.sockets.size>=limits.maxConnections&&!sessions.activeSocket(socket.handshake.auth?.token))||!sessions.canConnect(socket.handshake.auth?.token,limits.maxSessions)){next(new Error('SERVER_BUSY'));return;}
    if(!sourceRates.allow('connect:'+ip,limits.connectionsPerMinute,60_000)){next(new Error('RATE_LIMITED'));return;}
    next();
  });
  const repository=new MemoryRoomRepository();
  const rooms = new RoomService(repository, sessions, {
    ...options,maxRooms:limits.maxRooms,
    audit: (event) => { console.info('[room:audit]', JSON.stringify(event)); },
  });
  const channel = (code: string) => `room:${code}`;
  const timers=new Map<string,ReturnType<typeof setTimeout>>();
  let closed=false;
  function schedule(code:string) {
    const previous=timers.get(code);if(previous) clearTimeout(previous);timers.delete(code);
    const deadline=rooms.deadline(code);if(!deadline||closed) return;
    const timer=setTimeout(()=>{
      timers.delete(code);
      try {rooms.expire(code,deadline.key);publish(code);} catch {console.error('[room:timer] Falha ao resolver prazo.');}
    },Math.max(1,deadline.at-(options.now?.()??Date.now())));
    timer.unref();timers.set(code,timer);
  }
  function publish(code: string | null) {
    const room = rooms.snapshot(code);
    // Visit only the room, never every connected user on every action.
    const peers=code?[...(io.sockets.adapter.rooms.get(channel(code))??[])]:[];
    if(code) for(const id of peers) {
      const socket=io.sockets.sockets.get(id);if(!socket)continue;
      const session=sessions.get(socket.data.participantId as string);
      if(!session||session.socketId!==socket.id||session.roomCode!==code) {
        void socket.leave(channel(code));if(session?.socketId===socket.id) socket.emit('room:removed',{code});
      }
    }
    if (room) io.to(channel(room.code)).emit('room:state', room);
    if(code) schedule(code);
    // Public channel never carries a hand; private view is projected per bound session.
    for (const id of peers) {
      const socket=io.sockets.sockets.get(id);if(!socket||!code||!socket.rooms.has(channel(code)))continue;
      const session = sessions.get(socket.data.participantId as string);
      if (!session || session.socketId !== socket.id) continue;
      const view = rooms.gameView(session);
      if (view) socket.emit('game:state', view);
    }
  }
  io.on('connection', (socket) => {
    socket.use((packet,next)=>{
      const [event,payload]=packet;const ack=packet.at(-1);const ip=socket.handshake.address;
      const limited=!socketRates.allow(socket.id,limits.eventsPerSocket,10_000)||!sourceRates.allow('event:'+ip,limits.eventsPerIp,10_000)||(event==='room:command'&&payload?.action==='create'&&!sourceRates.allow('create:'+ip,limits.createsPerMinute,60_000));
      if(limited){if(typeof ack==='function'){if(event==='room:command')ack({ok:false,requestId:typeof payload?.requestId==='string'&&payload.requestId.length<=36?payload.requestId:'',code:'RATE_LIMITED'});else if(event==='foundation:ping')ack({ok:false,code:'RATE_LIMITED'});}return;}
      next();
    });
    const { session, previousSocketId } = sessions.connect(socket.handshake.auth?.token, socket.id);
    socket.data.participantId = session.id;
    if (previousSocketId && previousSocketId !== socket.id) {
      const previous = io.sockets.sockets.get(previousSocketId);
      previous?.emit('session:replaced');
      previous?.disconnect(true);
    }
    rooms.restore(session);
    if (session.roomCode) void socket.join(channel(session.roomCode));
    socket.emit('session:ready', { token: session.token, participantId: session.id, room: rooms.snapshot(session.roomCode) });
    publish(session.roomCode);

    socket.on('room:command', (payload, acknowledge) => {
      if (typeof acknowledge !== 'function') return;
      const parsed = roomCommandSchema.safeParse(payload);
      if (!parsed.success) {
        // Never echo arbitrary client text or secret fields in an error.
        acknowledge({ ok: false, requestId: typeof payload?.requestId === 'string' && payload.requestId.length <= 36 ? payload.requestId : '', code: 'INVALID_PAYLOAD' });
        return;
      }
      const previousCode = session.roomCode;
      try {
        const change = rooms.execute(session, socket.id, parsed.data);
        if (change.response.ok) {
          if (previousCode && previousCode !== session.roomCode) void socket.leave(channel(previousCode));
          if (session.roomCode) void socket.join(channel(session.roomCode));
          if (change.closedCode) {
            const timer=timers.get(change.closedCode);if(timer) clearTimeout(timer);timers.delete(change.closedCode);
            io.to(channel(change.closedCode)).emit('room:closed', { code: change.closedCode });
            io.in(channel(change.closedCode)).socketsLeave(channel(change.closedCode));
          }
        }
        for (const code of change.changedCodes) publish(code);
        acknowledge(change.response);
      } catch {
        console.error('[room:error] Falha interna ao processar comando.');
        acknowledge({ ok: false, requestId: parsed.data.requestId, code: 'INTERNAL_ERROR' });
      }
    });
    // Aiming is transient. It never advances the turn or updates the simulation.
    let lastAim=0;
    socket.on('pool:aim',payload=>{
      const code=session.roomCode,now=Date.now();
      if(!code||session.socketId!==socket.id||now-lastAim<45)return;
      lastAim=now;
      const parsed=poolAimSchema.safeParse(payload);
      if(!parsed.success)return;
      const room=repository.get(code),a=room?.poolCup?.tables.find(t=>t.id===parsed.data.id)??room?.arena?.a;
      if(!room||!a||a.game!=='pool'||a.finished||room.pausedAt!=null||a.players[a.turn]?.id!==rooms.arenaActor(room,session.id,a))return;
      if(parsed.success&&a.id===parsed.data.id&&a.rev===parsed.data.rev)
        socket.to(channel(code)).volatile.emit('pool:aim',parsed.data);
    });
    socket.on('table:message',(payload,ack)=>{
      if(typeof ack!=='function') return;
      const parsed=tableMessageInputSchema.safeParse(payload);
      const code=session.roomCode;
      if(!parsed.success||!code||!tableRates.allow(socket.id,6,8000)){ack(false);return;}
      const message=rooms.tableMessage(session,socket.id,parsed.data);
      if(message) io.to(channel(code)).emit('table:message',message);
      ack(!!message);
    });
    socket.on('disconnect', () => { tableRates.forget(socket.id);socketRates.forget(socket.id);rooms.disconnect(session, socket.id); publish(session.roomCode); });
  });
  return {avatar:(id:string)=>rooms.avatar(id),close:()=>{closed=true;for(const timer of timers.values()) clearTimeout(timer);timers.clear();}};
}
