import {randomUUID} from 'node:crypto';
import {deserialize, serialize} from 'node:v8';
import {deflateRawSync, inflateRawSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {AvatarStore} from '../avatars.ts';
import {MemoryRoomRepository} from '../rooms/repository.ts';
import type {StoredRoom} from '../rooms/repository.ts';
import {RoomService} from '../rooms/service.ts';
import {MemorySessionStore} from '../sessions/store.ts';
import type {Session} from '../sessions/store.ts';
import type {TableMessage} from '@confrade/shared';
import type {RedisRest} from './redis.ts';

const expiration = 7 * 24 * 60 * 60;
const maxCheckpoint = 3_000_000;
const maxDecodedCheckpoint = 16_000_000;
const commit = [
  "local current = redis.call('GET', KEYS[1])",
  "if (current and string.sub(current, 1, 36) or '') ~= ARGV[1] then return 0 end",
  "redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]); return 1",
].join('\n');

export interface Snapshot {
  rooms: Map<string, StoredRoom>;
  sessions: Map<string, Session>;
  owners: Map<string, string>;
  seen: Map<string, number>;
  messages: TableMessage[];
}

export class ArcadeState {
  private readonly key: string;
  private cached: {version: string; snapshot: Snapshot} | undefined;

  private readonly redis: RedisRest;
  private readonly maxRooms: number;

  constructor(redis: RedisRest, maxRooms: number) {
    this.redis = redis;
    this.maxRooms = maxRooms;
    this.key = redis.key('arcade');
  }

  private async read(fresh = false) {
    const raw = await this.redis.command<string | null>('GET', this.key);
    const version = raw?.slice(0, 36) ?? '';
    if (!fresh && this.cached?.version === version) return this.cached;
    const snapshot = raw
      ? deserialize(inflateRawSync(Buffer.from(raw.slice(36), 'base64'), {maxOutputLength: maxDecodedCheckpoint})) as Snapshot
      : {rooms: new Map(), sessions: new Map(), owners: new Map(), seen: new Map(), messages: []};
    const current = {version, snapshot};
    if (!fresh) this.cached = current;
    return current;
  }

  private services(snapshot: Snapshot, options: ConstructorParameters<typeof RoomService>[2] = {}) {
    const avatars = new AvatarStore();
    const sessions = new MemorySessionStore(snapshot.sessions);
    const repository = new MemoryRoomRepository(snapshot.rooms);
    const rooms = new RoomService(repository, sessions, {...options, maxRooms: this.maxRooms, reconnectGrace: true, avatars});
    return {snapshot, sessions, rooms, avatars};
  }

  async view() {
    const {snapshot, version} = await this.read();
    return {...this.services(snapshot), version};
  }

  async update<T>(apply: (services: ReturnType<ArcadeState['services']>) => {value: T; changed?: boolean}): Promise<T> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const {snapshot, version} = await this.read(true);
      const events: unknown[] = [];
      const services = this.services(snapshot, {audit: event => events.push(event)});
      const {value, changed = true} = apply(services);
      if (!changed) return value;
      const serialized = serialize(snapshot);
      if (serialized.length > maxDecodedCheckpoint) throw new Error('Arcade state exceeds capacity');
      const encoded = randomUUID() + deflateRawSync(serialized).toString('base64');
      if (encoded.length > maxCheckpoint) throw new Error('Arcade state exceeds capacity');
      await Promise.all([...services.avatars.entries()].map(([id, data]) =>
        this.redis.command('SET', this.redis.key('avatar:' + id), data.toString('base64'), 'EX', expiration)));
      if (await this.redis.eval<number>(commit, [this.key], version, encoded, expiration) === 1) {
        for (const event of events) console.info('[room:audit]', JSON.stringify(event));
        return value;
      }
      await delay(12 + Math.random() * 24);
    }
    throw new Error('Concurrent Arcade updates');
  }

  async avatar(id: string) {
    const data = await this.redis.command<string | null>('GETEX', this.redis.key('avatar:' + id), 'EX', expiration);
    return data === null ? undefined : Buffer.from(data, 'base64');
  }
}
