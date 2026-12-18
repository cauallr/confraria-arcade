import {randomUUID} from 'node:crypto';
import type {Arena,ArenaMove,PoolCup,PoolTableSetup} from '@confrade/shared';
import {createArena,shoot} from './arena.ts';

function table(c:PoolCup,left:number,right:number,now:number){
 const x=c.teams[left]!.players,y=c.teams[right]!.players;
 return createArena('pool',x.length===1?[x[0]!,y[0]!]:[x[0]!,y[0]!,x[1]!,y[1]!],now).a;
}
function team(c:PoolCup,a:Arena,seat:number){
 return c.teams.findIndex(t=>t.players.some(p=>p.id===a.players[seat]!.id));
}
export function createCup(players:Arena['players'],now:number):PoolCup{
 const c:PoolCup={id:randomUUID(),stage:'qualifying',teams:[],tables:[],finalists:[],round:0,advanceAt:null,results:[],winners:[]};
 for(let i=0;i<players.length;i+=2)c.teams.push({players:players.slice(i,i+2),wins:0,fouls:0,out:false});
 if(c.teams.length===3){
  c.finalists=[0,1,2];
  nextFinal(c,now);
 }else{
  for(let i=1;i<c.teams.length;i+=2)c.tables.push(table(c,i-1,i,now));
  if(c.teams.length===5)c.finalists.push(4);
 }
 return c;
}
export function createParallelPool(setup:PoolTableSetup,players:Arena['players'],now:number):PoolCup{
 const c:PoolCup={id:randomUUID(),stage:'qualifying',parallel:true,tableNumbers:setup.map(t=>t.number),
  teams:setup.flatMap(t=>t.teams.map(side=>({color:side.color,players:side.ids.map(id=>players.find(p=>p.id===id)!),wins:0,fouls:0,out:false}))),
  tables:[],finalists:[],round:0,advanceAt:null,results:[],winners:[]};
 c.tables=setup.map((_,i)=>table(c,i*2,i*2+1,now));
 return c;
}
export function ongoing(c:PoolCup){
 return c.stage==='qualifying'||c.stage==='final';
}
function schedule(c:PoolCup,now:number){
 if(c.tables.every(a=>a.finished))c.advanceAt=Math.max(now,...c.tables.map(a=>a.ready))+2400;
}
export function playCup(c:PoolCup,a:Arena,id:string,rev:number,m:ArenaMove,now:number){
 if(!ongoing(c)||a.finished||a.rev!==rev||m.type!=='shoot'||a.players[a.turn]?.id!==id)return false;
 const side=team(c,a,a.turn);
 if(!shoot(a,a.turn,m,now))return false;
 a.rev++;
 if(c.stage==='final'&&a.free&&!a.finished)c.teams[side]!.fouls++;
 schedule(c,now);
 return true;
}
function finish(c:PoolCup,ids:number[]){
 c.stage=ids.length?'finished':'cancelled';
 c.winners=ids.flatMap(i=>c.teams[i]!.players.map(p=>p.id));
 c.advanceAt=null;
}
function nextFinal(c:PoolCup,now:number){
 c.stage='final';
 const [x,y,z]=c.finalists;
 const fixtures=z===undefined?[[x!,y!]]:[[x!,y!],[y!,z],[z,x!]];
 const active=c.finalists.filter(i=>!c.teams[i]!.out);
 if(active.length<2){finish(c,active);return;}
 while(c.round<fixtures.length){
  const [left,right]=fixtures[c.round++]!;
  if(!active.includes(left!)||!active.includes(right!))continue;
  c.tables=[table(c,left!,right!,now)];
  return;
 }
 const wins=Math.max(...active.map(i=>c.teams[i]!.wins));
 const best=active.filter(i=>c.teams[i]!.wins===wins);
 const fouls=Math.min(...best.map(i=>c.teams[i]!.fouls));
 finish(c,best.filter(i=>c.teams[i]!.fouls===fouls));
}
export function advanceCup(c:PoolCup,now:number){
 if(c.advanceAt===null||now<c.advanceAt)return;
 c.advanceAt=null;
 for(const [index,a] of c.tables.entries()){
  const left=team(c,a,0),right=team(c,a,1);
  const winner=a.winners.length?team(c,a,a.winners[0]!):-1;
  c.results.push({tableId:a.id,number:c.tableNumbers?.[index]??index+1,phase:c.stage==='final'?'final':'qualifying',left,right,winner});
  if(c.stage==='qualifying'){
   if(winner>=0&&!c.teams[winner]!.out)c.finalists.push(winner);
   for(const i of [left,right])if(i!==winner)c.teams[i]!.out=true;
  }else if(winner>=0)c.teams[winner]!.wins++;
 }
 if(c.parallel){finish(c,c.results.flatMap(result=>result.winner>=0?[result.winner]:[]));return;}
 if(c.stage==='qualifying')c.finalists=c.finalists.filter(i=>!c.teams[i]!.out);
 nextFinal(c,now);
}
export function withdrawCup(c:PoolCup,id:string,now:number){
 const i=c.teams.findIndex(t=>t.players.some(p=>p.id===id));
 if(!ongoing(c)||i<0||c.teams[i]!.out)return;
 c.teams[i]!.out=true;
 for(const a of c.tables){
  const seat=a.players.findIndex(p=>p.id===id);
  if(seat<0||a.finished)continue;
  a.finished=true;a.rev++;a.note='Desistência';
  a.winners=a.players.flatMap((_,j)=>j%2!==seat%2?[j]:[]);
 }
 schedule(c,now);
}
