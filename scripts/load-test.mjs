import {fork} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {cpus,platform,release} from 'node:os';
import assert from 'node:assert/strict';
import {io} from 'socket.io-client';
const args=Object.fromEntries(process.argv.slice(2).map(arg=>{const [key,value]=arg.replace(/^--/,'').split('=');return [key,value];}));
const stages=(args.stages??'10,50,100,200,500,1000').split(',').map(Number);const iterations=Number(args.iterations??5);
if(!stages.length||stages.some(n=>!Number.isInteger(n)||n<2||n>1000)||!Number.isInteger(iterations)||iterations<1||iterations>20)throw new Error('Use --stages=10,50,100 e --iterations=1..20 (máximo 1000 conexões).');
if(!existsSync('apps/server/dist/app.js'))throw new Error('Execute npm run build antes de npm run test:load.');
mkdirSync('.cache/qa',{recursive:true});
const report={createdAt:new Date().toISOString(),environment:{node:process.version,os:platform()+' '+release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length},scenario:'Servidor compilado em processo separado; gerador e servidor no mesmo computador, loopback WebSocket. Salas de até 20, 10 jogadores, espectadores; jogos alternados 21/Runa. Limites de IP ampliados apenas no servidor de teste para simular fontes distintas.',iterations,stages:[]};
const percentile=(values,p)=>values.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)];
function message(child,type){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(new Error('Prazo IPC: '+type));},30_000);const receive=value=>{if(value.type===type){cleanup();resolve(value);}};const exited=()=>{cleanup();reject(new Error('Servidor de carga encerrou antes de '+type));};function cleanup(){clearTimeout(timer);child.off('message',receive);child.off('exit',exited);}child.on('message',receive);child.on('exit',exited);});}
async function until(predicate){const limit=performance.now()+5000;while(!predicate()){if(performance.now()>limit)throw new Error('Estado privado não chegou no prazo');await new Promise(r=>setTimeout(r,2));}}
async function stage(count){
  const child=fork(fileURLToPath(new URL('./load-server.mjs',import.meta.url)),{windowsHide:true,stdio:['ignore','ignore','pipe','ipc'],execArgv:[]});let diagnostics='';child.stderr.on('data',chunk=>{diagnostics=(diagnostics+String(chunk)).slice(-2000);});const clients=[];let protocolErrors=0;
  try {
    const ready=await message(child,'ready');const url='http://127.0.0.1:'+ready.port;const began=performance.now();
    async function connect(){const socket=io(url,{transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true});const c={socket,ready:null,room:null,view:null,code:null};clients.push(c);socket.on('room:state',room=>{if(c.code&&c.code!==room.code)protocolErrors++;c.room=room;});socket.on('game:state',view=>{c.view=view;});c.ready=await new Promise((resolve,reject)=>{socket.once('session:ready',resolve);socket.once('connect_error',reject);socket.connect();});return c;}
    for(let offset=0;offset<count;offset+=50)await Promise.all(Array.from({length:Math.min(50,count-offset)},connect));
    const connectMs=Math.round(performance.now()-began);const rooms=[];
    async function send(c,input){const response=await c.socket.timeout(10_000).emitWithAck('room:command',{...input,requestId:randomUUID()});if(!response.ok)throw new Error('Comando rejeitado: '+response.code);if(response.room){c.room=response.room;c.code=response.room.code;}return response.room;}
    const setupBegan=performance.now();
    for(let offset=0;offset<count;offset+=20){const members=clients.slice(offset,offset+20);const host=members[0];const gameId=rooms.length%2?'discard':'twenty-one';let room=await send(host,{action:'create',nickname:'Mestre carga',gameId});for(const c of members.slice(1))await send(c,{action:'join',code:room.code,nickname:'Confraria carga'});const players=members.slice(0,10);for(const c of players.slice(1))await send(host,{action:'decide',targetId:c.ready.participantId,approve:true});room=await send(host,{action:'start-round',playerIds:players.map(c=>c.ready.participantId),expectedRoomRevision:host.room.revision});rooms.push({host,members,players,room,gameId});}
    const setupMs=Math.round(performance.now()-setupBegan);const rtts=[];const actionRtts=[];const probeBegan=performance.now();
    for(let iteration=0;iteration<iterations;iteration++){
      await Promise.all(clients.map(async c=>{const start=performance.now();const response=await c.socket.timeout(10_000).emitWithAck('foundation:ping',{requestId:randomUUID()});if(!response.ok)throw new Error('Ping rejeitado: '+response.code);rtts.push(performance.now()-start);}));
      await Promise.all(rooms.map(async item=>{const {host,players,gameId}=item;const round=item.room.discard?.round??item.room.round;if(round.phase!=='playing')return;const actor=players.find(c=>c.ready.participantId===round.currentPlayerId);assert(actor,'Ator da rodada não pertence ao roster');let input;
        if(gameId==='twenty-one')input={action:'game-action',move:'stand',roundId:round.id,expectedRevision:round.revision};
        else {await until(()=>actor.view?.discard?.state.round.revision===round.revision);const hand=actor.view.discard.hands.find(h=>h.playerId===actor.ready.participantId);assert(hand,'Ator sem mão autorizada');const card=hand.cards.find(c=>hand.playableIds.includes(c.id));const move=card?{type:'play',cardId:card.id,...(card.color===null?{color:'ember'}:{})}:hand.canPass?{type:'pass'}:{type:'draw'};input={action:'discard-action',move,roundId:round.id,expectedRevision:round.revision};}
        const start=performance.now();item.room=await send(actor,input);actionRtts.push(performance.now()-start);assert.equal(item.room.code,host.code);
      }));
    }
    for(const item of rooms)for(const c of item.members.slice(10)){await until(()=>c.view?.roomId===item.room.id);assert(!c.view.hand&&!c.view.controlledHands?.length&&!c.view.discard?.hands.length,'Espectador recebeu dados privados');}
    assert.equal(protocolErrors,0,'Houve estado cruzado entre salas');const metricPromise=message(child,'metrics');child.send('metrics');const metrics=await metricPromise;const probeMs=performance.now()-probeBegan;
    return {connections:count,rooms:rooms.length,connectMs,setupMs,pings:rtts.length,actions:actionRtts.length,pingP50Ms:Number(percentile(rtts,.5).toFixed(2)),pingP95Ms:Number(percentile(rtts,.95).toFixed(2)),pingMaxMs:Number(Math.max(...rtts).toFixed(2)),actionP95Ms:Number((percentile(actionRtts,.95)??0).toFixed(2)),probeRequestsPerSecond:Math.round((rtts.length+actionRtts.length)/(probeMs/1000)),protocolErrors,server:metrics};
  }catch(error){return {connections:count,error:String(error.message),diagnostics};}
  finally {for(const c of clients)c.socket.disconnect();if(child.connected)child.send('shutdown');await new Promise(resolve=>{if(child.exitCode!==null){resolve();return;}const timer=setTimeout(()=>{child.kill();resolve();},5000);child.once('exit',()=>{clearTimeout(timer);resolve();});});}
}
for(const count of stages){console.log('Carga progressiva: '+count+' conexões…');const result=await stage(count);report.stages.push(result);writeFileSync('.cache/qa/e8-load-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(result));if(result.error){process.exitCode=1;break;}}
