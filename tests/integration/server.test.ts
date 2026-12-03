import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents, PingResponse } from '@confrade/shared';
import { createArcadeServer } from '../../apps/server/src/app.js';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';

describe('HTTP + Socket.IO reais', () => {
  let app: ReturnType<typeof createArcadeServer>;
  let url: string;
  const clients: Socket<ServerToClientEvents, ClientToServerEvents>[] = [];
  beforeEach(async () => {
    app = createArcadeServer({ lanUrls: ['http://192.168.1.10:5173'] });
    await new Promise<void>((resolve) => app.httpServer.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(app.httpServer.address() as AddressInfo).port}`;
  });
  afterEach(async () => { clients.splice(0).forEach((client) => client.disconnect()); await app.close(); });
  async function connect(transport: 'websocket' | 'polling' = 'websocket') {
    const client: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, { autoConnect: false, transports: [transport], reconnection: false, forceNew: true });
    clients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once('foundation:ready', (info) => { expect(info.protocolVersion).toBe(1); resolve(); });
      client.once('connect_error', reject);
      client.connect();
    });
    return client;
  }
  it('retorna saúde e descoberta LAN, sem cache', async () => {
    const health = await fetch(`${url}/api/health`);
    expect(health.headers.get('cache-control')).toBe('no-store');
    expect(await health.json()).toEqual({ status: 'ok', name: 'CONFRARIA ARCADE', delivery: 8 });
    expect(await (await fetch(`${url}/api/network`)).json()).toEqual({ urls: ['http://192.168.1.10:5173'] });
    expect((await fetch(`${url}/api/missing`)).status).toBe(404);
    expect((await fetch(`${url}/api/health`, { method: 'POST' })).status).toBe(405);
    expect((await fetch(`${url}//[`)).status).toBe(400);
    expect((await fetch(`${url}/api/health`)).status).toBe(200);
  });
  it.each(['websocket', 'polling'] as const)('troca evento real via %s', async (transport) => {
    const client = await connect(transport);
    const requestId = randomUUID();
    expect(await client.timeout(2000).emitWithAck('foundation:ping', { requestId })).toMatchObject({ ok: true, requestId });
  });
  it('responde apenas ao solicitante entre duas conexões simultâneas', async () => {
    const [first, second] = await Promise.all([connect(), connect()]);
    const ids = [randomUUID(), randomUUID()];
    const results = await Promise.all([first.timeout(2000).emitWithAck('foundation:ping', { requestId: ids[0]! }), second.timeout(2000).emitWithAck('foundation:ping', { requestId: ids[1]! })]);
    expect(results[0]).toMatchObject({ requestId: ids[0] });
    expect(results[1]).toMatchObject({ requestId: ids[1] });
    expect(first.id).not.toBe(second.id);
  });
  it('rejeita payload malformado e sobrevive a evento sem acknowledgement', async () => {
    const client = await connect();
    // Simulates an untyped/malicious client across the real wire.
    const response = await new Promise<PingResponse>((resolve) => {
      client.emit('foundation:ping', { requestId: 'invalid' }, resolve);
    });
    expect(response).toEqual({ ok: false, code: 'INVALID_PAYLOAD' });
    client.emit('foundation:ping', { requestId: randomUUID() }, undefined as unknown as (response: PingResponse) => void);
    expect(await client.timeout(2000).emitWithAck('foundation:ping', { requestId: randomUUID() })).toMatchObject({ ok: true });
  });
});
