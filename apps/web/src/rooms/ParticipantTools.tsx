import {useState} from 'react';
import type {Member,Room} from '@confrade/shared';
import type {RoomsModel} from './types.js';
import {Modal} from '../ui/Modal.js';
export function ParticipantTools({member,room,rooms,disabled}:{member:Member;room:Room;rooms:RoomsModel;disabled:boolean}) {
  const [panel, setPanel] = useState<'menu'|'kick'|'transfer-host'|null>(null);
  if (room.hostId !== rooms.participantId || member.id === room.hostId) return null;
  const title = panel === 'kick' ? 'Expulsar ' + member.nickname + '?' : panel === 'transfer-host'
    ? 'Transferir para ' + member.nickname + '?' : 'Administrar ' + member.nickname;
  const close = () => setPanel(null);
  function assignCohost() {
    close();
    void rooms.command({action:'set-cohost',targetId:room.cohostId===member.id ? null : member.id});
  }
  return <>
    <button type="button" className="secondary participant-menu-trigger" aria-label={'Administrar ' + member.nickname}
      aria-haspopup="dialog" onClick={() => setPanel('menu')}>•••</button>
    {panel && <Modal title={title} onClose={close}>
      <div className="participant-actions">
        {panel === 'menu' ? <>
          {member.participation === 'approved' && <button className="secondary" disabled={disabled} onClick={() => {
            close(); void rooms.command({action:'deactivate',targetId:member.id});
          }}>Desativar {member.nickname}</button>}
          {member.connected && member.participation === 'approved' && <>
            <button className="secondary" disabled={disabled} onClick={assignCohost}>{room.cohostId === member.id ? 'Remover coanfitrião' : 'Nomear coanfitrião'}</button>
            <button className="secondary" disabled={disabled} onClick={() => setPanel('transfer-host')}>Transferir anfitrião</button>
          </>}
          <button className="secondary danger" disabled={disabled} onClick={() => setPanel('kick')}>Expulsar {member.nickname}</button>
        </> : <>
          <p>{panel === 'kick' ? 'A participação atual será encerrada como desistência. Esta sessão ficará bloqueada na sala até você liberá-la.'
            : 'Essa pessoa receberá o controle da sala e dos personagens do anfitrião.'}</p>
          <button disabled={disabled} onClick={() => {
            close();
            void rooms.command(panel === 'kick' ? {action:panel,targetId:member.id}
              : {action:panel,targetId:member.id,expectedRoomRevision:room.revision});
          }}>Confirmar {panel === 'kick' ? 'expulsão' : 'transferência'}</button>
          <button className="secondary" onClick={() => setPanel('menu')}>Voltar às opções</button>
        </>}
      </div>
    </Modal>}
  </>;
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
