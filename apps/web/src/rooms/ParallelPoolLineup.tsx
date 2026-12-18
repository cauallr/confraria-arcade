import {useState} from 'react';
import {poolTeams} from './poolTeamColors.js';
import type {PoolTableSetup} from '@confrade/shared';

export function emptyPoolTables():PoolTableSetup {
 return [1,2,3].map((number,index)=>({
  number,
  teams:[{ids:[],color:poolTeams[index*2]!.color},{ids:[],color:poolTeams[index*2+1]!.color}]
 }));
}

export function ParallelPoolLineup({tables,players,locked,onChange}:{
 tables:PoolTableSetup;players:{id:string;nickname:string}[];locked:boolean;onChange:(tables:PoolTableSetup)=>void;
}){
 const [picked,pick]=useState<string|null>(null);
 const assigned=tables.flatMap(table=>table.teams.flatMap(team=>team.ids));
 function place(id:string|null,number?:number,side?:number){
  if(locked||!players.some(p=>p.id===id)||id===null)return;
  const next=structuredClone(tables);
  const destination=next.find(table=>table.number===number)?.teams[side??0];
  if(destination?.ids.includes(id)||destination?.ids.length===2)return;
  for(const table of next)for(const team of table.teams)team.ids=team.ids.filter(player=>player!==id);
  destination?.ids.push(id);
  onChange(next);
  pick(null);
 }
 function card(id:string){
  const player=players.find(p=>p.id===id);
  if(!player)return null;
  return <button type="button" key={id} className="secondary pool-lineup-player" draggable={!locked}
   aria-pressed={picked===id} disabled={locked} onClick={()=>pick(picked===id?null:id)}
   onDragStart={event=>{event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed='move';}}>
   {player.nickname}
  </button>;
 }
 return <>
  <p>Arraste um jogador para uma equipe com vaga ou selecione o nome e toque em Mover para cá. Use uma pessoa de cada lado para duelo ou duas para duplas. Mesas vazias ficam de fora.</p>
  <div className="pool-lineup-reserve" onDragOver={event=>{if(!locked)event.preventDefault();}}
   onDrop={event=>{event.preventDefault();place(event.dataTransfer.getData('text/plain'));}}>
   <strong>Disponíveis</strong>
   {players.filter(p=>!assigned.includes(p.id)).map(p=>card(p.id))}
   {picked&&assigned.includes(picked)&&<button type="button" className="secondary" onClick={()=>place(picked)}>Tirar da mesa</button>}
  </div>
  <div className="pool-lineup">{tables.map(table=><section className="pool-lineup-table" key={table.number}>
   <h4>Mesa {table.number}</h4>
   <div className="pool-lineup-sides">{table.teams.map((team,side)=><section key={side} className="pool-lineup-side"
    data-pool-side={team.color} onDragOver={event=>{if(!locked&&team.ids.length<2)event.preventDefault();}}
    onDrop={event=>{event.preventDefault();place(event.dataTransfer.getData('text/plain'),table.number,side);}}>
    <label>Cor da equipe<select value={team.color} aria-label={'Cor da equipe '+(side+1)+' da mesa '+table.number}
     disabled={locked} onChange={event=>{
      const color=poolTeams.find(option=>option.color===event.target.value)?.color;
      if(!color)return;
      const next=structuredClone(tables);
      next.find(candidate=>candidate.number===table.number)!.teams[side]!.color=color;
      onChange(next);
     }}>{poolTeams.map(option=><option key={option.color} value={option.color}
      disabled={option.color===table.teams[1-side]?.color}>{option.name}</option>)}</select></label>
    {team.ids.map(card)}
    {team.ids.length<2&&<button type="button" className="pool-empty-seat secondary" disabled={locked||!picked||team.ids.includes(picked)}
     onClick={()=>place(picked,table.number,side)}>{picked?'Mover para cá':'Vaga livre'}</button>}
   </section>)}</div>
  </section>)}</div>
 </>;
}
