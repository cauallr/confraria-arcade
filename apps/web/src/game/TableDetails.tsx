import {SettingHelp} from '../ui/SettingHelp.js';
import {useState} from 'react';
import type {ReactNode} from 'react';
import {GAME_CATALOG} from '@confrade/shared';
import type {GameId,Room} from '@confrade/shared';
import type {RoomsModel} from '../rooms/types.js';
import {InvitePanel} from '../rooms/InvitePanel.js';
import {MemberList} from '../rooms/MemberList.js';
import {Modal} from '../ui/Modal.js';
import {SoundSettings} from '../audio/useSoundEffects.js';
import type {SoundModel} from '../audio/useSoundEffects.js';
import {TableFunds} from './TableFunds.js';

type MenuProps={room:Room;rooms:RoomsModel;open:boolean;onToggle:()=>void;className?:string};
export function TableMenuButton({room,rooms,open,onToggle,className='secondary'}:MenuProps) {
  const pending=room.hostId===rooms.participantId?room.members.filter(member=>member.connected&&member.request==='pending').length:0;
  return <button type="button" className={className+' table-menu-trigger'} aria-controls="table-details" aria-expanded={open}
    aria-label={open?'Fechar detalhes':'Detalhes'} onClick={onToggle}>
    {open?'Fechar detalhes':'Detalhes'}{pending>0&&<span className="request-count">{pending}</span>}
  </button>;
}

type DetailsProps={
  room:Room;rooms:RoomsModel;disabled:boolean;sound:SoundModel;lanUrls:string[];onClose:()=>void;
  rules:ReactNode;playing:boolean;force?:{label:string;run:()=>void;disabled?:boolean};extra?:ReactNode;
};
type Confirmation='end'|'lobby'|'close'|'leave'|'withdraw'|'switch';
const confirmations={
  end:{title:'Encerrar esta partida?',message:'A rodada incompleta será encerrada. A sala fica aberta para você conferir o resultado.',confirm:'Confirmar encerramento da partida'},
  lobby:{title:'Voltar ao lobby?',message:'A partida atual será encerrada e todos voltarão ao lobby da mesma sala.',confirm:'Confirmar volta ao lobby'},
  close:{title:'Encerrar esta sala?',message:'Todos os jogadores e espectadores sairão da sala.',confirm:'Confirmar encerramento'},
  leave:{title:'Sair da sala?',message:'Sua participação na partida atual será encerrada.',confirm:'Confirmar saída'},
  withdraw:{title:'Desistir desta partida?',message:'Você continuará na sala como espectador.',confirm:'Confirmar desistência'},
  switch:{title:'Trocar de jogo?',message:'Todos voltarão ao lobby com o novo jogo selecionado. O convite e os participantes da sala continuam.',confirm:'Confirmar troca de jogo'},
};

