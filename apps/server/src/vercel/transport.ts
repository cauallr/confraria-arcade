import {randomUUID} from 'node:crypto';
import type {IncomingMessage} from 'node:http';
import {isIP} from 'node:net';
import {poolAimSchema, roomCommandSchema, tableMessageInputSchema} from '@confrade/shared';
import type {ClientToServerEvents, PoolAim, ServerToClientEvents} from '@confrade/shared';
import type {Server, Socket} from 'socket.io';
import {WindowLimiter} from '../security.ts';
import type {SecurityLimits} from '../security.ts';
import type {RoomService} from '../rooms/service.ts';
import {ArcadeState} from './state.ts';
import type {RedisRest} from './redis.ts';

const roomRetention = 24 * 60 * 60 * 1000;
const heartbeatMs = 10_000;
const leaseMs = 35_000;
type ArcadeSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type Aim = {id: string; sender: string; roomId: string; payload: PoolAim};
type Peer = {
  socket: ArcadeSocket; participantId: string; roomCode: string | null;
  roomId: string | null; revision: number; messages: string[]; aim: string | undefined;
  commands: number; lastWrite: number;
};

export function visitorIp(request: IncomingMessage) {
  const forwarded = request.headers['x-vercel-forwarded-for'];
  return process.env.VERCEL === '1' && typeof forwarded === 'string' && isIP(forwarded)
    ? forwarded
    : request.socket.remoteAddress ?? 'unknown';
}

