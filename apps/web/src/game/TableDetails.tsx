import {useState} from 'react';
import type {ReactNode} from 'react';
import {GAME_CATALOG} from '@confrade/shared';
import type {GameId,Room} from '@confrade/shared';
import type {RoomsModel} from '../rooms/types.js';
import {MemberList} from '../rooms/MemberList.js';
import {Modal} from '../ui/Modal.js';
import {SoundSettings} from '../audio/useSoundEffects.js';
import type {SoundModel} from '../audio/useSoundEffects.js';

export function TableDetails({room,rooms,disabled,sound,onClose,onInvite,onEnd,onCloseRoom,onForce,forceLabel,playing,scoreboard,rules}:{room:Room;rooms:RoomsModel;disabled:boolean;sound:SoundModel;onClose:()=>void;onInvite:()=>void;onEnd:()=>void;onCloseRoom:()=>void;onForce:()=>void;forceLabel:string;playing:boolean;scoreboard:ReactNode;rules:string}) {
  const [switching,setSwitching]=useState<GameId|null>(null);const host=room.hostId===rooms.participantId;const active=room.match?.phase==='active'||room.discard?.phase==='active'||room.round?.phase==='playing';const canWithdraw=room.discard?.round.players.some(p=>p.id===rooms.participantId&&!p.withdrawn)||room.round?.players.some(p=>p.id===rooms.participantId&&p.status!=='withdrawn');
  return <aside className="game-sidebar table-details" aria-label="Detalhes da mesa">
    <header className="details-heading"><div><span className="eyebrow">SUA CONFRARIA</span><h2>A mesa</h2></div><button className="secondary sidebar-close" aria-label="Recolher detalhes" onClick={onClose}>×</button></header>
    <div className="details-invite"><div><small>SALA</small><strong>{room.code}</strong></div><button className="secondary" onClick={onInvite}>Convidar amigos</button></div>
    {host&&<section className="details-card table-management"><h3>Conduzir a mesa</h3><div className="management-actions"><button className="secondary" disabled={disabled||!playing} onClick={onForce}><span aria-hidden="true">↷</span>{forceLabel}</button><button className="secondary" disabled={disabled||!active} onClick={onEnd}><span aria-hidden="true">◼</span>Encerrar partida</button></div><label>Trocar jogo e voltar ao lobby<select aria-label="Trocar jogo e voltar ao lobby" value="" disabled={disabled} onChange={e=>setSwitching(e.target.value as GameId)}><option value="" disabled>Escolher jogo…</option>{GAME_CATALOG.filter(p=>p.available).map(p=><option key={p.id} value={p.id}>{p.title}{p.id===room.selectedGameId?' · recomeçar':''}</option>)}</select></label></section>}
    {scoreboard&&<section className="details-card details-score">{scoreboard}</section>}
    <details className="details-card" open><summary>Pessoas <span>{room.members.length}</span></summary><MemberList room={room} rooms={rooms} disabled={disabled}/></details>

    {playing&&canWithdraw&&<button className="text-button table-withdraw" disabled={disabled} onClick={()=>{void rooms.command({action:'withdraw'});}}>Desistir desta partida</button>}
    <details className="details-card"><summary>Regras desta partida</summary><p className="game-rules-summary">{rules}</p></details>
    <details className="details-card"><summary>Efeitos sonoros</summary><SoundSettings sound={sound}/></details>
    <div className="details-exit">{host?<button className="text-button danger" disabled={disabled} onClick={onCloseRoom}>Encerrar sala para todos</button>:<button className="secondary" disabled={disabled} onClick={()=>{void rooms.command({action:'leave'});}}>Sair da sala</button>}</div>
    {switching&&<Modal title="Trocar de jogo?" onClose={()=>setSwitching(null)}><p>A partida atual será encerrada. A rodada incompleta será cancelada e o gold comprometido nela será devolvido. A sala, o convite e seus participantes continuam. As regras do próximo jogo são configuradas no lobby.</p><button disabled={disabled} onClick={()=>{const gameId=switching;setSwitching(null);void rooms.command({action:'switch-game',gameId,confirmEnd:true,expectedRoomRevision:room.revision});}}>Confirmar troca de jogo</button></Modal>}
  </aside>;
}
