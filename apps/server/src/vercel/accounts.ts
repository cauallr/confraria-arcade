import {randomBytes, timingSafeEqual} from 'node:crypto';
import type {AccountProfile} from '@confrade/shared';
import {AccountError, AccountPasswordHasher, tokenHash} from '../accounts/store.ts';
import type {RedisRest} from './redis.ts';

const ttl = 7 * 24 * 60 * 60;
interface Account {
  profile: AccountProfile;
  salt: string;
  password: string;
  sessions: {hash: string; expires: number}[];
}

const save = [
  "local current = redis.call('GET', KEYS[1]) or ''",
  "if current ~= ARGV[1] then return 0 end",
  "if current == '' and tonumber(redis.call('GET', KEYS[2]) or '0') >= 10000 then return -1 end",
  "if current == '' then redis.call('INCR', KEYS[2]) end",
  "if ARGV[2] == '' then redis.call('DEL', KEYS[1]); redis.call('DECR', KEYS[2])",
  "else redis.call('SET', KEYS[1], ARGV[2]) end",
  "if ARGV[3] ~= '' then redis.call('SET', KEYS[3], ARGV[3], 'EX', ARGV[4]) end",
  "for i = 4, #KEYS do redis.call('DEL', KEYS[i]) end",
  'return 1',
].join('\n');

export class RedisAccountStore {
  private readonly hasher = new AccountPasswordHasher();
  private readonly redis: RedisRest;
  constructor(redis: RedisRest) { this.redis = redis; }

  private accountKey(handle: string) { return this.redis.key('account:' + handle); }
  private tokenKey(hash: string) { return this.redis.key('account-session:' + hash); }

  private async load(handle: string) {
    const previous = await this.redis.command<string | null>('GET', this.accountKey(handle));
    return {previous: previous ?? '', row: previous ? JSON.parse(previous) as Account : undefined};
  }

  private async replace(handle: string, old: string, row: Account | null, revoked: string[], added?: string) {
    return this.redis.eval<number>(save, [
      this.accountKey(handle), this.redis.key('account-count'), this.tokenKey(added ?? 'unused'),
      ...revoked.map(hash => this.tokenKey(hash)),
    ], old, row ? JSON.stringify(row) : '', added ? handle : '', ttl);
  }

  private async issueSession(handle: string, previous: string, row: Account) {
    const token = randomBytes(32).toString('base64url');
    const hash = tokenHash(token);
    const now = Date.now();
    const keep = row.sessions.filter(session => session.expires > now).slice(0, 7);
    const revoked = row.sessions.filter(session => !keep.includes(session)).map(session => session.hash);
    row.sessions = [{hash, expires: now + ttl * 1000}, ...keep];
    const saved = await this.replace(handle, previous, row, revoked, hash);
    if (saved === -1) throw new AccountError(503, 'BUSY');
    if (saved === 0) return null;
    return {token, account: {handle, profile: row.profile}};
  }

  async register(handle: string, password: string, profile: AccountProfile) {
    if ((await this.load(handle)).row) throw new AccountError(409, 'HANDLE_TAKEN');
    const salt = randomBytes(16).toString('hex');
    const hash = await this.hasher.hash(password, salt);
    const saved = await this.issueSession(handle, '', {profile, salt, password: hash.toString('hex'), sessions: []});
    if (!saved) throw new AccountError(409, 'HANDLE_TAKEN');
    return saved;
  }

  async login(handle: string, password: string) {
    const original = (await this.load(handle)).row;
    const hash = await this.hasher.hash(password, original?.salt ?? '00000000000000000000000000000000');
    if (!original || !timingSafeEqual(hash, Buffer.from(original.password, 'hex'))) throw new AccountError(401, 'INVALID_CREDENTIALS');
    for (let attempt = 0; attempt < 4; attempt++) {
      const {previous, row} = await this.load(handle);
      if (!row || row.password !== original.password) throw new AccountError(401, 'INVALID_CREDENTIALS');
      const result = await this.issueSession(handle, previous, row);
      if (result) return result;
    }
    throw new AccountError(503, 'BUSY');
  }

  private async session(token: string | null) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const hash = tokenHash(token);
    const handle = await this.redis.command<string | null>('GET', this.tokenKey(hash));
    if (!handle) return null;
    const {previous, row} = await this.load(handle);
    if (!row?.sessions.some(session => session.hash === hash && session.expires > Date.now())) return null;
    return {handle, hash, previous, row};
  }

  async current(token: string | null) {
    const current = await this.session(token);
    return current ? {handle: current.handle, profile: current.row.profile} : null;
  }

  async update(token: string | null, profile: AccountProfile) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const session = await this.session(token);
      if (!session) throw new AccountError(401, 'SIGN_IN_REQUIRED');
      const {handle, previous, row} = session;
      if (await this.replace(handle, previous, {...row, profile}, [])) return {handle, profile};
    }
    throw new AccountError(503, 'BUSY');
  }

  async logout(token: string | null) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const session = await this.session(token);
      if (!session) return;
      const {handle, previous, row, hash} = session;
      if (await this.replace(handle, previous, {...row, sessions: row.sessions.filter(entry => entry.hash !== hash)}, [hash])) return;
    }
    throw new AccountError(503, 'BUSY');
  }

  async remove(token: string | null, password: string) {
    const original = await this.session(token);
    if (!original) throw new AccountError(401, 'SIGN_IN_REQUIRED');
    const hash = await this.hasher.hash(password, original.row.salt);
    if (!timingSafeEqual(hash, Buffer.from(original.row.password, 'hex'))) throw new AccountError(401, 'INVALID_CREDENTIALS');
    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await this.session(token);
      if (!current || current.row.password !== original.row.password) throw new AccountError(401, 'INVALID_CREDENTIALS');
      if (await this.replace(current.handle, current.previous, null, current.row.sessions.map(session => session.hash))) return;
    }
    throw new AccountError(503, 'BUSY');
  }

  close() {}
}
