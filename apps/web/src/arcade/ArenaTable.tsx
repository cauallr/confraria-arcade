import {useEffect,useState,useRef} from 'react';
import type {Arena,ArenaMove,Room} from '@confrade/shared';
import {face,nextValue,ranks} from '@confrade/shared';
import type {RoomLobbyProps} from '../rooms/types.js';
import {SoundButton,type SoundModel} from '../audio/useSoundEffects.js';
import {TableDetails,TableMenuButton} from '../game/TableDetails.js';
import {TablePauseButton} from '../game/TableFlow.js';
import {ResultBanner} from '../game/ResultBanner.js';
import {Billiards} from './Billiards.js';
import {Ride} from './Ride.js';
import './arena.css';

export type BoardProps={a:Arena;me:number;now:number;blocked:boolean;send:(m:ArenaMove)=>void;play:SoundModel['play']};
const titles={pool:'Sinuca · Bola 8',truco:'Truco Paulista',gallop:'Grande Prêmio'};
const rules={
 pool:'Aponte na mesa, ajuste a força e confirme. A primeira bola válida define lisas ou listradas, inclusive na saída. Acerte seu grupo primeiro. É preciso encaçapar ou tocar uma tabela depois do contato. Falta dá branca na mão. Depois de limpar seu grupo, encaçape a 8 em qualquer caçapa. A 8 antecipada ou com falta dá a vitória ao rival.',
 truco:'Até 12 pontos. Duplas em lugares alternados. Ordem crescente 4 5 6 7 Q J K A 2 3. A carta seguinte à vira é manilha, de ♦ a ♣ passando por ♠ e ♥. Duas rodadas vencem. Em empate vale a primeira vitória. Três empates anulam a mão. Aumentos de 3, 6, 9 e 12. Com 11, aceite por 3 ou corra por 1. Em 11 a 11, jogue no escuro.',
 gallop:'Toque ou pressione espaço durante 15 segundos. Até dez passadas por segundo. Quem fizer mais passadas vence.'
};
function CardFace({card}:{card:number}){
 const label=face(card);
 return card<0?<span className="truco-back" aria-label="Carta coberta">✦</span>:<>
  <span className="corner" aria-hidden="true">{label}</span>
  <span>{label}</span>
  <span className="corner bottom" aria-hidden="true">{label}</span>
 </>;
}
function Truco({a,me,blocked,send,cards}:BoardProps & {cards:number[]}){
 const [covered,setCovered]=useState(false);
 const answering=!!a.ask&&me>=0&&me%2===a.answer%2;
 const turn=!blocked&&!a.ask&&me===a.turn&&!a.deadline;
 const canRaise=!a.scores.includes(11)&&(answering?a.ask<12:turn&&a.value<12&&a.raiseSide!==1-me%2);
 return <>
  <div className="felt">
   <aside>Vira <b className="deck-card" data-red={[0,2].includes(a.vira%4)}>{face(a.vira)}</b> Manilha {ranks[(Math.floor(a.vira/4)+1)%10]}</aside>
   <div className="tricks">{!a.cards.length&&<span className="trick-empty">♣</span>}{a.cards.map(c=><div key={c.seat}><b className="deck-card" data-red={[0,2].includes(c.card%4)}><CardFace card={c.card}/></b>{a.players[c.seat]?.nickname}</div>)}</div>
   <span>Mão {a.handNo} · vale {a.value}{a.tricks.length?' · ':''}{a.tricks.map(t=>t<0?'Empate':t?'Azul':'Ouro').join(' / ')}</span>
  </div>
  <div className="arena-actions" aria-label="Sua mão">
   {cards.map((c,index)=><button className="deck-card" key={a.handNo+':'+index} data-red={[0,2].includes(c%4)}
    disabled={!turn} onClick={()=>{send({type:'card',index,covered:covered&&!!a.tricks.length});setCovered(false);}}><CardFace card={c}/></button>)}
   {turn&&!!a.tricks.length&&<button aria-pressed={covered} onClick={()=>setCovered(!covered)}>{covered?'Desmarcar':'Cobrir carta'}</button>}
   {!a.finished&&answering&&<><button disabled={blocked} onClick={()=>send({type:'yes'})}>Aceitar {a.ask===11?3:a.ask}</button>
   <button disabled={blocked} onClick={()=>send({type:'no'})}>Correr</button></>}
   {!a.finished&&canRaise&&<button disabled={blocked} onClick={()=>send({type:'raise'})}>{a.value===1&&!a.ask?'Truco!':'Pedir '+nextValue(a.ask||a.value)}</button>}
  </div>
 </>;
}

