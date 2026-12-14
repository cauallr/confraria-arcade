import {randomInt,randomUUID} from 'node:crypto';
import {nextValue,rack,safeSpot,simulate} from '@confrade/shared';
import type {Arena,ArenaMove} from '@confrade/shared';

export interface State {
 a:Arena; hands:number[][]; lead:number; responder:number; pending:number;
 seq:number[]; last:number[];credit:number[];
}
export function createArena(game:Arena['game'],players:Arena['players'],now:number):State{
 const zeros=()=>players.map(()=>0);
 const a:Arena={id:randomUUID(),game,players,rev:1,turn:0,scores:game==='gallop'?zeros():[0,0],winners:[],finished:false,
 note:game==='pool'?'Mesa aberta · escolha a direção da saída':'Prepare-se para a largada',deadline:game==='gallop'?now+18600:null,start:now+3000,ready:0,
 cards:[],counts:[],vira:0,tricks:[],value:1,answer:0,ask:0,raiseSide:-1,handNo:0,balls:game==='pool'?rack():[],group:-1,free:false,shot:null};
 const s:State={a,hands:[],lead:0,responder:0,pending:0,seq:zeros(),last:players.map(()=>a.start),credit:players.map(()=>1)};
 if(game==='truco'){deal(s);a.note='Primeira mão';}
 return s;
}
function deal(s:State){
 const a=s.a,deck=Array.from({length:40},(_,i)=>i);
 const draw=()=>deck.splice(randomInt(deck.length),1)[0]!;
 s.hands=a.players.map(()=>[draw(),draw(),draw()]);
 a.counts=a.players.map(()=>3);a.vira=draw();a.turn=a.handNo++%a.players.length;
 s.lead=a.turn;a.cards=[];a.tricks=[];a.value=1;a.ask=0;a.raiseSide=-1;
 if(a.scores.filter(n=>n===11).length===1){
  a.ask=11;a.answer=s.responder=a.turn%2===a.scores.indexOf(11)?a.turn:(a.turn+1)%a.players.length;
 }
}
export function handFor(s:State,id:string){
 const h=s.hands[s.a.players.findIndex(p=>p.id===id)]??[];
 return s.a.scores.every(n=>n===11)?h.map(()=>-1):[...h];
}
function finish(a:Arena,side:number){
 a.finished=true;a.deadline=null;
 a.winners=a.players.flatMap((_,i)=>i%2===side?[i]:[]);
}
function award(s:State,side:number,now:number){
 const a=s.a;
 if(side>=0)a.scores[side]!+=a.value;
 a.note=side<0?'Mão empatada':a.players.filter((_,i)=>i%2===side).map(p=>p.nickname).join(' e ')+' +'+a.value;
 if(side>=0&&a.scores[side]!>=12)finish(a,side);
 else {s.pending=2;a.deadline=now+1800;}
}
export function strength(card:number,vira:number){
 if(card<0)return -1;
 const rank=Math.floor(card/4);
 return rank===(Math.floor(vira/4)+1)%10?10+card%4:rank;
}
function truco(s:State,i:number,m:ArenaMove,now:number){
 const a=s.a,n=a.players.length,side=i%2;
 if(s.pending)return false;
 if(a.ask){
  if(side!==s.responder%2)return false;
  if(m.type==='no'){award(s,1-side,now);a.ask=0;return true;}
  if(m.type!=='yes'&&!(m.type==='raise'&&a.ask<12&&a.ask!==11))return false;
  a.value=a.ask===11?3:a.ask;a.ask=0;a.raiseSide=side;
  if(m.type==='yes'){a.note='Aceito · vale '+a.value;return true;}
 }else if(i!==a.turn)return false;
 if(m.type==='raise'){
  if(a.scores.includes(11)||a.value>=12||a.raiseSide===1-side)return false;
  a.ask=nextValue(a.value);a.answer=s.responder=(i+1)%n;a.note=a.players[i]!.nickname+' pediu '+a.ask+'!';
  return true;
 }
 if(m.type!=='card'||s.hands[i]![m.index]===undefined||(m.covered&&!a.tricks.length))return false;
 const card=s.hands[i]!.splice(m.index,1)[0]!;
 a.cards.push({seat:i,card:m.covered?-1:card});a.counts[i]!--;
 a.turn=(i+1)%n;a.note=m.covered?'Carta coberta':'Carta na mesa';
 if(a.cards.length<n)return true;
 const ranked=[...a.cards].sort((x,y)=>strength(y.card,a.vira)-strength(x.card,a.vira));
 const top=ranked[0]!;
 const tie=ranked.some(c=>c.seat%2!==top.seat%2&&strength(c.card,a.vira)===strength(top.card,a.vira));
 const winner=tie?-1:top.seat%2;
 a.tricks.push(winner);
 if(!tie)s.lead=top.seat;
 const valid=a.tricks.filter(x=>x>=0);
 if(a.tricks.length===3||a.tricks.length===2&&valid.length&&new Set(valid).size===1){
  award(s,valid.find(x=>valid.filter(v=>v===x).length===2)??valid[0]??-1,now);
 }else{
  a.note=tie?'Rodada empatada':a.players[top.seat]!.nickname+' levou a rodada';
  s.pending=1;a.deadline=now+1450;
 }
 return true;
}
const group=(n:number)=>n===0||n===8?-1:Number(n>8);
function shoot(a:Arena,i:number,m:Extract<ArenaMove,{type:'shoot'}>,now:number){
 if(now<a.ready||i!==a.turn)return false;
 const before=a.balls.map(b=>({...b}));
 if(a.free){
  if(!safeSpot(before,m.x,m.y))return false;
  Object.assign(before[0]!,{x:m.x,y:m.y,out:false});
 }
 const {angle,power}=m;
 const r=simulate(before,angle,power);
 const mine=a.group<0?-1:a.group^i;
 const black=mine>=0&&!before.some(b=>!b.out&&group(b.n)===mine);
 const legal=black?r.first===8:r.first>0&&r.first!==8&&(mine<0||group(r.first)===mine);
 const foul=!legal||r.sunk.includes(0)||(!r.rail&&!r.sunk.length);
 a.shot={angle,power,before,at:now};a.ready=now+r.duration+350;a.balls=r.balls;
 const first=r.sunk.find(n=>group(n)>=0);
 if(!foul&&first&&mine<0)a.group=group(first)^i;
 if(a.group>=0)a.scores=[0,1].map(k=>a.balls.filter(b=>b.out&&group(b.n)===(a.group^k)).length);
 if(r.sunk.includes(8)){
  const win=black&&!foul;
  finish(a,win?i:1-i);a.note=win?'Bola 8 legal':'Bola 8 irregular · derrota';
 }else{
  a.free=foul;
  if(foul||!r.sunk.some(n=>a.group>=0&&group(n)===(a.group^i)))a.turn=1-i;
  a.note=foul?'Falta · posicione a branca':a.turn===i?'Acertou! Continue':'Troca de vez';
  if(foul){
   for(let y=200;y<380;y+=24)for(let x=180;x<780;x+=24)if(safeSpot(a.balls,x,y)){
    Object.assign(a.balls[0]!,{x,y,out:false});return true;
   }
  }
 }
 return true;
}
export function moveArena(s:State,id:string,rev:number,m:ArenaMove,now:number){
 const a=s.a,i=a.players.findIndex(p=>p.id===id);
 if(a.finished||i<0)return false;
 if(a.game==='gallop'){
  if(m.type!=='tap'||now<a.start||now>=a.deadline!||m.seq<=s.seq[i]!)return false;
  const budget=Math.min(5,s.credit[i]!+(Math.min(now,a.start+15000)-s.last[i]!)/100);
  const count=Math.min(m.count,Math.floor(budget));
  if(!count)return false;
  s.last[i]=Math.min(now,a.start+15000);s.credit[i]=budget-count;s.seq[i]=m.seq;a.scores[i]!+=count;
 }else if(rev!==a.rev||!(a.game==='pool'?m.type==='shoot'&&shoot(a,i,m,now):truco(s,i,m,now)))return false;
 a.rev++;return true;
}
export function tickArena(s:State,now:number){
 const a=s.a;
 if(a.deadline===null||now<a.deadline)return;
 a.deadline=null;a.rev++;
 if(a.game==='gallop'){
  a.finished=true;a.note='Chegada';
  a.winners=a.scores.flatMap((v,i)=>v===Math.max(...a.scores)&&v>0?[i]:[]);
 }else{
  if(s.pending===2)deal(s);
  else {a.turn=s.lead;a.cards=[];}
  a.note='Vez de '+a.players[a.turn]!.nickname;s.pending=0;
 }
}

export function partnerHand(s:State,id:string){
 const i=s.a.players.findIndex(p=>p.id===id);
 return s.a.ask===11&&i>=0&&i%2===s.a.answer%2&&s.a.players.length===4?[...s.hands[(i+2)%4]!]:[];
}
