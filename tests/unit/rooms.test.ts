import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { nicknameSchema, roomCodeSchema, roomCommandSchema, roomSchema } from '@confrade/shared';
import type { Member } from '@confrade/shared';
import { MemoryRoomRepository } from '../../apps/server/src/rooms/repository.js';
import { MemorySessionStore } from '../../apps/server/src/sessions/store.js';
import { generateRoomCode, RoomService } from '../../apps/server/src/rooms/service.js';

describe('contratos de sala', () => {
  it('normaliza código e apelido sem impor unicidade de nomes', () => {
    expect(nicknameSchema.parse('  Bardo 🪕  ')).toBe('Bardo 🪕');
    expect(roomCodeSchema.parse(' abcdefgh ')).toBe('ABCDEFGH');
  });
  it.each(['', '   ', 'x'.repeat(25), 'Nome\nFalso', '\u200b'])('rejeita apelido inválido %j', (nickname) => {
    expect(nicknameSchema.safeParse(nickname).success).toBe(false);
  });
  it('rejeita tentativa de informar papel ou identidade do ator', () => {
    expect(roomCommandSchema.safeParse({ action: 'create', requestId: randomUUID(), nickname: 'Bardo', hostId: randomUUID() }).success).toBe(false);
    expect(roomCommandSchema.safeParse({ action: 'close', requestId: randomUUID(), actorId: randomUUID() }).success).toBe(false);
  });
  it('gera códigos compatíveis e sem colisões na amostra', () => {
    const codes = Array.from({ length: 500 }, generateRoomCode);
    expect(new Set(codes).size).toBe(codes.length);
    codes.forEach((code) => expect(roomCodeSchema.safeParse(code).success).toBe(true));
  });
});
describe('sessão e domínio em memória', () => {
  it('não adota tokens desconhecidos escolhidos pelo cliente', () => {
    const store = new MemorySessionStore();
    const chosen = 'a'.repeat(64);
    const { session } = store.connect(chosen, 'socket-1');
    expect(session.token).not.toBe(chosen);
    expect(store.connect(session.token, 'socket-2').session.id).toBe(session.id);
    expect(store.connect(undefined, 'socket-3').session.id).not.toBe(session.id);
  });
  it('trata colisões sem sobrescrever salas e rejeita conexão substituída', () => {
    const store = new MemorySessionStore();
    const repo = new MemoryRoomRepository();
    const service = new RoomService(repo, store, { codeGenerator: () => 'ABCDEFGH' });
    const first = store.connect(null, 's1').session;
    const second = store.connect(null, 's2').session;
    service.execute(first, 's1', { action: 'create', nickname: 'Mestre', requestId: randomUUID() });
    expect(service.execute(second, 's2', { action: 'create', nickname: 'Outro', requestId: randomUUID() }).response).toMatchObject({ ok: false, code: 'INTERNAL_ERROR' });
    store.connect(first.token, 's3');
    expect(service.execute(first, 's1', { action: 'close', requestId: randomUUID() }).response).toMatchObject({ ok: false, code: 'SESSION_REPLACED' });
    const storedMember = repo.get('ABCDEFGH')!.members.get(first.id)! as Member & { privateNote: string };
    storedMember.privateNote = 'segredo-interno';
    const snapshot = service.snapshot('ABCDEFGH');
    expect(roomSchema.safeParse(snapshot).success).toBe(true);
    expect(JSON.stringify(snapshot)).not.toContain(first.token);
    expect(JSON.stringify(snapshot)).not.toContain('segredo-interno');
    expect(snapshot?.hostId).toBe(first.id);
  });
});
