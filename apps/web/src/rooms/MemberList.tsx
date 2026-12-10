import {ParticipantTools,RoomAdministration,memberRole} from './ParticipantTools.js';
import type { Room } from '@confrade/shared';
import type { RoomsModel } from './types.js';

export function MemberList({ room, rooms, disabled }: { room: Room; rooms: RoomsModel; disabled: boolean }) {
  const current=room.horseRace?.players??room.armDuel?.roster??room.poker?.players??room.bingo?.players??room.discard?.round.players??room.round?.players??[];
  const host = room.hostId === rooms.participantId;
  const canQueue=!!room.flow;
  const me = room.members.find((member) => member.id === rooms.participantId);
  return <div className="members-panel">
    <div className="members-heading"><h3>{host ? 'Painel do anfitrião' : 'Na confraria'}</h3><span data-testid="member-count">{room.members.length} / {room.capacity} pessoas</span></div>
    <p className="panel-intro">{host ? 'Receba os convidados e decida os pedidos de participação.' : 'Quem está por aqui e como participa da sala.'}</p>
    <ul className="members-list">{room.members.map((member) => <li key={member.id} data-testid="member-row">
      <div><strong>{member.nickname}{member.id === rooms.participantId && <span className="you"> · você</span>}</strong><p>{memberRole(member,room)}</p>{member.id !== room.hostId && member.request === 'pending' && <span className="request-status">Aguardando aprovação</span>}{member.request === 'rejected' && <span className="request-status">Participação não aprovada</span>}{room.seatQueue?.includes(member.id)&&<span className="request-status queued-seat">{room.seatIncoming?.includes(member.id)?'Entra na próxima partida':'Na fila para a próxima vaga'}</span>}</div>
      {host && member.request === 'pending' && member.connected && <div className="decision-actions"><button disabled={disabled} onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: true }); }} aria-label={`Aprovar ${member.nickname}`}>{canQueue?'Aprovar para a próxima':'Aprovar'}</button><button disabled={disabled} className="secondary" onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: false }); }} aria-label={`Rejeitar ${member.nickname}`}>Rejeitar</button></div>}
      {host&&canQueue&&member.connected&&member.request!=='pending'&&!room.seatQueue?.includes(member.id)&&!current.some(seat=>seat.id===member.id&&('withdrawn' in seat?!seat.withdrawn:seat.status!=='withdrawn'))&&
        <button className="secondary seat-next-control" disabled={disabled} onClick={()=>{void rooms.command({action:'seat-next',playerId:member.id});}}>Colocar na próxima</button>}
      <ParticipantTools member={member} room={room} rooms={rooms} disabled={disabled}/>
    </li>)}</ul>
    {!host && me?.request === 'pending' && <p className="lobby-note">Você entrou como espectador. O anfitrião recebeu sua solicitação de participação.</p>}
    {!host && me?.request === 'approved' && <p className="lobby-note" role="status">Sua participação foi aprovada.</p>}
    <RoomAdministration room={room} rooms={rooms} disabled={disabled}/>
  </div>;
}
