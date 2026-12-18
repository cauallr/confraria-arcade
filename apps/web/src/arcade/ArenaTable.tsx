import {poolTeams} from '../rooms/poolTeamColors.js';
import {TableIdentity} from '../game/TableSocial.js';
import {useEffect,useState,useRef} from 'react';
import type {ReactNode} from 'react';
import type {Arena,ArenaMove,Room} from '@confrade/shared';
import {variantNames,variantRules,DEFAULT_TABLE_PO,face,nextValue,ranks} from '@confrade/shared';
import type {RoomLobbyProps} from '../rooms/types.js';
import {SoundButton,type SoundModel} from '../audio/useSoundEffects.js';
import {TableDetails,TableMenuButton} from '../game/TableDetails.js';
import {TablePauseButton} from '../game/TableFlow.js';
import {ResultBanner} from '../game/ResultBanner.js';
import {Billiards} from './Billiards.js';
import {Ride} from './Ride.js';
import './arena.css';
import './full-table.css';
import '../rooms/pool-teams.css';
import {Modal} from '../ui/Modal.js';

export type BoardProps={a:Arena;me:number;now:number;blocked:boolean;send:(m:ArenaMove)=>void;play:SoundModel['play']};
const titles={pool:'Sinuca · Bola 8',truco:'Truco Paulista',gallop:'Grande Prêmio'};
const rules={
 pool:'Aponte na mesa, ajuste a força e confirme. A primeira bola válida define lisas ou listradas, inclusive na saída. Acerte seu grupo primeiro. É preciso encaçapar ou tocar uma tabela depois do contato. Falta dá branca na mão. Depois de limpar seu grupo, encaçape a 8 em qualquer caçapa. A 8 antecipada ou com falta dá a vitória ao rival.',
 truco:'Até 12 pontos. Duplas em lugares alternados. Ordem crescente 4 5 6 7 Q J K A 2 3. A carta seguinte à vira é manilha, de ♦ a ♣ passando por ♠ e ♥. Duas rodadas vencem. Em empate vale a primeira vitória. Três empates anulam a mão. Aumentos de 3, 6, 9 e 12. Com 11, aceite por 3 ou corra por 1. Em 11 a 11, jogue no escuro.',
 gallop:'Toque ou pressione espaço durante 15 segundos. Até dez passadas por segundo. Quem fizer mais passadas vence.'
};
const spanishSuits=[
 {name:'Ouros',y:15},
 {name:'Espadas',y:233},
 {name:'Copas',y:342},
 {name:'Bastos',y:125},
] as const;
// Colunas da imagem original, na ordem 1–7, sota, cavalo e rei.
const spanishColumns=[34,97,159,222,284,347,409,472,534,596];
const spanishRanks=[4,5,6,7,10,11,12,1,2,3];
const courtNames:Record<number,string>={10:'Sota',11:'Cavalo',12:'Rei'};

