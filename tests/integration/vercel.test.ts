import {afterEach, expect, it} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import type {ClientToServerEvents, GameView, Room, RoomInput, ServerToClientEvents, SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.ts';
import {RedisRest} from '../../apps/server/src/vercel/redis.ts';

class TestRedis extends RedisRest {
  private readonly values = new Map<string, string>();

  constructor() { super('http://unused.invalid', 'unused', 'test'); }

  override async command<T>(name: string, ...args: (string | number)[]): Promise<T> {
    const key = String(args[0]);
    if (name === 'PING') return 'PONG' as T;
    if (name === 'GET' || name === 'GETEX') return (this.values.get(key) ?? null) as T;
    if (name === 'MGET') return args.map(k => this.values.get(String(k)) ?? null) as T;
    if (name === 'SET') {
      this.values.set(key, String(args[1]));
      return 'OK' as T;
    }
    throw Error('Unexpected Redis command');
  }

  override async eval<T>(script: string, keys: string[], ...args: (string | number)[]): Promise<T> {
    const key = keys[0]!;
    if (script.includes("'INCR'") && keys.length === 1) return 1 as T;
    if (script.includes('string.sub(current')) {
      if ((this.values.get(key)?.slice(0, 36) ?? '') !== args[0]) return 0 as T;
      this.values.set(key, String(args[1]));
      return 1 as T;
    }
    if (script.includes('#KEYS')) {
      if ((this.values.get(key) ?? '') !== args[0]) return 0 as T;
      if (args[1]) this.values.set(key, String(args[1]));
      else this.values.delete(key);
      if (args[2]) this.values.set(keys[2]!, String(args[2]));
      for (const revoked of keys.slice(3)) this.values.delete(revoked);
      return 1 as T;
    }
    throw Error('Unexpected Redis script');
  }
}

type ArcadeClient = Socket<ServerToClientEvents, ClientToServerEvents>;
const sockets: ArcadeClient[] = [];
const servers: ReturnType<typeof createArcadeServer>[] = [];
afterEach(async () => {
  sockets.splice(0).forEach(socket => socket.disconnect());
  await Promise.all(servers.splice(0).map(app => app.close()));
});

async function server(redis: RedisRest, origins: string[] = []) {
  const app = createArcadeServer({cloud: {redis, cronSecret: 'test-secret'}, allowedOrigins: origins});
  servers.push(app);
  await new Promise<void>(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
  return 'http://127.0.0.1:' + (app.httpServer.address() as AddressInfo).port;
}

async function connect(url: string, token?: string, path = '/api/arcade/socket.io') {
  const socket: ArcadeClient = io(url, {path, transports: ['websocket'], autoConnect: false, reconnection: false, forceNew: true, auth: {token}});
  sockets.push(socket);
  const states: Room[] = [];
  const views: GameView[] = [];
  socket.on('room:state', room => states.push(room));
  socket.on('game:state', view => views.push(view));
  const ready = await new Promise<SessionReady>((resolve, reject) => {
    socket.once('session:ready', resolve);
    socket.once('connect_error', reject);
    socket.connect();
  });
  const send = (input: RoomInput, requestId = randomUUID()) => socket.timeout(4000).emitWithAck('room:command', {...input, requestId});
  return {socket, ready, states, views, send};
}

it('compartilha o Truco entre instâncias, preserva cartas privadas e reassume a sessão em outra função', async () => {
  const redis = new TestRedis();
  const [first, second] = await Promise.all([server(redis), server(redis)]);
  const [host, guest, fan] = await Promise.all([connect(first), connect(second, undefined, '/socket.io'), connect(second)]);
  const requestId = randomUUID();
  const created = await host.send({action: 'create', nickname: 'Mestre', gameId: 'truco'}, requestId);
  if (!created.ok || !created.room) throw Error('Room creation failed');
  const code = created.room.code;
  await expect(host.send({action: 'create', nickname: 'Mestre', gameId: 'truco'}, requestId)).resolves.toEqual(created);
  const results = await Promise.all([
    guest.send({action: 'join', nickname: 'Bardo', code}),
    fan.send({action: 'join', nickname: 'Torcida', code}),
  ]);
  expect(results.every(result => result.ok)).toBe(true);
  const approved = await host.send({action: 'decide', targetId: guest.ready.participantId, approve: true});
  if (!approved.ok || !approved.room) throw Error('Cannot approve');
  const started = await host.send({action: 'start-round', expectedRoomRevision: approved.room.revision, playerIds: [host.ready.participantId, guest.ready.participantId]});
  expect(started.ok).toBe(true);
  await expect.poll(() => guest.views.at(-1)?.arenaCards?.length).toBe(3);
  await expect.poll(() => fan.views.at(-1)?.arenaCards).toEqual([]);
  const cards = guest.views.at(-1)?.arenaCards;
  const restored = await connect(first, guest.ready.token);
  expect(restored.ready.participantId).toBe(guest.ready.participantId);
  expect(restored.ready.room?.code).toBe(code);
  await expect.poll(() => restored.views.at(-1)?.arenaCards).toEqual(cards);
  await expect.poll(() => guest.socket.connected, {timeout: 2500}).toBe(false);
  const closed = new Promise(resolve => fan.socket.once('room:closed', resolve));
  expect((await host.send({action: 'close'})).ok).toBe(true);
  await expect(closed).resolves.toEqual({code});
});

it('lê a conta de outra instância e invalida o cookie após sair', async () => {
  const redis = new TestRedis();
  const site = 'https://arcade.example';
  const [first, second] = await Promise.all([server(redis, [site]), server(redis, [site])]);
  const registered = await fetch(first + '/api/account/register', {
    method: 'POST', headers: {origin: site, 'content-type': 'application/json'},
    body: JSON.stringify({handle: 'narrador', password: 'uma senha de testes 123', profile: {nickname: 'Narrador', portrait: null}}),
  });
  expect(registered.status).toBe(200);
  const cookie = registered.headers.getSetCookie()[0]!.split(';')[0]!;
  const account = await fetch(second + '/api/arcade?__arcade_path=/api/account', {headers: {cookie}});
  expect(await account.json()).toMatchObject({account: {handle: 'narrador'}});
  const logout = await fetch(second + '/api/account/logout', {
    method: 'POST', headers: {origin: site, 'content-type': 'application/json', cookie}, body: '{}',
  });
  expect(logout.status).toBe(200);
  expect(await (await fetch(first + '/api/account', {headers: {cookie}})).json()).toEqual({account: null});
  expect((await fetch(first + '/api/arcade/tick')).status).toBe(401);
  expect((await fetch(first + '/api/arcade/tick', {headers: {authorization: 'Bearer test-secret'}})).status).toBe(204);
});
