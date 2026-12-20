import type {IncomingMessage,ServerResponse} from 'node:http';
import {z} from 'zod';
import {accountCredentialsSchema,accountPasswordSchema,accountProfileSchema,accountRegistrationSchema} from '@confrade/shared';
import {AccountError,AccountStore} from './store.ts';
import {allowedOrigin,WindowLimiter} from '../security.ts';

import type {RedisAccountStore} from '../vercel/accounts.ts';

type AccountOptions = {store: RedisAccountStore; limiter: {allow(key: string, limit: number, window: number): Promise<boolean>}; ip(request: IncomingMessage): string};

const cookieName='confraria_account_v1';
export function createAccountHttp(filename:string|undefined,origins:string[]|undefined,secureCookie=false,shared?:AccountOptions){
  const store=shared?.store??new AccountStore(filename);const limiter=shared?.limiter??new WindowLimiter();
  const cookie=(token:string,maxAge=604800)=>`${cookieName}=${token}; Path=/api/account; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookie?'; Secure':''}`;
  async function handle(request:IncomingMessage,response:ServerResponse,path:string){
    response.setHeader('Cache-Control','no-store');response.setHeader('Content-Type','application/json; charset=utf-8');
    const send=(status:number,data:unknown)=>{response.writeHead(status);response.end(JSON.stringify(data));};
    try{
      const ip=shared?.ip(request)??request.socket.remoteAddress??'unknown';
      if(!await limiter.allow('all:'+ip,120,60_000))throw new AccountError(429,'RATE_LIMITED');
      if(path==='/api/account/storage'&&request.method==='GET'){send(200,{persistent:Boolean(shared)||filename!==undefined&&filename!==':memory:'});return;}
      const token=request.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)??null;
      if(path==='/api/account'&&request.method==='GET'){send(200,{account:await store.current(token)});return;}
      if(request.method!=='POST'){response.setHeader('Allow','GET, POST');send(405,{code:'METHOD_NOT_ALLOWED'});return;}
      if(!request.headers.origin||!allowedOrigin(request.headers.origin,request.headers.host,origins))throw new AccountError(403,'ORIGIN_DENIED');
      if(request.headers['content-type']?.split(';')[0]!=='application/json')throw new AccountError(415,'INVALID_PAYLOAD');
      const auth=path==='/api/account/login'||path==='/api/account/register'||path==='/api/account/delete';
      if(!await limiter.allow((auth?'auth:':'change:')+ip,auth?20:40,60_000))throw new AccountError(429,'RATE_LIMITED');
      if(Number(request.headers['content-length']??0)>16_384){response.setHeader('Connection','close');request.resume();throw new AccountError(413,'INVALID_PAYLOAD');}
      const parts:Buffer[]=[];let size=0;const timer=setTimeout(()=>request.destroy(),5000);
      try{for await(const part of request){size+=part.length;if(size>16_384)throw new AccountError(413,'INVALID_PAYLOAD');parts.push(part);}}finally{clearTimeout(timer);}
      let body:unknown;try{body=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new AccountError(400,'INVALID_PAYLOAD');}
      if(path==='/api/account/register'||path==='/api/account/login'){
        const parsed=(path.endsWith('/register')?accountRegistrationSchema:accountCredentialsSchema).safeParse(body);if(!parsed.success)throw new AccountError(400,'INVALID_PAYLOAD');
        const data=parsed.data;
        // A handle-wide limit also covers attempts from multiple IP addresses.
        if(!await limiter.allow('handle:'+data.handle,10,60_000))throw new AccountError(429,'RATE_LIMITED');
        const result='profile' in data?await store.register(data.handle,data.password,accountProfileSchema.parse(data.profile)):await store.login(data.handle,data.password);
        response.setHeader('Set-Cookie',cookie(result.token));send(200,{account:result.account});return;
      }
      if(path==='/api/account/profile'){const parsed=accountProfileSchema.safeParse(body);if(!parsed.success)throw new AccountError(400,'INVALID_PAYLOAD');send(200,{account:await store.update(token,parsed.data)});return;}
      if(path==='/api/account/logout'){await store.logout(token);response.setHeader('Set-Cookie',cookie('',0));send(200,{account:null});return;}
      if(path==='/api/account/delete'){const parsed=z.object({password:accountPasswordSchema}).strict().safeParse(body);if(!parsed.success)throw new AccountError(400,'INVALID_PAYLOAD');await store.remove(token,parsed.data.password);response.setHeader('Set-Cookie',cookie('',0));send(200,{account:null});return;}
      send(404,{code:'NOT_FOUND'});
    }catch(error){if(error instanceof AccountError){if(error.status===429)response.setHeader('Retry-After','60');send(error.status,{code:error.code});}else send(503,{code:'BUSY'});}
  }
  return {handle,close:()=>store.close()};
}