function CardFace({card,spanish=false}:{card:number;spanish?:boolean}){
 if(spanish&&card>=0){
  const suit=spanishSuits[card%4]!;
  const rank=spanishRanks[Math.floor(card/4)]!;
  const title=(courtNames[rank]??rank)+' de '+suit.name;
  const x=spanishColumns[rank>=10?rank-3:rank-1];
  return <svg className="spanish-card" role="img" aria-label={title} viewBox={`${x} ${suit.y} 55 86`}>
   <title>{title}</title>
   <image href="/gauderio.jpg" width="665" height="446"/>
  </svg>;
 }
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
 const limit=a.variant==='gauderio'?4:12;
 const envido=a.envido==='envido'||a.envido==='falta';
 const canRaise=!envido&&(a.variant==='gauderio'||!a.scores.includes(a.variant==='mineiro'?10:11))&&(answering?a.ask<limit:turn&&a.value<limit&&a.raiseSide!==1-me%2);
 return <>
  <div className="felt">
   {a.variant==='paulista'?<aside>Vira <b className="deck-card" data-red={[0,2].includes(a.vira%4)}>{face(a.vira)}</b> Manilha {ranks[(Math.floor(a.vira/4)+1)%10]}</aside>:<aside>{a.variant==='mineiro'?'4♣ 7♥ A♠ 7♦':'1 de Espadas, 1 de Bastos, 7 de Espadas, 7 de Ouros'} · {a.bonus||variantNames[a.variant]}</aside>}
   <div className="tricks">{!a.cards.length&&<span className="trick-empty">♣</span>}{a.cards.map(c=><div key={c.seat}><b className="deck-card" data-red={[0,2].includes(c.card%4)}><CardFace card={c.card} spanish={a.variant==='gauderio'}/></b>{a.players[c.seat]?.nickname}</div>)}</div>
   <span>Mão {a.handNo} · vale {a.value}{a.tricks.length?' · ':''}{a.tricks.map(t=>t<0?'Empate':t?'Azul':'Ouro').join(' / ')}</span>
  </div>
  <div className="arena-actions" aria-label="Sua mão">
   {cards.map((c,index)=><button className="deck-card" key={a.handNo+':'+index} data-red={[0,2].includes(c%4)}
    disabled={!turn} onClick={()=>{send({type:'card',index,covered:covered&&!!a.tricks.length});setCovered(false);}}><CardFace card={c} spanish={a.variant==='gauderio'}/></button>)}
   {turn&&a.envido==='open'&&!a.tricks.length&&<><button onClick={()=>send({type:'envido'})}>Envido</button><button onClick={()=>send({type:'falta'})}>Falta envido</button></>}
   {turn&&!!a.tricks.length&&<button aria-pressed={covered} onClick={()=>setCovered(!covered)}>{covered?'Desmarcar':'Cobrir carta'}</button>}
   {!a.finished&&answering&&<><button disabled={blocked} onClick={()=>send({type:'yes'})}>Aceitar {!envido&&a.ask===11?(a.variant==='mineiro'?4:3):a.ask}</button>
   <button disabled={blocked} onClick={()=>send({type:'no'})}>Correr</button></>}
   {!a.finished&&canRaise&&<button disabled={blocked} onClick={()=>send({type:'raise'})}>{a.value===1&&!a.ask?'Truco!':'Pedir '+nextValue(a.ask||a.value,a.variant)}</button>}
  </div>
 </>;
}

