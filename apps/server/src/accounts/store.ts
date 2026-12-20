import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {accountViewSchema} from '@confrade/shared';
import type {AccountProfile,AccountView} from '@confrade/shared';

const ttl=7*24*60*60*1000;
export const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
type AccountRow={handle:string;nickname:string;portrait:string|null;salt:string;password_hash:string};
export class AccountError extends Error {
  readonly status:number;readonly code:string;
  constructor(status:number,code:string){super(code);this.status=status;this.code=code;}
}
export class AccountPasswordHasher {
  private activeHashes=0;
  async hash(password:string,salt:string){
    if(this.activeHashes>=2)throw new AccountError(503,'BUSY');this.activeHashes++;
    try{return await new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024},(error,key)=>error?reject(error):resolve(key)));}
    finally{this.activeHashes--;}
  }
}

export class AccountStore {
  private readonly db:DatabaseSync;
  private readonly hasher = new AccountPasswordHasher();
  constructor(filename=':memory:'){
    this.db=new DatabaseSync(filename,{timeout:3000});
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS accounts(handle TEXT PRIMARY KEY,nickname TEXT NOT NULL,portrait TEXT,salt TEXT NOT NULL,password_hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS account_sessions(token_hash TEXT PRIMARY KEY,handle TEXT NOT NULL REFERENCES accounts(handle) ON DELETE CASCADE,expires INTEGER NOT NULL,created INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS account_session_owner ON account_sessions(handle);`);
  }
  close(){this.db.close();}
  private row(handle:string){return this.db.prepare('SELECT * FROM accounts WHERE handle=?').get(handle) as AccountRow|undefined;}
  private view(row:AccountRow):AccountView{return accountViewSchema.parse({handle:row.handle,profile:{nickname:row.nickname,portrait:row.portrait}});}
  private session(row:AccountRow){
    const now=Date.now();this.db.prepare('DELETE FROM account_sessions WHERE expires<=?').run(now);
    // At most eight active devices per profile, with no coupling to game sessions.
    this.db.prepare('DELETE FROM account_sessions WHERE handle=? AND token_hash NOT IN (SELECT token_hash FROM account_sessions WHERE handle=? ORDER BY created DESC LIMIT 7)').run(row.handle,row.handle);
    const token=randomBytes(32).toString('base64url');this.db.prepare('INSERT INTO account_sessions VALUES(?,?,?,?)').run(tokenHash(token),row.handle,now+ttl,now);return {token,account:this.view(row)};
  }
  async register(handle:string,password:string,profile:AccountProfile){
    if(this.row(handle))throw new AccountError(409,'HANDLE_TAKEN');
    const salt=randomBytes(16).toString('hex');const hash=await this.hasher.hash(password,salt);
    if(this.row(handle))throw new AccountError(409,'HANDLE_TAKEN');
    if(Number(this.db.prepare('SELECT COUNT(*) AS n FROM accounts').get()!.n)>=10000)throw new AccountError(503,'BUSY');
    this.db.prepare('INSERT INTO accounts VALUES(?,?,?,?,?)').run(handle,profile.nickname,profile.portrait,salt,hash.toString('hex'));return this.session(this.row(handle)!);
  }
  async login(handle:string,password:string){
    const row=this.row(handle);const hash=await this.hasher.hash(password,row?.salt??'00000000000000000000000000000000');
    if(!row||!timingSafeEqual(hash,Buffer.from(row.password_hash,'hex'))||this.row(handle)?.password_hash!==row.password_hash)throw new AccountError(401,'INVALID_CREDENTIALS');return this.session(row);
  }
  current(token:string|null){if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;const row=this.db.prepare('SELECT a.* FROM accounts a JOIN account_sessions s ON a.handle=s.handle WHERE s.token_hash=? AND s.expires>?').get(tokenHash(token),Date.now()) as AccountRow|undefined;return row?this.view(row):null;}
  update(token:string|null,profile:AccountProfile){const account=this.current(token);if(!account)throw new AccountError(401,'SIGN_IN_REQUIRED');this.db.prepare('UPDATE accounts SET nickname=?,portrait=? WHERE handle=?').run(profile.nickname,profile.portrait,account.handle);return this.view(this.row(account.handle)!);}
  logout(token:string|null){if(token)this.db.prepare('DELETE FROM account_sessions WHERE token_hash=?').run(tokenHash(token));}
  async remove(token:string|null,password:string){const account=this.current(token);if(!account)throw new AccountError(401,'SIGN_IN_REQUIRED');const row=this.row(account.handle)!;const hash=await this.hasher.hash(password,row.salt);if(!timingSafeEqual(hash,Buffer.from(row.password_hash,'hex'))||this.current(token)?.handle!==account.handle||this.row(account.handle)?.password_hash!==row.password_hash)throw new AccountError(401,'INVALID_CREDENTIALS');this.db.prepare('DELETE FROM accounts WHERE handle=?').run(account.handle);}
}