export function TableDetails({room,rooms,disabled,sound,lanUrls,onClose,rules,playing,force,extra}:DetailsProps) {
  const [confirm,setConfirm]=useState<Confirmation|null>(null);
  const [invite,setInvite]=useState(false);
  const [switching,setSwitching]=useState<GameId|null>(null);
  const host=room.hostId===rooms.participantId;
  const inProgress=room.match?.phase==='active'||room.discard?.phase==='active'||playing;
  const canEnd=room.poker?room.poker.endReason!=='manual':room.bingo?playing&&room.bingo.phase!=='claiming':inProgress;
  const seated=room.poolCup?.teams.some(t=>!t.out&&t.players.some(p=>p.id===rooms.participantId))||room.arena?.players.some(p=>p.id===rooms.participantId)||(room.horseRace?.players??room.armDuel?.roster??room.poker?.players??room.bingo?.players??room.discard?.round.players??room.round?.players??[])
    .some(seat=>seat.id===rooms.participantId&&('withdrawn' in seat?!seat.withdrawn:seat.status!=='withdrawn'));
  const paused=room.flow?.pausedAt!=null||room.bingo?.phase==='paused';
  const dialog=confirm?confirmations[confirm]:null;
  async function perform() {
    let ok:boolean|undefined;
    if(confirm==='end')ok=await rooms.command({action:'end-match'});
    if(confirm==='close')ok=await rooms.command({action:'close'});
    if(confirm==='leave')ok=await rooms.command({action:'leave'});
    if(confirm==='withdraw')ok=await rooms.command({action:'withdraw'});
    const game=confirm==='switch'?switching:confirm==='lobby'?room.selectedGameId:null;
    if(game)ok=await rooms.command({action:'switch-game',gameId:game,confirmEnd:true,expectedRoomRevision:room.revision});
    if(ok){setConfirm(null);if(confirm!=='end'&&confirm!=='withdraw')onClose();}
  }
  return <aside className="game-sidebar table-details" id="table-details" aria-label="Detalhes da mesa">
    <header className="details-heading"><h2>Detalhes da mesa</h2><button type="button" className="secondary sidebar-close" aria-label="Recolher detalhes" onClick={onClose}>×</button></header>
    <section className="details-card table-management">
      <h3>Mesa</h3>
      <div className="details-room-code"><span>Sala <strong>{room.code}</strong></span><button className="secondary" onClick={()=>setInvite(true)}>Convidar amigos</button></div>
      {host&&force&&<div className="management-actions">
        <button className="secondary" disabled={disabled||paused||force.disabled||!playing} onClick={force.run}>{force.label}</button>
      </div>}
    </section>
    {host&&<TableFunds room={room} rooms={rooms} disabled={disabled}/>}
    <details className="details-card" open><summary>Jogadores <span>{room.members.length}</span></summary><MemberList room={room} rooms={rooms} disabled={disabled}/></details>
    {extra&&<section className="details-card">{extra}</section>}
    <details className="details-card"><summary>Regras da partida</summary><div className="game-rules-summary">{rules}</div></details>
    <details className="details-card"><summary>Efeitos sonoros</summary><SoundSettings sound={sound}/></details>
    <section className="details-card table-management">
      <h3>{host?'Partida e sala':'Participação'}</h3>
      <div className="management-actions">
        {host?<><button className="secondary" disabled={disabled} onClick={()=>{
          if(inProgress)setConfirm('lobby');
          else void rooms.command({action:'return-lobby'}).then(ok=>{if(ok)onClose();});
        }}>Voltar ao lobby</button>
        <button className="secondary" disabled={disabled||!canEnd} onClick={()=>setConfirm('end')}>Encerrar partida</button>
        <button className="secondary danger" disabled={disabled} onClick={()=>setConfirm('close')}>Encerrar sala para todos</button></>:<>
          {playing&&seated&&<button className="secondary" disabled={disabled} onClick={()=>setConfirm('withdraw')}>Desistir desta partida</button>}
          <button className="secondary" disabled={disabled} onClick={()=>setConfirm('leave')}>Sair da sala</button>
        </>}
      </div>
      {host&&<SettingHelp name="Trocar jogo e voltar ao lobby" description="Encerra a mesa atual e abre o lobby com o jogo escolhido. A sala mantém os participantes e seus saldos de PO."><label>Trocar jogo e voltar ao lobby<select aria-label="Trocar jogo e voltar ao lobby" value="" disabled={disabled} onChange={event=>{
        setSwitching(event.target.value as GameId);setConfirm('switch');
      }}><option value="" disabled>Escolher jogo…</option>{GAME_CATALOG.filter(game=>game.available).map(game=><option key={game.id} value={game.id}>{game.title}{game.id===room.selectedGameId?' · recomeçar':''}</option>)}</select></label></SettingHelp>}
    </section>
    {rooms.error&&<p role="alert">{rooms.error}</p>}
    {invite&&<Modal title="Convide a confraria" onClose={()=>setInvite(false)}><InvitePanel code={room.code} lanUrls={lanUrls}/></Modal>}
    {dialog&&<Modal title={dialog.title} onClose={()=>setConfirm(null)} closeDisabled={rooms.busy}>
      <p>{dialog.message}</p>{rooms.error&&<p role="alert">{rooms.error}</p>}
      <button disabled={disabled} onClick={()=>{void perform();}}>{dialog.confirm}</button>
    </Modal>}
  </aside>;
}
