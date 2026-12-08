import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { roomSchema } from '@confrade/shared';
import type { ClientToServerEvents, ServerToClientEvents, Room, RoomInput, SessionReady } from '@confrade/shared';
import { createArcadeServer } from '../../apps/server/src/app.js';

type Client = { socket: Socket<ServerToClientEvents, ClientToServerEvents>; session: SessionReady; states: Room[] };
describe('salas multiplayer com sockets reais', () => {
  let app: ReturnType<typeof createArcadeServer>;
  let url: string;
  const clients: Client[] = [];
  beforeEach(async () => {
    app = createArcadeServer();
    await new Promise<void>((resolve) => app.httpServer.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(app.httpServer.address() as AddressInfo).port}`;
  });
  afterEach(async () => { clients.splice(0).forEach(({ socket }) => socket.disconnect()); await app.close(); });
  async function connect(token?: string): Promise<Client> {
    const socket: Client['socket'] = io(url, { autoConnect: false, transports: ['websocket'], reconnection: false, forceNew: true, auth: { token } });
    const states: Room[] = [];
    socket.on('room:state', (state) => states.push(state));
    const session = await new Promise<SessionReady>((resolve, reject) => { socket.once('session:ready', resolve); socket.once('connect_error', reject); socket.connect(); });
    const client = { socket, session, states }; clients.push(client); return client;
  }
  async function send(client: Client, input: RoomInput, requestId = randomUUID()) {
    return client.socket.timeout(3000).emitWithAck('room:command', { ...input, requestId });
  }
  async function create(host: Client) {
    const response = await send(host, { action: 'create', nickname: 'Mestre' });
    if (!response.ok || !response.room) throw new Error('Room creation failed');
    return response.room;
  }
  it('cria sala, recebe espectador e permite só ao host aprovar/rejeitar', async () => {
    const [host, guest, rejected] = await Promise.all([connect(), connect(), connect()]);
    const room = await create(host);
    expect(roomSchema.safeParse(room).success).toBe(true);
    const joined = await send(guest, { action: 'join', nickname: 'Bardo', code: room.code.toLowerCase() });
    expect(joined).toMatchObject({ ok: true, room: { members: expect.arrayContaining([expect.objectContaining({ id: guest.session.participantId, participation: 'spectator', request: 'pending' })]) } });
    expect(await send(guest, { action: 'decide', targetId: guest.session.participantId, approve: true })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(await send(host, { action: 'decide', targetId: guest.session.participantId, approve: true })).toMatchObject({ ok: true });
    await expect.poll(() => guest.states.at(-1)?.members.find((member) => member.id === guest.session.participantId)?.participation).toBe('approved');
    await send(rejected, { action: 'join', nickname: 'Mago', code: room.code });
    await send(host, { action: 'decide', targetId: rejected.session.participantId, approve: false });
    await expect.poll(() => rejected.states.at(-1)?.members.find((member) => member.id === rejected.session.participantId)?.request).toBe('rejected');
    expect(rejected.states.at(-1)?.members.find((member) => member.id === rejected.session.participantId)?.participation).toBe('spectator');
    expect(JSON.stringify(guest.states)).not.toContain(host.session.token);
    expect(JSON.stringify(host.states)).not.toContain(guest.session.token);
  });
  it('impõe limite 20 no servidor mesmo com entradas concorrentes', async () => {
    const host = await connect(); const room = await create(host);
    const guests = await Promise.all(Array.from({ length: 21 }, () => connect()));
    const results = await Promise.all(guests.map((guest, index) => send(guest, { action: 'join', nickname: `Confrade ${index}`, code: room.code })));
    expect(results.filter((result) => result.ok)).toHaveLength(19);
    expect(results.filter((result) => !result.ok && result.code === 'ROOM_FULL')).toHaveLength(2);
    await expect.poll(() => host.states.at(-1)?.members.length).toBe(20);
  });
  it('isola estados entre salas e rejeita administração cruzada', async () => {
    const [first, second, guest] = await Promise.all([connect(), connect(), connect()]);
    const a = await create(first); const b = await create(second);
    await send(guest, { action: 'join', nickname: 'Visitante', code: a.code });
    expect(await send(second, { action: 'decide', targetId: guest.session.participantId, approve: true })).toMatchObject({ ok: false, code: 'MEMBER_NOT_FOUND' });
    await expect.poll(() => guest.states.at(-1)?.members.length).toBe(2);
    expect(first.states.every((state) => state.code === a.code)).toBe(true);
    expect(guest.states.every((state) => state.code === a.code)).toBe(true);
    expect(second.states.every((state) => state.code === b.code)).toBe(true);
  });
  it('sai, libera vaga e encerra sala apenas por comando do anfitrião', async () => {
    const [host, guest] = await Promise.all([connect(), connect()]); const room = await create(host);
    await send(guest, { action: 'join', nickname: 'Visitante', code: room.code });
    expect(await send(guest, { action: 'close' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(await send(host, { action: 'leave' })).toMatchObject({ ok: false, code: 'HOST_MUST_CLOSE' });
    expect(await send(guest, { action: 'leave' })).toMatchObject({ ok: true, room: null });
    await expect.poll(() => host.states.at(-1)?.members.length).toBe(1);
    await send(guest, { action: 'join', nickname: 'Visitante', code: room.code });
    const closed = new Promise<{ code: string }>((resolve) => guest.socket.once('room:closed', resolve));
    await send(host, { action: 'close' }); expect(await closed).toEqual({ code: room.code });
    expect(await send(guest, { action: 'join', nickname: 'Visitante', code: room.code })).toMatchObject({ ok: false, code: 'ROOM_NOT_FOUND' });
    expect((await connect(guest.session.token)).session.room).toBeNull();
  });
  it('preserva identidade, marca presença e pede nova aprovação após desconexão', async () => {
    const [host, guest] = await Promise.all([connect(), connect()]); const room = await create(host);
    await send(guest, { action: 'join', nickname: 'Visitante', code: room.code });
    await send(host, { action: 'decide', targetId: guest.session.participantId, approve: true });
    guest.socket.disconnect();
    await expect.poll(() => host.states.at(-1)?.members.find((member) => member.id === guest.session.participantId)?.connected).toBe(false);
    const restored = await connect(guest.session.token);
    expect(restored.session.participantId).toBe(guest.session.participantId);
    expect(restored.session.room?.members).toHaveLength(2);
    expect(restored.session.room?.members.find((member) => member.id === guest.session.participantId)).toMatchObject({ participation: 'spectator', request: 'pending', connected: true });
    const takeover = await connect(restored.session.token);
    await expect.poll(() => restored.socket.connected).toBe(false);
    expect(takeover.session.room?.members).toHaveLength(2);
  });
  it('deduplica comandos e rejeita reuso de ID com outro conteúdo', async () => {
    const host = await connect(); const requestId = randomUUID();
    const first = await send(host, { action: 'create', nickname: 'Mestre' }, requestId);
    const duplicate = await send(host, { action: 'create', nickname: 'Mestre' }, requestId);
    expect(duplicate).toEqual(first);
    expect(await send(host, { action: 'close' }, requestId)).toMatchObject({ ok: false, code: 'COMMAND_CONFLICT' });
  });
  it('somente anfitrião ajusta vagas e configuração respeita limite de jogo', async () => {
    const [host, guest] = await Promise.all([connect(), connect()]); const room = await create(host);
    await send(guest, { action: 'join', nickname: 'Bardo', code: room.code });
    expect(await send(guest, { action: 'configure-table', maxPlayers: 2 })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(await send(host, { action: 'configure-table', maxPlayers: 11 })).toMatchObject({ ok: false, code: 'INVALID_PAYLOAD' });
    expect(await send(host, { action: 'configure-table', maxPlayers: 1 })).toMatchObject({ ok: true, room: { maxPlayers: 1 } });
    await expect.poll(() => guest.states.at(-1)?.maxPlayers).toBe(1);
    await send(host, { action: 'decide', targetId: guest.session.participantId, approve: true });
    const updated = host.states.at(-1)!;
    expect(await send(host, { action: 'start-round', expectedRoomRevision: updated.revision, playerIds: [host.session.participantId,guest.session.participantId] })).toMatchObject({ ok: false, code: 'INVALID_ROSTER' });
  });
  it('host troca entre jogos disponíveis sem perder sala/membros e isola outra sala', async () => {
    const [host, guest, otherHost] = await Promise.all([connect(), connect(), connect()]);
    const room = await create(host); const otherRoom = await create(otherHost);
    expect(room.selectedGameId).toBe('twenty-one');
    await send(guest, { action: 'join', nickname: 'Visitante', code: room.code });
    expect(await send(guest, { action: 'select-game', gameId: 'discard' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    const firstSelection = await send(host, { action: 'select-game', gameId: 'twenty-one' });
    expect(firstSelection).toMatchObject({ ok: true, room: { code: room.code, id: room.id, hostId: room.hostId, selectedGameId: 'twenty-one' } });
    await expect.poll(() => guest.states.at(-1)?.selectedGameId).toBe('twenty-one');
    const secondSelection = await send(host, { action: 'select-game', gameId: 'discard' });
    expect(secondSelection).toMatchObject({ ok: true,room:{selectedGameId:'discard'} });
    await expect.poll(() => guest.states.at(-1)?.selectedGameId).toBe('discard');
    expect(otherHost.states.at(-1)?.selectedGameId).toBe('twenty-one');
    expect(otherHost.states.at(-1)?.code).toBe(otherRoom.code);
    const restored = await connect(guest.session.token);
    expect(restored.session.room).toMatchObject({ id: room.id, code: room.code, selectedGameId: 'discard' });
    expect(roomSchema.safeParse(restored.session.room).success).toBe(true);
  });
  it('valida o catálogo no servidor e não reaplica seleção repetida', async () => {
    const host = await connect(); await create(host);
    const unavailable = { action: 'select-game' as const, gameId: 'ludo' as 'discard' };
    expect(await send(host, unavailable)).toMatchObject({ ok: false, code: 'INVALID_PAYLOAD' });
    expect(await send(host, { action: 'select-game', gameId: 'poker' })).toMatchObject({
      ok: true, room: { selectedGameId: 'poker' },
    });
    const requestId = randomUUID();
    const first = await send(host, { action: 'select-game', gameId: 'twenty-one' }, requestId);
    expect(await send(host, { action: 'select-game', gameId: 'twenty-one' }, requestId)).toEqual(first);
    const sameSelection = await send(host, { action: 'select-game', gameId: 'twenty-one' });
    if (!first.ok || !sameSelection.ok) throw new Error('Selection failed');
    expect(sameSelection.room?.revision).toBe(first.room?.revision);
    expect(await send(host, { action: 'select-game', gameId: 'discard' }, requestId)).toMatchObject({ ok: false, code: 'COMMAND_CONFLICT' });
  });
  it('valida payload runtime, rejeita sala desconhecida e limita ações repetidas', async () => {
    const guest = await connect();
    expect(await send(guest, { action: 'create', nickname: ' ' })).toMatchObject({ ok: false, code: 'INVALID_PAYLOAD' });
    const malicious = { action: 'create' as const, nickname: 'Bardo', hostId: randomUUID() };
    expect(await send(guest, malicious)).toMatchObject({ ok: false, code: 'INVALID_PAYLOAD' });
    for (let index = 0; index < 60; index += 1) expect(await send(guest, { action: 'join', nickname: 'Bardo', code: 'ABCDEFGH' })).toMatchObject({ ok: false, code: 'ROOM_NOT_FOUND' });
    expect(await send(guest, { action: 'create', nickname: 'Bardo' })).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
  });
});

