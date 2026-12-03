import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {io} from 'socket.io-client';

// Exercise the real production entrypoint with Render environment, entirely over loopback.
const origin='https://confraria-smoke.onrender.com';
const reservation=createServer();await new Promise(r=>reservation.listen(0,'127.0.0.1',r));const port=reservation.address().port;await new Promise(r=>reservation.close(r));
const url='http://127.0.0.1:'+port;const password=randomUUID()+randomUUID();const handle='qa_'+randomUUID().replaceAll('-','').slice(0,16);
let child;let socket;let stderr='';
async function start(){
  stderr='';child=spawn(process.execPath,[fileURLToPath(new URL('./start.mjs',import.meta.url))],{windowsHide:true,stdio:['ignore','ignore','pipe'],env:{...process.env,RENDER:'true',RENDER_EXTERNAL_URL:origin,HOST:'127.0.0.1',PORT:String(port),ACCOUNT_STORAGE:'memory',ACCOUNT_COOKIE_SECURE:'true',ALLOWED_ORIGINS:''}});
  child.stderr.on('data',data=>{stderr=(stderr+data).slice(-1500);});
  for(let i=0;i<120;i++){try{if((await fetch(url+'/api/health')).ok)return;}catch{/* Owned server is starting. */}if(child.exitCode!==null)throw Error('Production startup failed: '+stderr);await new Promise(r=>setTimeout(r,50));}
  throw Error('Production startup timed out');
}
async function stop(){socket?.disconnect();socket=undefined;if(!child||child.exitCode!==null)return;const processToStop=child;await new Promise(resolve=>{const timer=setTimeout(()=>{processToStop.kill();resolve();},5000);processToStop.once('exit',()=>{clearTimeout(timer);resolve();});processToStop.kill('SIGTERM');});}
const post=(action,body)=>fetch(url+'/api/account/'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
try{
  await start();
  const page=await fetch(url);const html=await page.text();assert(html.includes('CONFRARIA ARCADE'));assert.equal(page.headers.get('strict-transport-security'),'max-age=31536000');assert(page.headers.get('content-security-policy').includes("script-src 'self'"));assert.deepEqual(await(await fetch(url+'/api/network')).json(),{urls:[]});assert.deepEqual(await(await fetch(url+'/api/account/storage')).json(),{persistent:false});
  for(const path of ['/.env','/.data/accounts.sqlite','/.git/config']){const response=await fetch(url+path);const body=await response.text();assert(response.status===404||response.status===200&&body===html,'Private path must be absent or return only the SPA fallback');}
  assert.equal((await fetch(url+'/socket.io/?EIO=4&transport=polling',{headers:{Origin:'https://untrusted.example','X-Forwarded-Host':'confraria-smoke.onrender.com'}})).status,403);
  const created=await post('register',{handle,password,profile:{nickname:'Render QA',portrait:null}});assert.equal(created.status,200);assert(created.headers.get('set-cookie').includes('; Secure'));
  socket=io(url,{transports:['websocket'],reconnection:false,autoConnect:false,extraHeaders:{Origin:origin}});await new Promise((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});
  const send=async input=>{const result=await socket.timeout(3000).emitWithAck('room:command',{...input,requestId:randomUUID()});assert(result.ok,'Production command failed: '+result.code);return result.room;};
  let room=await send({action:'create',gameId:'twenty-one',nickname:'Render QA'});room=await send({action:'start-round',playerIds:[room.hostId],expectedRoomRevision:room.revision});if(room.round.phase==='playing')room=await send({action:'game-action',move:'stand',roundId:room.round.id,expectedRevision:room.round.revision});assert.equal(room.round.phase,'finished');await send({action:'close'});
  room=await send({action:'create',gameId:'discard',nickname:'Render QA'});room=await send({action:'add-npc',nickname:'Ferreiro'});room=await send({action:'start-round',playerIds:[room.hostId,...room.npcs.map(n=>n.id)],expectedRoomRevision:room.revision});assert.equal(room.discard.round.phase,'playing');room=await send({action:'discard-action',playerId:room.hostId,roundId:room.discard.round.id,expectedRevision:room.discard.round.revision,move:{type:'draw'}});assert(room.discard.round.players[0].cardCount>=7);await send({action:'end-match'});await send({action:'close'});
  await stop();await start();assert.equal((await post('login',{handle,password})).status,401);
  console.log(JSON.stringify({renderEnvironment:true,productionBundle:true,secureCookie:true,hsts:true,exactOrigin:true,noLanDisclosure:true,noPrivateFilesServed:true,played21:true,playedRuna:true,temporaryAccountsReset:true,externalDeployment:false}));
}finally{await stop();}
