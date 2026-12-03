import {afterEach,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {AddressInfo} from 'node:net';
import {io} from 'socket.io-client';
import type {Socket} from 'socket.io-client';
import type {ClientToServerEvents,RoomCommand,RoomInput,ServerToClientEvents,SessionReady} from '@confrade/shared';
import {createArcadeServer} from '../../apps/server/src/app.js';
import type {AppOptions} from '../../apps/server/src/app.js';
type Client={socket:Socket<ServerToClientEvents,ClientToServerEvents>;ready:SessionReady};
describe('limites e origem em sockets reais',()=>{
  const apps:ReturnType<typeof createArcadeServer>[]=[];const clients:Client['socket'][]=[];
  afterEach(async()=>{clients.splice(0).forEach(c=>c.disconnect());await Promise.all(apps.splice(0).map(app=>app.close()));});
  async function server(options:AppOptions={}){const app=createArcadeServer(options);apps.push(app);await new Promise<void>(resolve=>app.httpServer.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;}
  async function connect(url:string,token?:string){const socket:Client['socket']=io(url,{transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true,auth:{token}});clients.push(socket);const ready=await new Promise<SessionReady>((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});return {socket,ready};}
  const send=(c:Client,input:RoomInput)=>c.socket.timeout(2000).emitWithAck('room:command',{...input,requestId:randomUUID()});
  it('payload inválido e evento sem ack também consomem o limite, sem derrubar o servidor',async()=>{
    const url=await server({limits:{eventsPerSocket:3}});const a=await connect(url);
    expect(await a.socket.timeout(2000).emitWithAck('room:command',{requestId:'segredo-nunca-ecoado'.repeat(5)} as RoomCommand)).toMatchObject({ok:false,code:'INVALID_PAYLOAD',requestId:''});
    a.socket.emit('foundation:ping',{requestId:'invalid'},undefined as never);
    expect(await a.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()})).toMatchObject({ok:true});
    expect(await a.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()})).toEqual({ok:false,code:'RATE_LIMITED'});
    expect((await fetch(url+'/api/health')).status).toBe(200);
  });
  it('limite por IP não é contornado abrindo outra sessão',async()=>{
    const url=await server({limits:{eventsPerIp:2}});const a=await connect(url);await a.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()});await a.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()});const b=await connect(url);expect(await b.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()})).toEqual({ok:false,code:'RATE_LIMITED'});
  });
  it('limita novas sessões/conexões e permite takeover da identidade ativa no limite',async()=>{
    const url=await server({limits:{maxConnections:1,maxSessions:1}});const a=await connect(url);await expect(connect(url)).rejects.toThrow('SERVER_BUSY');const b=await connect(url,a.ready.token);expect(b.ready.participantId).toBe(a.ready.participantId);await expect.poll(()=>a.socket.connected).toBe(false);expect(await b.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()})).toMatchObject({ok:true});
  });
  it('limita salas sem apagar as existentes e aplica teto de criação por origem',async()=>{
    const url=await server({limits:{maxRooms:1}});const a=await connect(url);const b=await connect(url);expect(await send(a,{action:'create',nickname:'Mestre'})).toMatchObject({ok:true});expect(await send(b,{action:'create',nickname:'Outro'})).toMatchObject({ok:false,code:'SERVER_BUSY'});await send(a,{action:'close'});expect(await send(b,{action:'create',nickname:'Outro'})).toMatchObject({ok:true});
    const limitedUrl=await server({limits:{createsPerMinute:1}});const c=await connect(limitedUrl);await send(c,{action:'create',nickname:'Mestre'});await send(c,{action:'close'});expect(await send(c,{action:'create',nickname:'Mestre'})).toMatchObject({ok:false,code:'RATE_LIMITED'});
  });
  it('recusa Origin externo e oferece cabeçalhos de produção sem permitir inline script',async()=>{
    const webDirectory=resolve('.cache/qa/security-web');mkdirSync(webDirectory,{recursive:true});writeFileSync(resolve(webDirectory,'index.html'),'<!doctype html><title>Security fixture</title>');
    const url=await server({allowedOrigins:['https://mesa.exemplo'],webDirectory});
    const page=await fetch(url);expect(page.status).toBe(200);expect(await page.text()).toContain('Security fixture');
    const denied=await fetch(url+'/socket.io/?EIO=4&transport=polling',{headers:{Origin:'https://mesa.exemplo.evil'}});expect(denied.status).toBe(403);
    const health=await fetch(url+'/api/health');expect(health.headers.get('x-frame-options')).toBe('DENY');expect(health.headers.get('referrer-policy')).toBe('no-referrer');expect(health.headers.get('content-security-policy')).toContain("script-src 'self';");expect(health.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");expect(health.headers.get('content-security-policy')).not.toContain("script-src 'self' 'unsafe-inline'");
  });
  it('HTTPS externo usa HSTS e não aceita origem falsificada nem localhost por ser proxy',async()=>{
    const url=await server({publicHttps:true,allowedOrigins:['https://confraria.onrender.com']});expect((await fetch(url+'/api/health')).headers.get('strict-transport-security')).toBe('max-age=31536000');expect(await(await fetch(url+'/api/network')).json()).toEqual({urls:[]});
    expect((await fetch(url+'/socket.io/?EIO=4&transport=polling',{headers:{Origin:'https://confraria.onrender.com'}})).status).toBe(200);
    for(const origin of ['http://localhost:10000','https://confraria.onrender.com.evil'])expect((await fetch(url+'/socket.io/?EIO=4&transport=polling',{headers:{Origin:origin,'X-Forwarded-Host':'confraria.onrender.com','X-Forwarded-Proto':'https','X-Forwarded-For':'127.0.0.1'}})).status).toBe(403);
  });
  it('mensagem acima de 16 KiB desconecta somente o emissor; outros continuam operacionais',async()=>{
    const url=await server();const a=await connect(url);const b=await connect(url);a.socket.emit('room:command',{action:'create',requestId:randomUUID(),nickname:'x'.repeat(20_000)},()=>{});await expect.poll(()=>a.socket.connected).toBe(false);expect(await b.socket.timeout(2000).emitWithAck('foundation:ping',{requestId:randomUUID()})).toMatchObject({ok:true});
  });
  it('compartilha miniatura por identificador, sem repetir base64 no estado, e rejeita fotos inválidas',async()=>{
    const url=await server();const a=await connect(url);const b=await connect(url);
    const data='data:image/jpeg;base64,'+Buffer.from([255,216,255,192,0,11,8,0,96,0,96,1,1,17,0,255,218,0,8,255,217]).toString('base64');
    const created=await send(a,{action:'create',nickname:'Retrato',avatarData:data});if(!created.ok||!created.room)throw new Error('create failed');
    const member=created.room.members[0]!;expect(member.avatarId).toMatch(/^[a-f0-9]{64}$/);expect(JSON.stringify(created)).not.toContain('base64');
    const joined=await send(b,{action:'join',nickname:'Convidado',code:created.room.code});expect(joined).toMatchObject({ok:true,room:{members:[{avatarId:member.avatarId},{avatarId:null}]}});
    const response=await fetch(url+`/api/avatars/${member.avatarId}.jpg`);expect(response.status).toBe(200);expect(response.headers.get('content-type')).toBe('image/jpeg');expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(data.split(',')[1]!,'base64'));
    const head=await fetch(url+`/api/avatars/${member.avatarId}.jpg`,{method:'HEAD'});expect(head.status).toBe(200);expect(await head.text()).toBe('');expect((await fetch(url+'/api/avatars/'+'0'.repeat(64)+'.jpg')).status).toBe(404);
    expect(await send(b,{action:'join',nickname:'Convidado',code:created.room.code,avatarData:'data:image/svg+xml;base64,PHN2Zz4='})).toMatchObject({ok:false,code:'INVALID_PAYLOAD'});
  });
});