export function registerVercelRooms(io: Server<ClientToServerEvents, ServerToClientEvents>, redis: RedisRest, limits: SecurityLimits) {
  const state = new ArcadeState(redis, limits.maxRooms);
  const instance = randomUUID();
  const leaseKey = (owner: string) => redis.key('lease:' + owner);
  const peers = new Map<string, Peer>();
  const rate = new WindowLimiter(Date.now, limits.maxConnections * 3);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let closed = false;
  let nextHeartbeat = 0;
  let nextCleanup = 0;

  async function renewLease() {
    if (Date.now() < nextHeartbeat) return;
    await redis.command('SET', leaseKey(instance), '1', 'PX', leaseMs);
    nextHeartbeat = Date.now() + heartbeatMs;
  }

  async function tick(cleanup = true, view = state.view()) {
    const {snapshot, rooms} = await view;
    const now = Date.now();
    const owners = cleanup ? [...new Set(snapshot.owners.values())] : [];
    const leases = owners.length ? await redis.command<(string | null)[]>('MGET', ...owners.map(leaseKey)) : [];
    const expiredOwners = new Set(owners.filter((_, index) => leases[index] === null));
    const due = [...snapshot.rooms.keys()].some(code => (rooms.deadline(code)?.at ?? Infinity) <= now);
    if (!due && !cleanup) return false;
    return state.update(({snapshot, rooms}) => {
      let changed = false;
      for (const session of snapshot.sessions.values()) {
        const owner = snapshot.owners.get(session.socketId);
        if (owner && expiredOwners.has(owner)) {
          snapshot.owners.delete(session.socketId);
          rooms.disconnect(session, session.socketId);
          changed = true;
        }
        if (cleanup && !session.roomCode && !session.socketId && (snapshot.seen.get(session.id) ?? now) < now - roomRetention) {
          snapshot.sessions.delete(session.id);
          snapshot.seen.delete(session.id);
          changed = true;
        }
      }
      for (const [code, room] of snapshot.rooms) {
        const members = [...room.members.values()];
        if (cleanup && members.every(member => !member.connected && (member.disconnectedAt ?? now) < now - roomRetention)) {
          snapshot.rooms.delete(code);
          for (const session of snapshot.sessions.values()) if (session.roomCode === code) session.roomCode = null;
          changed = true;
          continue;
        }
        const deadline = rooms.deadline(code);
        if (deadline && deadline.at <= now && rooms.expire(code, deadline.key)) changed = true;
      }
      return {changed, value: changed};
    });
  }

  function schedule(milliseconds: number) {
    if (timer || running || closed || !peers.size) return;
    timer = setTimeout(() => {
      timer = undefined;
      void refresh();
    }, milliseconds);
    timer.unref();
  }

  async function refresh() {
    running = true;
    let interval = 900;
    try {
      await renewLease();
      const cleanup = Date.now() >= nextCleanup;
      const started = performance.now();
      const view = state.view();
      const changed = await tick(cleanup, view);
      if (cleanup) nextCleanup = Date.now() + heartbeatMs;
      const {snapshot, rooms} = await (changed ? state.view() : view);
      const aimRooms = [...new Set([...peers.values()].flatMap(peer => {
        const code = snapshot.sessions.get(peer.participantId)?.roomCode;
        const room = code ? snapshot.rooms.get(code) : undefined;
        return code && room && (room.poolCup || room.arena?.a.game === 'pool') ? [code] : [];
      }))];
      const aimData = aimRooms.length ? await redis.command<(string | null)[]>('MGET', ...aimRooms.map(code => redis.key('aim:' + code))) : [];
      const aims = new Map(aimRooms.map((code, index) => [code, aimData[index] ? JSON.parse(aimData[index]!) as Aim : null]));
      for (const peer of peers.values()) {
        if (peer.commands || peer.lastWrite > started) continue;
        const {socket, participantId} = peer;
        const session = snapshot.sessions.get(participantId);
        if (!session || session.socketId !== socket.id) {
          socket.emit('session:replaced');
          socket.disconnect(true);
          continue;
        }
        const code = session.roomCode;
        const room = code ? snapshot.rooms.get(code) : undefined;
        if (peer.roomCode && peer.roomCode !== code) {
          const previous = snapshot.rooms.get(peer.roomCode);
          socket.emit(previous?.id === peer.roomId ? 'room:removed' : 'room:closed', {code: peer.roomCode});
        }
        if (code && room) {
          interval = Math.min(interval, aimRooms.length ? 100 : 220);
          if (room.id !== peer.roomId || room.revision !== peer.revision) {
            const publicRoom = rooms.snapshot(code);
            if (publicRoom) socket.emit('room:state', publicRoom);
            const privateView = rooms.gameView(session);
            if (privateView) socket.emit('game:state', privateView);
          }
          const messages = snapshot.messages.filter(message => message.roomId === room.id);
          // Do not replay table effects sent before the player joined this room.
          if (room.id === peer.roomId) {
            for (const message of messages) if (!peer.messages.includes(message.id)) socket.emit('table:message', message);
          }
          peer.messages = messages.map(message => message.id);
          const aim = aims.get(code);
          if (aim && aim.roomId === room.id && aim.sender !== socket.id && aim.id !== peer.aim) {
            peer.aim = aim.id;
            socket.volatile.emit('pool:aim', aim.payload);
          }
        }
        peer.roomCode = code;
        peer.roomId = room?.id ?? null;
        peer.revision = room?.revision ?? -1;
      }
    } catch {
      console.error('[arcade:sync] Shared state unavailable');
      interval = 1500;
    } finally {
      running = false;
      schedule(interval);
    }
  }

  io.use(async (socket, next) => {
    try {
      const ip = visitorIp(socket.request);
      if (!await redis.allow('connect:' + ip, limits.connectionsPerMinute, 60_000)) return next(new Error('RATE_LIMITED'));
      await renewLease();
      const result = await state.update(({snapshot, sessions, rooms}) => {
        const token: unknown = socket.handshake.auth?.token;
        const activeId = sessions.activeSocket(token);
        if ((!activeId && snapshot.owners.size >= limits.maxConnections) || !sessions.canConnect(token, limits.maxSessions)) {
          return {changed: false, value: null};
        }
        const {session, previousSocketId} = sessions.connect(token, socket.id);
        if (previousSocketId) snapshot.owners.delete(previousSocketId);
        snapshot.owners.set(socket.id, instance);
        snapshot.seen.set(session.id, Date.now());
        rooms.restore(session);
        const room = rooms.snapshot(session.roomCode);
        return {value: {
          token: session.token, participantId: session.id, room,
          view: rooms.gameView(session), messages: snapshot.messages.filter(message => message.roomId === room?.id).map(message => message.id),
        }};
      });
      if (!result) return next(new Error('SERVER_BUSY'));
      socket.data.arcadeSession = result;
      if (socket.conn.readyState !== 'open') {
        await detach(socket, result.participantId);
        return next(new Error('SERVER_BUSY'));
      }
      next();
    } catch {
      next(new Error('SERVER_BUSY'));
    }
  });

  async function detach(socket: ArcadeSocket, participantId: string) {
    await state.update(({snapshot, sessions, rooms}) => {
      const session = sessions.get(participantId);
      if (!session || session.socketId !== socket.id) return {changed: false, value: undefined};
      snapshot.owners.delete(socket.id);
      snapshot.seen.set(session.id, Date.now());
      rooms.disconnect(session, socket.id);
      return {value: undefined};
    });
  }

  io.on('connection', socket => {
    const {token, participantId, room, view, messages} = socket.data.arcadeSession as {
      token: string; participantId: string; room: ReturnType<RoomService['snapshot']>;
      view: ReturnType<RoomService['gameView']>; messages: string[];
    };
    delete socket.data.arcadeSession;
    const peer: Peer = {socket, participantId, roomCode: room?.code ?? null, roomId: room?.id ?? null,
      revision: room?.revision ?? -1, messages, aim: undefined, commands: 0, lastWrite: performance.now()};
    peers.set(socket.id, peer);
    socket.emit('session:ready', {token, participantId, room});
    if (view) socket.emit('game:state', view);
    schedule(0);

    const ip = visitorIp(socket.request);
    const eventLimit = () => rate.allow(socket.id, limits.eventsPerSocket, 10_000);
    socket.on('room:command', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      const requestId = typeof payload?.requestId === 'string' && payload.requestId.length <= 36 ? payload.requestId : '';
      const parsed = roomCommandSchema.safeParse(payload);
      if (!eventLimit()) return ack({ok: false, requestId, code: 'RATE_LIMITED'});
      if (!parsed.success) return ack({ok: false, requestId, code: 'INVALID_PAYLOAD'});
      peer.commands++;
      try {
        if (!await redis.allow('event:' + ip, limits.eventsPerIp, 10_000) ||
          (parsed.data.action === 'create' && !await redis.allow('create:' + ip, limits.createsPerMinute, 60_000))) {
          return ack({ok: false, requestId, code: 'RATE_LIMITED'});
        }
        const result = await state.update(({sessions, rooms, snapshot}) => {
          const session = sessions.get(participantId);
          if (!session || session.socketId !== socket.id) return {changed: false, value: {
            response: {ok: false, requestId, code: 'SESSION_REPLACED'} as const, roomCode: null, closedCode: null,
          }};
          snapshot.seen.set(participantId, Date.now());
          const change = rooms.execute(session, socket.id, parsed.data);
          return {value: {response: change.response, roomCode: session.roomCode, closedCode: change.closedCode}};
        });
        if (result.response.ok) {
          peer.roomCode = result.roomCode;
          peer.roomId = result.response.room?.id ?? null;
          if (result.closedCode) socket.emit('room:closed', {code: result.closedCode});
        }
        ack(result.response);
      } catch {
        ack({ok: false, requestId, code: 'INTERNAL_ERROR'});
      } finally {
        peer.commands--;
        peer.lastWrite = performance.now();
      }
    });

    socket.on('table:message', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      const parsed = tableMessageInputSchema.safeParse(payload);
      if (!parsed.success || !rate.allow('chat:' + socket.id, 6, 8000)) return ack(false);
      try {
        ack(await state.update(({snapshot, sessions, rooms}) => {
          const session = sessions.get(participantId);
          const message = session && rooms.tableMessage(session, socket.id, parsed.data);
          if (!message) return {changed: false, value: false};
          snapshot.messages = [...snapshot.messages.slice(-63), message];
          return {value: true};
        }));
      } catch {
        ack(false);
      }
    });

    let lastAim = 0;
    socket.on('pool:aim', async payload => {
      const parsed = poolAimSchema.safeParse(payload);
      const now = Date.now();
      if (!parsed.success || now - lastAim < 100 || !eventLimit()) return;
      lastAim = now;
      try {
        const {snapshot, sessions, rooms} = await state.view();
        const session = sessions.get(participantId);
        if (!session?.roomCode || session.socketId !== socket.id) return;
        const room = snapshot.rooms.get(session.roomCode);
        const arena = room?.poolCup?.tables.find(table => table.id === parsed.data.id) ?? room?.arena?.a;
        if (!room || !arena || arena.game !== 'pool' || arena.finished || room.pausedAt != null ||
          arena.id !== parsed.data.id || arena.rev !== parsed.data.rev ||
          arena.players[arena.turn]?.id !== rooms.arenaActor(room, session.id, arena)) return;
        const aim: Aim = {id: randomUUID(), sender: socket.id, roomId: room.id, payload: parsed.data};
        await redis.command('SET', redis.key('aim:' + room.code), JSON.stringify(aim), 'PX', 1000);
      } catch {
        // Aiming is transient and never affects the authoritative simulation.
      }
    });
    socket.on('disconnect', () => {
      peers.delete(socket.id);
      rate.forget(socket.id);
      rate.forget('chat:' + socket.id);
      void detach(socket, participantId).catch(() => console.error('[arcade:sync] Disconnect deferred to lease cleanup'));
    });
  });

  return {tick, allowPing: (id: string) => rate.allow(id, limits.eventsPerSocket, 10_000), avatar: (id: string) => state.avatar(id), close() {
    closed = true;
    if (timer) clearTimeout(timer);
  }};
}
