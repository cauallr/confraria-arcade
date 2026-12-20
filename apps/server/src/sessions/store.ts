import { randomBytes, randomUUID } from 'node:crypto';
import { sessionTokenSchema } from '@confrade/shared';
import type { RoomErrorCode } from '@confrade/shared';

export interface CommandReceipt { fingerprint: string; error: RoomErrorCode | null }
export interface Session {
  id: string; token: string; socketId: string; roomCode: string | null;
  receipts: Map<string, CommandReceipt>; commandTimes: number[];
}

export class MemorySessionStore {
  private readonly byToken = new Map<string, Session>();
  private readonly byId: Map<string, Session>;
  constructor(byId = new Map<string, Session>()) {
    this.byId = byId;
    for (const session of byId.values()) this.byToken.set(session.token, session);
  }

  activeSocket(token:unknown){const parsed=sessionTokenSchema.safeParse(token);return parsed.success?this.byToken.get(parsed.data)?.socketId??null:null;}
  canConnect(token:unknown,maximum:number){const parsed=sessionTokenSchema.safeParse(token);return this.byId.size<maximum||(parsed.success&&this.byToken.has(parsed.data));}

  connect(token: unknown, socketId: string): { session: Session; previousSocketId: string | null } {
    const parsed = sessionTokenSchema.safeParse(token);
    let session = parsed.success ? this.byToken.get(parsed.data) : undefined;
    const previousSocketId = session?.socketId || null;
    if (!session) {
      session = { id: randomUUID(), token: randomBytes(32).toString('hex'), socketId, roomCode: null, receipts: new Map(), commandTimes: [] };
      this.byToken.set(session.token, session);
      this.byId.set(session.id, session);
    }
    session.socketId = socketId;
    return { session, previousSocketId };
  }

  get(id: string) { return this.byId.get(id); }
}
