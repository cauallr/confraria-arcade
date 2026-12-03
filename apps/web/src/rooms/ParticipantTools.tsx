import {useState} from 'react';
import type {Member,Room} from '@confrade/shared';
import type {RoomsModel} from './types.js';
import {Modal} from '../ui/Modal.js';
export function ParticipantTools({member,room,rooms,disabled}:{member:Member;room:Room;rooms:RoomsModel;disabled:boolean}) {
  const [confirm,setConfirm]=useState<'kick'|'transfer-host'|null>(null);
  if(room.hostId!==rooms.participantId||member.id===room.hostId) return null;
  return <><details className="participant-tools"><summary aria-label={`Administrar ${member.nickname}`}>•••</summary><div>
    {member.participation==='approved'&&<button className="secondary" disabled={disabled} onClick={()=>{void rooms.command({action:'deactivate',targetId:member.id});}}>Desativar {member.nickname}</button>}
    {member.connected&&member.participation==='approved'&&<><button className="secondary" disabled={disabled} onClick={()=>{void rooms.command({action:'set-cohost',targetId:room.cohostId===member.id?null:member.id});}}>{room.cohostId===member.id?'Remover coanfitrião':'Nomear coanfitrião'}</button><button className="secondary" disabled={disabled} onClick={()=>setConfirm('transfer-host')}>Transferir anfitrião</button></>}
    <button className="secondary danger" disabled={disabled} onClick={()=>setConfirm('kick')}>Expulsar {member.nickname}</button>
  </div></details>{confirm&&<Modal title={confirm==='kick'?`Expulsar ${member.nickname}?`:`Transferir para ${member.nickname}?`} onClose={()=>setConfirm(null)}><p>{confirm==='kick'?'A participação atual será encerrada como desistência. Esta sessão ficará bloqueada na sala até você liberá-la.':'Essa pessoa receberá o controle da sala e as mãos dos personagens. Você continuará vendo apenas sua própria mão humana.'}</p><button disabled={disabled} onClick={()=>{const action=confirm;setConfirm(null);void rooms.command(action==='kick'?{action,targetId:member.id}:{action,targetId:member.id,expectedRoomRevision:room.revision});}}>Confirmar {confirm==='kick'?'expulsão':'transferência'}</button></Modal>}</>;
}
export function RoomAdministration({room,rooms,disabled}:{room:Room;rooms:RoomsModel;disabled:boolean}) {
  const host=room.members.find(p=>p.id===room.hostId);const cohost=room.members.find(p=>p.id===room.cohostId);
  return <div className="room-administration">
    {!host?.connected&&<p className="room-alert" role="status">O anfitrião está desconectado. Após 60 segundos, {cohost?.connected&&cohost.participation==='approved'?cohost.nickname:'o jogador aprovado e conectado mais antigo'} assume. Sem candidato, a sala aguarda retorno.</p>}
    {cohost&&<p className="cohost-note">✦ Coanfitrião: <strong>{cohost.nickname}</strong><small>Tem prioridade para assumir. Os controles continuam com o anfitrião atual.</small></p>}
    {room.hostId===rooms.participantId&&!!rooms.administration?.blocked.length&&<details className="blocked-members"><summary>Sessões bloqueadas ({rooms.administration.blocked.length})</summary><ul>{rooms.administration.blocked.map(p=><li key={p.id}><span>{p.nickname}</span><button className="secondary" disabled={disabled} onClick={()=>{void rooms.command({action:'unblock',targetId:p.id});}} aria-label={`Liberar ${p.nickname}`}>Liberar entrada</button></li>)}</ul><p>Liberar permite pedir entrada novamente. Ainda será necessária aprovação para jogar.</p></details>}
  </div>;
}
export function memberRole(member:Member,room:Room) {return `${member.id===room.hostId?'Anfitrião':member.id===room.cohostId?'Coanfitrião · Jogador aprovado':member.participation==='approved'?'Jogador aprovado':'Espectador'} · ${member.connected?'Conectado':member.absent?'Ausente':'Desconectado'}`;}
