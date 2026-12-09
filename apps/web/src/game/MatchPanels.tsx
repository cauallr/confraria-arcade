import {AnimatedValue} from './AnimatedValue.js';
import { useEffect, useState } from 'react';
import type { PublicMatch } from '@confrade/shared';
import type {CSSProperties,ReactNode} from 'react';

export function TurnClock({deadline,duration=0,frozenAt=null}:{deadline:number|null;duration?:number;frozenAt?:number|null}) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{if(!deadline||frozenAt!==null) return;const timer=setInterval(()=>setNow(Date.now()),250);return ()=>clearInterval(timer);},[deadline,frozenAt]);
  const seconds=deadline?Math.max(0,Math.ceil((deadline-(frozenAt??now))/1000)):0;
  return deadline?<span className="turn-clock" role="timer" data-urgent={seconds<=5} style={{'--time-left':Math.min(100,seconds/Math.max(1,duration||seconds)*100)+'%'} as CSSProperties} aria-label="Tempo da mão">{seconds}s</span>:null;
}
export function ScoreDock({children}:{children:ReactNode}) {
  const [open,setOpen]=useState(false);
  return <aside className="score-dock" data-open={open} aria-label="Consultar placar">
    <button className="secondary score-dock-tab" type="button" aria-expanded={open} aria-controls="score-dock-panel"
      onClick={()=>setOpen(value=>!value)}>Placar <span aria-hidden="true">{open?'‹':'›'}</span></button>
    {open&&<div className="score-dock-panel" id="score-dock-panel">{children}</div>}
  </aside>;
}

export function MatchScoreboard({match}:{match:PublicMatch}) {
  return <section className="match-scoreboard" aria-label="Placar da partida"><h3>Placar da partida</h3><p>{match.config.scoring==='gold'?'Gold fictício dos personagens':match.config.scoring==='points'?'Pontos, sem apostas':'Livre, sem apostas'} · {match.completedRounds} rodadas concluídas</p><ul>{[...match.players].sort((a,b)=>match.config.scoring==='gold'?b.gold-a.gold:b.points-a.points||b.lives-a.lives).map(p=><li key={p.id}><strong>{p.nickname}{p.kind==='npc'?' · personagem':''}</strong><span>{match.config.scoring==='gold'?<><AnimatedValue value={p.gold}/> gold · começou com {p.initialGold}</>:match.config.scoring==='points'?<><AnimatedValue value={p.points}/> pontos</>:'Sem apostas'}{match.config.ending==='elimination'&&match.config.scoring==='points'?<> · <AnimatedValue value={p.lives}/> vidas</>:''}</span><small>{p.withdrawn?'Desistiu da partida':p.eliminated?'Eliminado':match.winnerIds.includes(p.id)?'Vencedor da partida':'Na mesa'}</small></li>)}</ul></section>;
}
export function MatchStatus({match}:{match:PublicMatch}) {
  const names=match.players.filter(p=>match.winnerIds.includes(p.id)).map(p=>p.nickname).join(', ');
  return <span className="match-status" data-testid="match-status">{match.phase==='finished'?`Partida encerrada${names?` · ${match.winnerIds.length>1?'Empate final':'Vencedor'}: ${names}`:''}`:match.config.ending==='rounds'?`${match.completedRounds} de ${match.config.rounds} rodadas concluídas`:match.config.ending==='target'?`Meta ${match.config.targetPoints} pontos`:match.config.ending==='elimination'?'Partida por eliminação':'Encerramento pelo anfitrião'}</span>;
}
