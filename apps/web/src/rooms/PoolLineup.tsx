import {poolTeams} from './poolTeamColors.js';
import {useState} from 'react';
import './pool-teams.css';

type Player = {id:string;nickname:string};

export function PoolLineup({order,players,size,locked,onOrder}:{
 order:string[];players:Player[];size:number;locked:boolean;onOrder:(ids:string[])=>void;
}){
 const [dragged,setDragged]=useState<string|null>(null);
 const doubles=Boolean(size)||order.length>2;
 const teamSize=doubles?2:1;
 const teams=Array.from({length:Math.ceil((size||Math.max(2,order.length))/teamSize)},(_,index)=>
  order.slice(index*teamSize,(index+1)*teamSize));
 const groups=size===6?[teams.map((_,index)=>index)]:
  teams.flatMap((_,index)=>index%2===0?[teams[index+1]?[index,index+1]:[index]]:[]);
 function swap(first:string,second:string){
  if(locked||first===second||!order.includes(first)||!order.includes(second))return;
  onOrder(order.map(id=>id===first?second:id===second?first:id));
 }
 const name=(id:string)=>players.find(player=>player.id===id)?.nickname??'Jogador';
 return <div className="pool-lineup">
  {groups.map((group,index)=><section key={index} className="pool-lineup-table">
   <h4>{size===6?'Triangular final':group.length===1&&size===10?'Vaga direta no triangular':'Mesa '+(index+1)}</h4>
   <div className="pool-lineup-sides">{group.map(team=><section key={team} className="pool-lineup-side"
     data-pool-side={poolTeams[team]?.color}>
    <h5>Equipe {poolTeams[team]?.name}</h5>
    {Array.from({length:teamSize},(_,seat)=>{
     const id=teams[team]?.[seat];
     if(!id)return <p key={seat} className="pool-empty-seat">Vaga livre</p>;
     return <div key={id} className="pool-lineup-player" draggable={!locked}
      onDragStart={event=>{
       setDragged(id);
       event.dataTransfer.setData('text/plain',id);
       event.dataTransfer.effectAllowed='move';
      }}
      onDragEnd={()=>setDragged(null)}
      onDragOver={event=>{if(!locked&&dragged&&dragged!==id)event.preventDefault();}}
      onDrop={event=>{
       event.preventDefault();
       if(dragged)swap(dragged,id);
       setDragged(null);
      }}>
      <strong>{name(id)}</strong>

     </div>;
    })}
   </section>)}</div>
  </section>)}
 </div>;
}