export default function ArenaTable({room,a,rooms,connected,lanUrls,sound}:RoomLobbyProps&{room:Room;a:Arena;sound:SoundModel}){
 const [details,setDetails]=useState(false);
 const [clock,setClock]=useState(()=>room.flow?.serverTime??0);
 const sample=room.flow?.serverTime;
 useEffect(()=>{
  if(!sample||room.flow?.pausedAt!=null||a.game==='truco'||a.finished&&a.game==='gallop')return;
  const t=performance.now();
  let frame=0;
  const update=()=>{
   const current=sample+performance.now()-t;
   setClock(current);
   if(a.game==='gallop'||current<a.ready)frame=requestAnimationFrame(update);
  };
  frame=requestAnimationFrame(update);
  return ()=>cancelAnimationFrame(frame);
 },[sample,a.game,a.finished,a.ready,room.flow?.pausedAt]);
 const now=room.flow?.pausedAt??(a.finished&&a.game==='gallop'?a.start+15000:clock);
 const me=a.players.findIndex(p=>p.id===rooms.participantId);
 const host=room.hostId===rooms.participantId;
 const disabled=!connected||rooms.busy||rooms.replaced;
 const blocked=disabled||room.flow?.pausedAt!=null||me<0||a.finished||details;
 const moving=a.game==='pool'&&!!room.flow&&now<a.ready;
 const ended=a.finished&&!moving;
 const canReplay=a.players.every(p=>room.members.some(m=>m.id===p.id&&m.connected&&m.participation==='approved'));
 const play=sound.play;
 const prior=useRef(0);
 const playedEnd=useRef(false);
 useEffect(()=>{
  if(ended&&!playedEnd.current){playedEnd.current=true;play(!a.winners.length||me<0?'finish':a.winners.includes(me)?'win':'loss');return;}
  if(ended)return;
  if(a.game==='truco'&&a.rev!==prior.current)play(a.ask?'announce':a.cards.length?'poker-deal':'shuffle');
  prior.current=a.rev;
 },[ended,a.rev,a.game,a.ask,a.cards.length,play,me,a.winners]);
 const send=(move:ArenaMove)=>{if(!blocked)void rooms.command({action:'arena',roundId:a.id,rev:a.rev,move});};
 const props={a,me,blocked,send,play,now:!room.flow&&a.finished?Math.max(now,a.ready):now};
 const names=a.winners.map(i=>a.players[i]!.nickname);
 const race=a.game==='gallop';
 const seats=a.players.map((p,i)=>({...p,i,score:a.scores[race?i:i%2]!}));
 if(race)seats.sort((x,y)=>y.score-x.score);
 const active=a.ask?a.answer:a.turn;
 return <main className="arena-hall" data-kind={a.game}>
  <header><h1>{titles[a.game]}</h1><SoundButton sound={sound}/>
   {!ended&&<TablePauseButton room={room} rooms={rooms} disabled={disabled}/>}
   <TableMenuButton room={room} rooms={rooms} open={details} onToggle={()=>setDetails(!details)}/>
  </header>
  <div className="arena-seats">{seats.map(({id,i,nickname,score})=><span key={id} data-active={!race&&!moving&&!ended&&(a.ask?active%2===i%2:active===i)}>
   {race?(1+a.scores.filter(v=>v>score).length)+'º ':''}{nickname}{me===i?' (você)':''} · {moving?'…':score}
   {a.game==='pool'&&a.group>=0&&!moving?score===7?' · bola 8':((a.group^i)?' listradas':' lisas'):a.game==='truco'?(i%2?' Azul':' Ouro')+' · '+a.counts[i]+' cartas':''}
   {a.game==='truco'&&me!==i&&<span aria-hidden="true" className="cards-left">{Array.from({length:a.counts[i]??0},(_,k)=><i key={k}/>)}</span>}
   {!room.members.find(m=>m.id===id)?.connected?' · ausente':''}</span>)}</div>
  <div className="arena-note" role="status">{!connected?'Reconectando…':room.flow?.pausedAt!=null?'Pausa':ended?(names.length?(race&&names.length>1?'Empate entre ':'Vitória de ')+names.join(' e '):a.note):moving?'Tacada em curso…':race?'Espaço ou toque · 15 segundos':(a.ask?(a.ask===11?'Mão de onze':'Pedido de '+a.ask)+' · '+(me>=0&&me%2===a.answer%2?'Responda':'Aguardando '+a.players[active]?.nickname):a.note+(a.deadline?'':' · '+(me===active?'Sua vez':'Vez de '+a.players[active]?.nickname)))}</div>
  {!!rooms.partnerCards?.length&&<p>Cartas da dupla · {rooms.partnerCards.map(face).join(' · ')}</p>}
  {race?<Ride {...props}/>:a.game==='pool'?<Billiards {...props}/>:<Truco key={a.handNo} {...props} cards={rooms.arenaCards??[]}/>}
  {ended&&<div className="arena-actions">
   <ResultBanner names={names} tie={race&&names.length>1} label={titles[a.game]} summary={seats.map(p=>p.nickname+' '+p.score).join(' · ')}/>
   {host?<><button disabled={disabled||!canReplay} onClick={()=>void rooms.command({action:'start-round',playerIds:a.players.map(p=>p.id),expectedRoomRevision:room.revision,gallop:race})}>Revanche</button>
    <button disabled={disabled} onClick={()=>void rooms.command({action:'return-lobby'})}>Voltar ao lobby</button></>:<p>Aguarde o anfitrião para a revanche.</p>}
  </div>}
  {me<0&&<small>Você está assistindo</small>}
  {rooms.error&&<p role="alert">{rooms.error}</p>}
  <details><summary>Como jogar</summary>{rules[a.game]}</details>
  {details&&<TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} lanUrls={lanUrls} onClose={()=>setDetails(false)} rules={<p>{rules[a.game]}</p>} playing={!ended}/>}
 </main>;
}
