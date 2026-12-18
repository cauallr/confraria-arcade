import {randomInt,randomUUID} from 'node:crypto';
import {nextValue,rack,safeSpot,simulate} from '@confrade/shared';
import type {Arena,ArenaMove} from '@confrade/shared';

export interface State {
 a:Arena; hands:number[][]; lead:number; responder:number; pending:number;
 points:number[];seq:number[]; last:number[];credit:number[];
}
export function createArena(game:Arena['game'],players:Arena['players'],now:number,variant:Arena['variant']='paulista'):State{
 const zeros=()=>players.map(()=>0);
 const a:Arena={variant,envido:'closed',bonus:'',id:randomUUID(),game,players,rev:1,turn:0,scores:game==='gallop'?zeros():[0,0],winners:[],finished:false,
 note:game==='pool'?'Mesa aberta · escolha a direção da saída':'Prepare-se para a largada',deadline:game==='gallop'?now+18600:null,start:game==='pool'?now:now+3000,ready:0,
 cards:[],counts:[],vira:0,tricks:[],value:1,answer:0,ask:0,raiseSide:-1,handNo:0,balls:game==='pool'?rack():[],group:-1,free:false,shot:null};
 const s:State={a,points:[],hands:[],lead:0,responder:0,pending:0,seq:zeros(),last:players.map(()=>a.start),credit:players.map(()=>1)};
 if(game==='truco'){deal(s);a.note='Primeira mão';}
 return s;
}
export function envidoPoints(cards:number[]){
 const values=cards.map(c=>[4,5,6,7,0,0,0,1,2,3][Math.floor(c/4)]!);
 let best=Math.max(...values);
 cards.forEach((c,i)=>cards.slice(0,i).forEach((d,j)=>{
  if(c%4===d%4)best=Math.max(best,20+values[i]!+values[j]!);
 }));
 return best;
}
function bonus(s:State,points:number[],amount:number,label:string){
 const a=s.a;
 const best=Math.max(...points);
 const seat=a.players.map((_,k)=>(a.turn+k)%points.length).find(k=>points[k]===best)!;
 a.scores[seat%2]!+=amount;
 a.bonus=label+' · '+a.players[seat]!.nickname+' +'+amount;
 a.envido='closed';
 if(a.scores[seat%2]!>=24)finish(a,seat%2);
}
function deal(s:State){
 const a=s.a,deck=Array.from({length:40},(_,i)=>i);
 const draw=()=>deck.splice(randomInt(deck.length),1)[0]!;
 s.hands=a.players.map(()=>[draw(),draw(),draw()]);
 a.counts=a.players.map(()=>3);a.vira=draw();a.turn=a.handNo++%a.players.length;
 s.lead=a.turn;a.cards=[];a.tricks=[];a.value=a.variant==='mineiro'?2:1;a.ask=0;a.raiseSide=-1;
 a.bonus='';
 if(a.variant==='gauderio'){
  a.envido='open';
  s.points=s.hands.map(envidoPoints);
  const flowers=s.hands.map(h=>new Set(h.map(c=>c%4)).size===1?20+h.reduce((sum,c)=>sum+envidoPoints([c]),0):-1);
  if(Math.max(...flowers)>0)bonus(s,flowers,3,'Flor');
  return;
 }
 const special=a.variant==='mineiro'?10:11;
 if(a.scores.filter(n=>n===special).length===1){
  a.ask=11;a.answer=s.responder=a.turn%2===a.scores.indexOf(special)?a.turn:(a.turn+1)%a.players.length;
 }
}
export function handFor(s:State,id:string){
 const h=s.hands[s.a.players.findIndex(p=>p.id===id)]??[];
 return s.a.variant!=='gauderio'&&s.a.scores.every(n=>n===(s.a.variant==='mineiro'?10:11))?h.map(()=>-1):[...h];
}
function finish(a:Arena,side:number){
 a.finished=true;a.deadline=null;
 a.winners=a.players.flatMap((_,i)=>i%2===side?[i]:[]);
}
function award(s:State,side:number,now:number){
 const a=s.a;
 if(side>=0)a.scores[side]!+=a.value;
 a.note=side<0?'Mão empatada':a.players.filter((_,i)=>i%2===side).map(p=>p.nickname).join(' e ')+' +'+a.value;
 if(side>=0&&a.scores[side]!>=(a.variant==='gauderio'?24:12))finish(a,side);
 else {s.pending=2;a.deadline=now+1800;}
}
export function strength(card:number,vira:number,variant:Arena['variant']='paulista'){
 if(card<0)return -1;
 const rank=Math.floor(card/4);
 if(variant!=='paulista'){
  const special=(variant==='mineiro'?[3,14,29,12]:[29,31,13,12]).indexOf(card);
  return special<0?rank:13-special;
 }
 return rank===(Math.floor(vira/4)+1)%10?10+card%4:rank;
}
function truco(s:State,i:number,m:ArenaMove,now:number){
 const a=s.a,n=a.players.length,side=i%2;
 if(s.pending)return false;
 const max=a.variant==='gauderio'?4:12;
 if(a.ask&&(a.envido==='envido'||a.envido==='falta')){
  if(side!==s.responder%2||!(m.type==='yes'||m.type==='no'))return false;
  const accept=m.type==='yes';
  const label=a.envido==='falta'?'Falta envido':'Envido';
  bonus(s,accept?s.points:a.players.map((_,k)=>Number(k===a.turn)),accept?a.ask:1,label);
  a.ask=0;a.note='Vez de '+a.players[a.turn]!.nickname;return true;
 }
 if(m.type==='envido'||m.type==='falta'){
  if(a.ask||a.envido!=='open'||a.tricks.length||i!==a.turn||a.counts[i]!==3||a.value!==1)return false;
  a.envido=m.type;a.ask=m.type==='envido'?2:24-Math.max(...a.scores);
  a.answer=s.responder=(i+1)%n;a.note=m.type==='envido'?'Envido!':'Falta envido!';return true;
 }
 if(a.ask){
  if(side!==s.responder%2)return false;
  if(m.type==='no'){award(s,1-side,now);a.ask=0;return true;}
  if(m.type!=='yes'&&!(m.type==='raise'&&a.ask<max&&a.ask!==11))return false;
  a.value=a.ask===11?(a.variant==='mineiro'?4:3):a.ask;a.ask=0;a.raiseSide=side;
  if(m.type==='yes'){a.note='Aceito · vale '+a.value;return true;}
 }else if(i!==a.turn)return false;
 if(m.type==='raise'){
  if((a.variant!=='gauderio'&&a.scores.includes(a.variant==='mineiro'?10:11))||a.value>=max||a.raiseSide===1-side)return false;
  a.envido='closed';a.ask=nextValue(a.value,a.variant);a.answer=s.responder=(i+1)%n;a.note=a.players[i]!.nickname+' pediu '+a.ask+'!';
  return true;
 }
 if(m.type!=='card'||s.hands[i]![m.index]===undefined||(m.covered&&!a.tricks.length))return false;
 const card=s.hands[i]!.splice(m.index,1)[0]!;
 a.cards.push({seat:i,card:m.covered?-1:card});a.counts[i]!--;
 a.turn=(i+1)%n;a.note=m.covered?'Carta coberta':'Carta na mesa';
 if(a.cards.length<n)return true;
 const ranked=[...a.cards].sort((x,y)=>strength(y.card,a.vira,a.variant)-strength(x.card,a.vira,a.variant));
 const top=ranked[0]!;
 const tie=ranked.some(c=>c.seat%2!==top.seat%2&&strength(c.card,a.vira,a.variant)===strength(top.card,a.vira,a.variant));
 const winner=tie?-1:top.seat%2;
 a.tricks.push(winner);
 if(!tie)s.lead=top.seat;
 const valid=a.tricks.filter(x=>x>=0);
 if(a.tricks.length===3||a.tricks.length===2&&valid.length&&new Set(valid).size===1){
  award(s,valid.find(x=>valid.filter(v=>v===x).length===2)??valid[0]??(a.variant==='gauderio'?top.seat%2:-1),now);
 }else{
  a.note=tie?'Rodada empatada':a.players[top.seat]!.nickname+' levou a rodada';
  s.pending=1;a.deadline=now+1450;
 }
 return true;
}
const group=(n:number)=>n===0||n===8?-1:Number(n>8);
export function shoot(a:Arena,i:number,m:Extract<ArenaMove,{type:'shoot'}>,now:number){
 if(now<a.ready||i!==a.turn)return false;
 const before=a.balls.map(b=>({...b}));
 if(a.free){
  if(!safeSpot(before,m.x,m.y))return false;
  Object.assign(before[0]!,{x:m.x,y:m.y,out:false});
 }
 const {angle,power}=m;
 const r=simulate(before,angle,power);
 const mine=a.group<0?-1:a.group^(i%2);
 const black=mine>=0&&!before.some(b=>!b.out&&group(b.n)===mine);
 const legal=black?r.first===8:r.first>0&&r.first!==8&&(mine<0||group(r.first)===mine);
 const foul=!legal||r.sunk.includes(0)||(!r.rail&&!r.sunk.length);
 const stats=a.poolStats??=[{shots:0,pocketed:[]},{shots:0,pocketed:[]}];
 const shootingTeam=stats[i%2]!;
 shootingTeam.shots++;
 shootingTeam.pocketed.push(...r.sunk.filter(n=>n!==0));
 a.shot={angle,power,before,at:now,shooter:i};a.ready=now+r.duration+350;a.balls=r.balls;
 const first=r.sunk.find(n=>group(n)>=0);
 if(!foul&&first&&mine<0)a.group=group(first)^(i%2);
 if(a.group>=0)a.scores=[0,1].map(k=>a.balls.filter(b=>b.out&&group(b.n)===(a.group^k)).length);
 if(r.sunk.includes(8)){
  const win=black&&!foul;
  finish(a,win?i%2:1-i%2);a.note=win?'Bola 8 legal':'Bola 8 irregular · derrota';
 }else{
  a.free=foul;
  if(foul||!r.sunk.some(n=>a.group>=0&&group(n)===(a.group^(i%2))))a.turn=(i+1)%a.players.length;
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
 return s.a.variant!=='gauderio'&&s.a.ask===11&&i>=0&&i%2===s.a.answer%2&&s.a.players.length===4?[...s.hands[(i+2)%4]!]:[];
}
