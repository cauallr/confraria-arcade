import {afterEach,describe,it,expect,vi} from 'vitest';
import type {AddressInfo} from 'node:net';
import {createArcadeServer} from '../../apps/server/src/app.js';
import {AccountStore} from '../../apps/server/src/accounts/store.js';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';

const password='uma frase secreta da confraria';
const profile={nickname:'Bardo',portrait:null};
describe('cadastro opcional separado da sessão da mesa',()=>{
  const apps:ReturnType<typeof createArcadeServer>[]=[];afterEach(async()=>{await Promise.all(apps.splice(0).map(a=>a.close()));});
  async function server(){const app=createArcadeServer();apps.push(app);await new Promise<void>(r=>app.httpServer.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+(app.httpServer.address() as AddressInfo).port;}
  async function post(url:string,action:string,body:unknown,cookie?:string,origin=url){return fetch(url+'/api/account/'+action,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});}
  it('registra, autentica, edita, sai e revoga o cookie sem expor hash/senha',async()=>{
    const url=await server();expect(await(await fetch(url+'/api/account')).json()).toEqual({account:null});
    const registered=await post(url,'register',{handle:'bardo_rpg',password,profile});expect(registered.status).toBe(200);const cookie=registered.headers.get('set-cookie')!.split(';')[0]!;expect(registered.headers.get('set-cookie')).toContain('HttpOnly');expect(registered.headers.get('set-cookie')).toContain('SameSite=Strict');expect(registered.headers.get('set-cookie')).toContain('Path=/api/account');expect(registered.headers.get('cache-control')).toBe('no-store');expect(await registered.json()).toEqual({account:{handle:'bardo_rpg',profile}});
    expect((await post(url,'register',{handle:'BARDO_RPG',password,profile})).status).toBe(409);expect((await post(url,'login',{handle:'bardo_rpg',password:'frase incorreta aqui'})).status).toBe(401);
    expect(await(await post(url,'profile',{nickname:'Maga',portrait:null},cookie)).json()).toMatchObject({account:{profile:{nickname:'Maga'}}});expect((await post(url,'profile',profile)).status).toBe(401);
    await post(url,'logout',{},cookie);expect(await(await fetch(url+'/api/account',{headers:{Cookie:cookie}})).json()).toEqual({account:null});const login=await post(url,'login',{handle:'bardo_rpg',password});expect(login.status).toBe(200);expect(login.headers.get('set-cookie')!.split(';')[0]).not.toBe(cookie);
  });
  it('excluir exige senha e encerra todos os logins da conta',async()=>{
    const url=await server();const created=await post(url,'register',{handle:'maga',password,profile});const first=created.headers.get('set-cookie')!.split(';')[0]!;const login=await post(url,'login',{handle:'maga',password});const second=login.headers.get('set-cookie')!.split(';')[0]!;
    expect((await post(url,'delete',{password:'esta senha esta errada'},first)).status).toBe(401);expect((await post(url,'delete',{password},first)).status).toBe(200);expect(await(await fetch(url+'/api/account',{headers:{Cookie:second}})).json()).toEqual({account:null});expect((await post(url,'login',{handle:'maga',password})).status).toBe(401);
  });
  it('valida origem, formato, tamanho e tentativas, preservando HTTP para as mesas',async()=>{
    const url=await server();expect((await post(url,'register',{handle:'abc',password,profile},undefined,'https://externo.example')).status).toBe(403);
    expect((await fetch(url+'/api/account/login',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})).status).toBe(403);
    expect((await post(url,'register',{handle:'abc',password:'curta',profile})).status).toBe(400);expect((await post(url,'profile',{nickname:'x',portrait:'data:image/svg+xml;base64,PHN2Zz4='})).status).toBe(400);
    expect((await post(url,'login',{handle:'abc',password:'a'.repeat(17000)})).status).toBe(413);
    for(let i=0;i<10;i++)expect((await post(url,'login',{handle:'desconhecido',password})).status).toBe(401);
    expect((await post(url,'login',{handle:'desconhecido',password})).status).toBe(429);expect((await fetch(url+'/api/health')).status).toBe(200);
  });
  it('SQLite persiste perfil e hashes após reabrir, sem guardar a senha original',async()=>{
    const dir=resolve('.cache/qa/accounts');mkdirSync(dir,{recursive:true});const filename=resolve(dir,randomUUID()+'.sqlite');let store=new AccountStore(filename);
    try{await store.register('persistente',password,profile);}finally{store.close();}
    store=new AccountStore(filename);try{const login=await store.login('persistente',password);expect(login.account.profile).toEqual(profile);expect(store.current(login.token)?.handle).toBe('persistente');}finally{store.close();}
    expect(readFileSync(filename).includes(Buffer.from(password))).toBe(false);
  });
  it('limita dispositivos por conta e expira o login após sete dias',async()=>{
    const store=new AccountStore();let clock:ReturnType<typeof vi.spyOn>|undefined;
    try{const first=await store.register('viajante',password,profile);let last=first;for(let i=0;i<8;i++)last=await store.login('viajante',password);expect(store.current(first.token)).toBeNull();expect(store.current(last.token)?.handle).toBe('viajante');clock=vi.spyOn(Date,'now').mockReturnValue(Date.now()+8*24*60*60*1000);expect(store.current(last.token)).toBeNull();}finally{clock?.mockRestore();store.close();}
  });
  it('informa cadastro temporário sem expor dados e perde a conta ao reiniciar em memória',async()=>{
    const url=await server();const storage=await fetch(url+'/api/account/storage');expect(storage.headers.get('cache-control')).toBe('no-store');expect(await storage.json()).toEqual({persistent:false});expect((await post(url,'register',{handle:'temporario',password,profile})).status).toBe(200);
    const other=await server();expect((await post(other,'login',{handle:'temporario',password})).status).toBe(401);
  });
});
