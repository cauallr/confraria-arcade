import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, GameView, Room, RoomInput, RoomResponse, ServerToClientEvents, SessionReady } from '@confrade/shared';
import { createArcadeServer } from '../../apps/server/src/app.js';
import { orderedDeck } from '../fixtures/cards.js';

type Client = { socket: Socket<ServerToClientEvents, ClientToServerEvents>; ready: SessionReady; views: GameView[]; rooms: Room[] };
describe('Blackjack pela rede: autorização, rodada e privacidade', () => {
  let app: ReturnType<typeof createArcadeServer>; let url: string;
  const clients: Client[] = [];
  beforeEach(async () => {
    app = createArcadeServer({ deckFactory: () => orderedDeck(['10','9','10','7','7','7','4']) });
    await new Promise<void>((resolve) => app.httpServer.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(app.httpServer.address() as AddressInfo).port}`;
  });
  afterEach(async () => { clients.splice(0).forEach((client) => client.socket.disconnect()); await app.close(); });
  async function connect(token?: string): Promise<Client> {
    const socket: Client['socket'] = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, autoConnect: false, auth: { token } });
    const views: GameView[] = []; const rooms: Room[] = [];
    socket.on('game:state', (view) => views.push(view)); socket.on('room:state', (room) => rooms.push(room));
    const ready = await new Promise<SessionReady>((resolve, reject) => { socket.once('session:ready', resolve); socket.once('connect_error', reject); socket.connect(); });
    const client = { socket, ready, views, rooms }; clients.push(client); return client;
  }
  async function send(client: Client, input: RoomInput, requestId = randomUUID()): Promise<RoomResponse> { return client.socket.timeout(3000).emitWithAck('room:command', { ...input, requestId }); }
  async function prepare() {
    const [host, guest, spectator] = await Promise.all([connect(),connect(),connect()]);
    const created = await send(host, { action: 'create', nickname: 'Mestre' });
    if (!created.ok || !created.room) throw new Error('Create failed');
    const code = created.room.code;
    await send(guest, { action: 'join', code, nickname: 'Bardo' }); await send(spectator, { action: 'join', code, nickname: 'Espectador' });
    await send(host, { action: 'decide', targetId: guest.ready.participantId, approve: true });
    const selection = await send(host, { action: 'select-game', gameId: 'twenty-one' });
    if (!selection.ok || !selection.room) throw new Error('Select failed');
    return { host, guest, spectator, room: selection.room };
  }
  async function start(host: Client, guest: Client, room: Room) {
    const result = await send(host, { action: 'start-round', playerIds: [host.ready.participantId, guest.ready.participantId], expectedRoomRevision: room.revision });
    if (!result.ok || !result.room?.round) throw new Error('Start failed');
    await expect.poll(() => host.views.at(-1)?.round?.id).toBe(result.room.round.id);
    return result.room;
  }
  it('dois jogadores terminam uma rodada e espectador nunca recebe mãos privadas', async () => {
    const { host, guest, spectator, room } = await prepare();
    const started = await start(host, guest, room); const round = started.round!;
    await expect.poll(() => guest.views.at(-1)?.hand?.total).toBe(16);
    expect(host.views.at(-1)?.hand?.total).toBe(17); expect(spectator.views.at(-1)?.hand).toBeNull();
    expect(round.dealer.cards).toHaveLength(1); expect(round.dealer.total).toBeNull();
    expect(round.players.every((player) => !('cards' in player) && !('total' in player))).toBe(true);
    const hit = await send(host, { action: 'game-action', move: 'hit', roundId: round.id, expectedRevision: round.revision });
    if (!hit.ok || !hit.room?.round) throw new Error('Hit failed');
    expect(hit.room.round.currentPlayerId).toBe(guest.ready.participantId);
    const stop = await send(guest, { action: 'game-action', move: 'stand', roundId: round.id, expectedRevision: hit.room.round.revision });
    expect(stop).toMatchObject({ ok: true, room: { round: { phase: 'finished', players: [expect.objectContaining({ result: 'win' }),expect.objectContaining({ result: 'loss' })] } } });
    await expect.poll(() => spectator.views.at(-1)?.round?.phase).toBe('finished');
    expect(spectator.views.every((view) => view.hand === null)).toBe(true);
    expect(host.views.at(-1)?.hand?.cards).not.toEqual(guest.views.at(-1)?.hand?.cards);
    expect(host.rooms.every((entry) => !entry.round || entry.round.players.every((player) => !('cards' in player)))).toBe(true);
  });
  it('rejeita ator forjado, fora da vez, revisão velha, espectador e troca em andamento', async () => {
    const { host, guest, spectator, room } = await prepare(); const started = await start(host, guest, room); const round = started.round!;
    const command = { action: 'game-action' as const, move: 'hit' as const, roundId: round.id, expectedRevision: round.revision };
    expect(await send(guest, command)).toMatchObject({ ok: false, code: 'NOT_YOUR_TURN' });
    expect(await send(spectator, command)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(await send(guest, { ...command, actorId: host.ready.participantId } as typeof command)).toMatchObject({ ok: false, code: 'INVALID_PAYLOAD' });
    expect(await send(host, { action: 'select-game', gameId: 'discard' })).toMatchObject({ ok: false, code: 'ROUND_IN_PROGRESS' });
    expect(await send(host, { action: 'return-lobby' })).toMatchObject({ ok: false, code: 'ROUND_IN_PROGRESS' });
    const requestId = randomUUID(); const first = await send(host, command, requestId);
    expect(await send(host, command, requestId)).toEqual(first);
    expect(await send(host, command)).toMatchObject({ ok: false, code: 'STALE_STATE' });
  });
  it('host escolhe roster, rejeita não aprovados e só reinicia após fim', async () => {
    const { host, guest, spectator, room } = await prepare();
    expect(await send(guest, { action: 'start-round', playerIds: [guest.ready.participantId], expectedRoomRevision: room.revision })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
    expect(await send(host, { action: 'start-round', playerIds: [spectator.ready.participantId], expectedRoomRevision: room.revision })).toMatchObject({ ok: false, code: 'INVALID_ROSTER' });
    expect(await send(host, { action: 'start-round', playerIds: [host.ready.participantId], expectedRoomRevision: room.revision - 1 })).toMatchObject({ ok: false, code: 'STALE_STATE' });
    const started = await start(host, guest, room);
    expect(await send(host, { action: 'start-round', playerIds: [host.ready.participantId], expectedRoomRevision: started.revision })).toMatchObject({ ok: false, code: 'ROUND_IN_PROGRESS' });
    const stopped = await send(host, { action: 'game-action', move: 'stand', roundId: started.round!.id, expectedRevision: started.round!.revision });
    if (!stopped.ok || !stopped.room?.round) throw new Error('Stand failed');
    const finished = await send(guest, { action: 'game-action', move: 'stand', roundId: started.round!.id, expectedRevision: stopped.room.round.revision });
    if (!finished.ok || !finished.room?.round) throw new Error('Finish failed');
    const restarted = await start(host, guest, finished.room);
    expect(restarted.code).toBe(room.code); expect(restarted.round?.number).toBe(2); expect(restarted.round?.id).not.toBe(started.round!.id);
  });
  it('desconexão e saída desistem da mão, retorno aprovado só joga na próxima', async () => {
    const { host, guest, spectator, room } = await prepare(); const started = await start(host, guest, room);
    host.socket.disconnect();
    await expect.poll(() => guest.views.at(-1)?.round?.currentPlayerId).toBe(guest.ready.participantId);
    const returned = await connect(host.ready.token);
    expect(returned.views.at(-1)?.hand).toBeNull();
    expect(returned.ready.room?.round?.players.find((player) => player.id === host.ready.participantId)?.status).toBe('withdrawn');
    // Approval of a late spectator does not insert them into the frozen roster.
    await send(returned, { action: 'decide', targetId: spectator.ready.participantId, approve: true });
    expect(spectator.views.at(-1)?.hand).toBeNull();
    expect(await send(guest, { action: 'leave' })).toMatchObject({ ok: true, room: null });
    await expect.poll(() => returned.views.at(-1)?.round?.phase).toBe('finished');
    expect(returned.views.at(-1)?.round?.players.every((player) => player.result === 'loss')).toBe(true);
    expect(started.round?.players).toHaveLength(2);
  });
});
