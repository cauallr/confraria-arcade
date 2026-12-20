import {timingSafeEqual} from 'node:crypto';
import {RedisAccountStore} from './vercel/accounts.ts';
import type {RedisRest} from './vercel/redis.ts';
import {registerVercelRooms, visitorIp} from './vercel/transport.ts';
import {securityLimitsSchema} from './security.ts';
import {allowedOrigin} from './security.ts';
import type {SecurityLimits} from './security.ts';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import sirv from 'sirv';
import { pingRequestSchema } from '@confrade/shared';
import type { DiscardConfig, Card, ClientToServerEvents, ServerToClientEvents,RuneCard } from '@confrade/shared';
import { registerRooms } from './rooms/transport.ts';
import {createAccountHttp} from './accounts/http.ts';

export interface AppOptions { cloud?: {redis: RedisRest; cronSecret?: string}; publicHttps?:boolean;accountDatabase?:string;secureAccountCookie?:boolean;limits?:Partial<SecurityLimits>;allowedOrigins?:string[]; lanUrls?: string[]; webDirectory?: string; deckFactory?: () => Card[];now?:()=>number;discardDeckFactory?:(players:number,settings:DiscardConfig)=>RuneCard[] }

export function createArcadeServer(options: AppOptions = {}) {
  const cloud = options.cloud;
  const accounts=createAccountHttp(options.accountDatabase,options.allowedOrigins,options.secureAccountCookie, cloud ? {
    store: new RedisAccountStore(cloud.redis), ip: visitorIp,
    limiter: {allow: (key, limit, window) => cloud.redis.allow('account:' + key, limit, window)},
  } : undefined);
  const staticHandler = options.webDirectory ? sirv(options.webDirectory, { single: true, dev: false }) : undefined;
  const httpServer = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');response.setHeader('Referrer-Policy','no-referrer');response.setHeader('X-Frame-Options','DENY');
    if(options.publicHttps)response.setHeader('Strict-Transport-Security','max-age=31536000');
    if(options.webDirectory)response.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; media-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    let path: string;
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const routed = cloud && (url.pathname === '/api/arcade' || url.pathname === '/') ? url.searchParams.get('__arcade_path') : null;
      path = routed?.startsWith('/api/') ? routed : url.pathname;
    }
    catch { response.writeHead(400).end(); return; }
    if (cloud && path === '/api/arcade/tick') {
      response.setHeader('Cache-Control', 'no-store');
      const received = Buffer.from(request.headers.authorization ?? '');
      const expected = Buffer.from('Bearer ' + (cloud.cronSecret ?? ''));
      if (request.method !== 'GET' || !cloud.cronSecret || received.length !== expected.length || !timingSafeEqual(received, expected)) {
        response.writeHead(401).end(); return;
      }
      try { await distributed!.tick(); response.writeHead(204).end(); }
      catch { response.writeHead(503).end(); }
      return;
    }
    if (cloud && path === '/api/health') {
      try { await cloud.redis.command('PING'); }
      catch { response.writeHead(503, {'Cache-Control': 'no-store'}).end(); return; }
    }
    if(path==='/api/account'||path.startsWith('/api/account/')){void accounts.handle(request,response,path);return;}
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const portrait=/^\/api\/avatars\/([a-f0-9]{64})[.]jpg$/.exec(path);
    if(portrait){let bytes:Buffer|undefined;try {bytes=await roomLifecycle.avatar(portrait[1]!);}catch{response.writeHead(503).end();return;}if(!bytes){response.writeHead(404).end();return;}response.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cache-Control':'private, max-age=3600'});response.end(request.method==='HEAD'?undefined:bytes);return;}
    const data = path === '/api/health'
      ? { status: 'ok', name: 'CONFRARIA ARCADE', delivery: 8 }
      : path === '/api/network' ? { urls: options.lanUrls ?? [] } : undefined;
    if (data) {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : JSON.stringify(data));
    } else if (!path.startsWith('/api/') && staticHandler) {
      staticHandler(request, response, () => { response.writeHead(404).end(); });
    } else {
      response.writeHead(404).end();
    }
  });
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    maxHttpBufferSize: 16_384,
    allowRequest:(request,callback)=>callback(null,allowedOrigin(request.headers.origin,request.headers.host,options.allowedOrigins)),
    serveClient: false,
    ...(cloud ? {transports: ['websocket'] as const} : {}),
    // Same-origin client via Vite proxy (development) or Node (production).
  });
  // Vercel can forward the Socket.IO suffix without the Function route prefix.
  if (cloud) httpServer.prependListener('upgrade', request => {
    if (request.url?.startsWith('/api/arcade/socket.io/')) request.url = request.url.slice('/api/arcade'.length);
  });
  const distributed = cloud ? registerVercelRooms(io, cloud.redis, securityLimitsSchema.parse(options.limits ?? {})) : undefined;
  const roomLifecycle=distributed ?? registerRooms(io, options);
  io.on('connection', (socket) => {
    socket.emit('foundation:ready', { name: 'CONFRARIA ARCADE', protocolVersion: 1 });
    socket.on('foundation:ping', (payload, acknowledge) => {
      if (typeof acknowledge !== 'function') return;
      if (distributed && !distributed.allowPing(socket.id)) { acknowledge({ok:false, code:'RATE_LIMITED'}); return; }
      const result = pingRequestSchema.safeParse(payload);
      acknowledge(result.success
        ? { ok: true, requestId: result.data.requestId, serverTime: new Date().toISOString() }
        : { ok: false, code: 'INVALID_PAYLOAD' });
    });
  });
  return { httpServer, io, close: () => new Promise<void>((resolve, reject) => {
    roomLifecycle.close();
    io.close((error?: Error) => {accounts.close();if(error)reject(error);else resolve();});
  }) };
}