type Props=RoomLobbyProps&{room:Room;sound:SoundModel};
export default function ArenaTable(props:Props){
 const {room,rooms}=props;
 const cup=room.poolCup;
 const [selected,select]=useState('');
 const [standings,show]=useState(false);
 if(!cup)return room.arena?<Board {...props} a={room.arena}/>:null;
 const own=cup.tables.find(t=>t.players.some(p=>p.id===rooms.participantId));
 const current=cup.tables.find(t=>t.id===selected)??own??cup.tables[0]!;
 const ended=cup.stage==='finished'||cup.stage==='cancelled';
 const team=(i:number)=>cup.teams[i]?.players.map(p=>p.nickname).join(' + ')??'Sem vencedor';
 const phase=cup.parallel?'Mesas livres':cup.stage==='qualifying'?'Eliminatórias':cup.stage==='cancelled'?'Torneio cancelado':ended?'Resultado':cup.finalists.length===2?'Final':'Triangular · '+cup.round+'/3';
 const champions=cup.teams.flatMap((t,i)=>cup.winners.includes(t.players[0]!.id)?[team(i)]:[]);
 const teamIndex=(playerId:string)=>cup.teams.findIndex(side=>side.players.some(player=>player.id===playerId));
 const fixtures=[
  ...cup.results.map((result,index)=>({...result,key:result.tableId??'result-'+index,status:result.winner>=0?'Concluída':'Sem vencedor'})),
  ...cup.tables.flatMap((table,index)=>{
   if(cup.results.some(result=>result.tableId===table.id))return [];
   const winner=table.winners[0];
   const status=winner!==undefined?'Concluída':ended?'Sem vencedor':'Em andamento';
   return [{key:table.id,number:cup.tableNumbers?.[index]??index+1,phase:cup.stage==='final'?'final':'qualifying',
    left:teamIndex(table.players[0]!.id),right:teamIndex(table.players[1]!.id),
    winner:winner===undefined?-1:teamIndex(table.players[winner]!.id),status}];
  }),
 ];
 const ranking=<div className="cup-ranking">
   <h3>{phase}</h3>
   {champions.length>0&&<strong>{cup.parallel?'Vencedores':champions.length>1?'Empate':'Campeões'} · {champions.join(' / ')}</strong>}
   {!cup.parallel&&<ol>{cup.teams.map((t,i)=><li key={i}>{team(i)} · {t.out?'Fora da disputa':cup.stage==='qualifying'?(cup.finalists.includes(i)?'Classificada':'Eliminatórias'):t.wins+' vitórias · '+t.fouls+' faltas'} <small>{t.players.map(p=>p.nickname+' '+(room.po?.[p.id]??DEFAULT_TABLE_PO)+' PO').join(' · ')}</small></li>)}</ol>}
   <div className="cup-results">
    {fixtures.map((fixture,index)=><section className="cup-result-table" key={fixture.key}>
     <h4>Mesa {fixture.number??index+1}{!cup.parallel&&' · '+(fixture.phase==='final'?'Final':'Eliminatórias')}</h4>
     <div className="pool-lineup-sides">
      {[fixture.left,fixture.right].map(side=>{
       const entry=cup.teams[side];
       if(!entry)return null;
       const style=poolTeams.find(option=>option.color===entry.color)??poolTeams[side];
       return <div className="pool-lineup-side" key={side} data-pool-side={style?.color}>
        <strong>Equipe {style?.name}{side===fixture.winner?' · Vencedora':''}</strong>
        {entry.players.map(player=><div key={player.id}>{player.nickname}<small>{room.po?.[player.id]??DEFAULT_TABLE_PO} PO</small></div>)}
       </div>;
      })}
     </div>
     <p>{fixture.status}</p>
    </section>)}
   </div>
   {!cup.parallel&&<p>Na final, vence a dupla com mais vitórias. Menos faltas desempata. Persistindo o empate, o prêmio é dividido.</p>}
   {room.tablePot&&<p>{room.tablePot.settled?'Prêmio distribuído':'Pote'} · {room.tablePot.amount} PO</p>}
 </div>;
 if(ended)return <main className="cup-finish"><section><h1>{cup.parallel?'Resultados da Sinuca':'Torneio de Sinuca'}</h1>{ranking}
   {room.hostId===rooms.participantId?<button disabled={!props.connected||rooms.busy} onClick={()=>void rooms.command({action:'return-lobby'})}>Voltar ao lobby</button>:<p>Aguarde o anfitrião voltar ao lobby.</p>}
   {rooms.error&&<p role="alert">{rooms.error}</p>}
 </section></main>;
 return <>
  <Board key={current.id} {...props} room={{...room,arena:current}} a={current} cupTools={<>
   <button className="secondary cup-phase" onClick={()=>show(true)}>{phase}</button>
   {cup.tables.length>1&&<select aria-label="Assistir mesa" value={current.id} onChange={e=>select(e.target.value)}>
    {cup.tables.map((t,i)=><option key={t.id} value={t.id}>Mesa {cup.tableNumbers?.[i]??i+1}{t===own?' · Sua':''}{t.finished?' ✓':t.players[t.turn]?.id===rooms.participantId?' · Sua vez':room.npcs.some(n=>n.id===t.players[t.turn]?.id)&&room.hostId===rooms.participantId?' · NPC':''}</option>)}
   </select>}
  </>}/>
  {standings&&<Modal title="Classificação" onClose={()=>show(false)}>{ranking}</Modal>}
 </>;
}
function Board({room,a,rooms,connected,lanUrls,sound,cupTools}:Props&{a:Arena;cupTools?:ReactNode}){
 const [full,setFull]=useState(!!document.fullscreenElement);
 useEffect(()=>{
  const update=()=>setFull(!!document.fullscreenElement);
  document.addEventListener('fullscreenchange',update);
  return ()=>document.removeEventListener('fullscreenchange',update);
 },[]);
 const [summary,setSummary]=useState(false);
 const [details,setDetails]=useState(false);
 const [clock,setClock]=useState(()=>room.flow?.serverTime??0);
 const sample=room.flow?.serverTime;
 const sampleReceived=useRef(performance.now());
 useEffect(()=>{sampleReceived.current=performance.now();},[sample]);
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
 const viewer=a.players.findIndex(p=>p.id===rooms.participantId);
 const host=room.hostId===rooms.participantId;
 const active=a.ask?a.answer:a.turn;
 const poolTeam=(index:number)=>{
  const team=room.poolCup?.teams.findIndex(duo=>duo.players.some(player=>player.id===a.players[index]?.id));
  return poolTeams.find(option=>option.color===(team===undefined?undefined:room.poolCup?.teams[team]?.color))??poolTeams[team!==undefined&&team>=0?team:index%2]!;
 };
 const npc=host&&a.game!=='gallop'?room.npcs.find(p=>p.id===a.players[active]?.id&&p.controllerId===rooms.participantId):undefined;
 const me=npc?active:viewer;
 const perspective=viewer>=0?viewer:Math.max(0,a.players.findIndex(p=>host&&room.npcs.some(n=>n.id===p.id)));
 const disabled=!connected||rooms.busy||rooms.replaced;
 const blocked=disabled||room.flow?.pausedAt!=null||me<0||a.finished||details||summary;
 const moving=a.game==='pool'&&!!room.flow&&now<a.ready;
 const ended=a.finished&&!moving;
 const canReplay=a.players.every(p=>room.npcs.some(n=>n.id===p.id)||room.members.some(m=>m.id===p.id&&m.connected&&m.participation==='approved'));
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
 const title=a.game==='truco'?'Truco '+variantNames[a.variant]:titles[a.game];
 const instructions=a.game==='truco'&&a.variant!=='paulista'?variantRules[a.variant]:rules[a.game];
 const names=a.winners.map(i=>a.players[i]!.nickname);
 const race=a.game==='gallop';
 const seats=a.players.map((p,i)=>({...p,i,score:a.scores[race?i:i%2]!}));
 if(a.game==='pool')seats.sort((x,y)=>x.i%2-y.i%2);
 if(race)seats.sort((x,y)=>y.score-x.score);

 return <main className="arena-hall" data-kind={a.game} data-four={a.players.length===4} data-ended={ended} data-cup={!!room.poolCup}>
  <header><h1>{title}</h1>{cupTools}
   {room.tablePot&&!race&&<small className="arena-pot">{room.tablePot.settled?'Pago':'Pote'} · {room.tablePot.amount} PO</small>}
   {a.game==='pool'&&<button className="secondary" aria-haspopup="dialog" onClick={()=>setSummary(true)}>Resumo</button>}
   <button className="secondary arena-fullscreen" aria-label={full?'Sair da tela cheia':'Tela cheia'} onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>{})}>{full?'↙':'⛶'}</button><SoundButton sound={sound}/>
   {(!ended||room.poolCup)&&<TablePauseButton room={room} rooms={rooms} disabled={disabled}/>}
   <TableMenuButton room={room} rooms={rooms} open={details} onToggle={()=>setDetails(!details)}/>
  </header>
  <div className="arena-seats">{seats.map(({id,i,nickname,score})=><span key={id} data-seat={(i-perspective+seats.length)%seats.length*(4/seats.length)} data-pool-side={a.game==='pool'?poolTeam(i).color:undefined} data-active={a.game==='truco'&&!moving&&!ended&&(a.ask?active%2===i%2:active===i)}>
   {a.game==='pool'&&i===active&&!moving&&!ended&&<span className="pool-turn-arrow" role="img" aria-label="Vez de jogar">➤</span>}
   {!race&&<TableIdentity id={id} nickname={nickname} index={i}/>}
   {a.game==='pool'&&seats.length===4&&<b className="pool-side-label">Equipe {poolTeam(i).name}</b>}{a.game==='truco'&&seats.length===4&&(i%2?'Dupla Azul · ':'Dupla Ouro · ')}{race?(1+a.scores.filter(v=>v>score).length)+'º ':''}{nickname}{viewer===i?' (você)':''} <small className="arena-po">{room.po?.[id]??DEFAULT_TABLE_PO} PO</small> · {moving?'…':score}
   {a.game==='pool'&&a.group>=0&&!moving?score===7?' · bola 8':((a.group^(i%2))?' listradas':' lisas'):a.game==='truco'?' · '+a.counts[i]+' cartas':''}
   {a.game==='pool'&&i<2&&a.group>=0&&!moving&&<span className="pool-rack" aria-label="Bolas restantes">
    {a.balls.filter(b=>!b.out&&b.n!==0&&b.n!==8&&Number(b.n>8)===(a.group^i)).map(b=>
      <i key={b.n} data-stripe={b.n>8} style={{backgroundColor:['#efb532','#3570ce','#db4947','#9750cf','#eb7626','#209673','#a73354'][(b.n-1)%8]}}>{b.n}</i>)}
    {score===7&&<i>8</i>}
   </span>}
   {a.game==='truco'&&me!==i&&<span aria-hidden="true" className="cards-left">{Array.from({length:a.counts[i]??0},(_,k)=><i key={k}/>)}</span>}
   {room.npcs.some(n=>n.id===id)?' · NPC':!room.members.find(m=>m.id===id)?.connected?' · ausente':''}</span>)}</div>
  <div className={a.game==='pool'?'pool-status-area':'arena-status-contents'}>
  <div className="arena-note" role="status" data-pool-side={a.game==='pool'&&!ended?poolTeam(active).color:undefined}>{a.game==='pool'&&seats.length===4&&!ended&&!moving&&connected&&room.flow?.pausedAt==null&&<strong className="pool-side-label">Vez da equipe {poolTeam(active).name}</strong>}{!connected?'Reconectando…':room.flow?.pausedAt!=null?'Pausa':ended?(names.length?(race&&names.length>1?'Empate entre ':'Vitória de ')+names.join(' e '):a.note):moving?'Tacada em curso…':race?'Espaço ou toque · 15 segundos':(a.ask?(a.envido==='falta'||a.envido==='envido'?a.note+' · '+a.ask:a.ask===11?(a.variant==='mineiro'?'Mão de dez':'Mão de onze'):'Pedido de '+a.ask)+' · '+(me>=0&&me%2===a.answer%2?'Responda':'Aguardando '+a.players[active]?.nickname):a.note+(a.deadline?'':' · '+(me===active?'Sua vez':'Vez de '+a.players[active]?.nickname)))}</div>
  {npc&&!ended&&!moving&&!a.deadline&&<strong className="arena-controller" role="status">Controlando {npc.nickname} · NPC</strong>}
  </div>
  {!!rooms.partnerCards?.length&&<p className="arena-partner">Cartas da dupla · {rooms.partnerCards.map(face).join(' · ')}</p>}
  {race?<Ride {...props}/>:a.game==='pool'?<div className="cup-table-layout">
   <Billiards key={me} {...props} aim={rooms.poolAims.find(p=>p.id===a.id)} publish={rooms.aimPool} cueColor={poolTeam(moving?(a.shot?.shooter??a.turn):a.turn).cue}/>
  </div>:<Truco key={a.handNo+':'+me} {...props} cards={rooms.arenaCards??[]}/>}
  {ended&&room.poolCup&&<p className="cup-wait">{room.poolCup.advanceAt?'Próxima fase em instantes…':'Mesa concluída · acompanhe as outras mesas pelo seletor.'}</p>}
  {ended&&!room.poolCup&&<div className="arena-actions arena-replay">
   <ResultBanner names={names} tie={race&&names.length>1} label={title} summary={seats.map(p=>p.nickname+' '+p.score).join(' · ')}/>
   {host?<><button disabled={disabled||!canReplay} onClick={()=>void rooms.command({action:'start-round',variant:a.variant,playerIds:a.players.map(p=>p.id),expectedRoomRevision:room.revision,gallop:race})}>Revanche</button>
    <button disabled={disabled} onClick={()=>void rooms.command({action:'return-lobby'})}>Voltar ao lobby</button></>:<p>Aguarde o anfitrião para a revanche.</p>}
  </div>}
  {race&&me<0&&!(host&&a.players.some(p=>room.npcs.some(n=>n.id===p.id)))&&<small>Você está assistindo</small>}
  {rooms.error&&<p className="arena-alert" role="alert">{rooms.error}</p>}
  {race&&<details><summary>Como jogar</summary>{instructions}</details>}
  {summary&&<Modal title="Resumo da mesa" onClose={()=>setSummary(false)}>
   <PoolTime start={a.start} sample={sample??a.start} received={sampleReceived} stopped={a.finished?a.ready:room.flow?.pausedAt}/>
   <p>{a.finished?'Encerrada':'Em jogo'} · Rodada de tacadas {Math.max(1,(a.poolStats?.reduce((total,side)=>total+side.shots,0)??0)+(moving||a.finished?0:1))}</p>
   {[0,1].map(side=>{
    const team=poolTeam(side),stats=a.poolStats?.[side];
    const balls=stats?.pocketed??[];
    return <section key={side} data-pool-side={team.color} className="pool-summary-team">
     <h3>Equipe {team.name}</h3><p>{a.players.filter((_,i)=>i%2===side).map(p=>p.nickname).join(' e ')}</p>
     <p>{a.group<0?'Grupo em aberto':(a.group^side)?'Listradas':'Lisas'} · {stats?.shots??0} tacadas</p>
     <p>Bolas encaçapadas pela equipe ({balls.length}){balls.length?' · '+balls.join(', '):''}</p>
    </section>;
   })}
  </Modal>}
  {details&&<TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} lanUrls={lanUrls} onClose={()=>setDetails(false)} rules={<p>{instructions}</p>} playing={!ended||!!room.poolCup}/>}
 </main>;
}

function PoolTime({start,sample,received,stopped}:{start:number;sample:number;received:{current:number};stopped:number|null|undefined}){
 const [clock,setClock]=useState(sample);
 useEffect(()=>{
  if(stopped!=null)return;
  const tick=()=>setClock(sample+performance.now()-received.current);
  tick();
  const timer=window.setInterval(tick,500);
  return ()=>window.clearInterval(timer);
 },[sample,stopped,received]);
 const seconds=Math.floor(Math.max(0,(stopped??clock)-start)/1000);
 return <p>Tempo de partida · {Math.floor(seconds/60)}min {String(seconds%60).padStart(2,'0')}s</p>;
}
