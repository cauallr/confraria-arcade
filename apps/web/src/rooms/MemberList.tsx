import {ParticipantTools,RoomAdministration,memberRole} from './ParticipantTools.js';
import type { Room } from '@confrade/shared';
import type { RoomsModel } from './types.js';

export function MemberList({ room, rooms, disabled }: { room: Room; rooms: RoomsModel; disabled: boolean }) {
  const host = room.hostId === rooms.participantId;
  const me = room.members.find((member) => member.id === rooms.participantId);
  return <div className="members-panel">
    <div className="members-heading"><h3>{host ? 'Painel do anfitrião' : 'Na confraria'}</h3><span data-testid="member-count">{room.members.length} / {room.capacity} pessoas</span></div>
    <p className="panel-intro">{host ? 'Receba os convidados e decida os pedidos de participação.' : 'Quem está por aqui e como participa da sala.'}</p>
    <ul className="members-list">{room.members.map((member) => <li key={member.id} data-testid="member-row">
      <div><strong>{member.nickname}{member.id === rooms.participantId && <span className="you"> · você</span>}</strong><p>{memberRole(member,room)}</p>{member.id !== room.hostId && member.request === 'pending' && <span className="request-status">Aguardando aprovação</span>}{member.request === 'rejected' && <span className="request-status">Participação não aprovada</span>}</div>
      {host && member.request === 'pending' && member.connected && <div className="decision-actions"><button disabled={disabled} onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: true }); }} aria-label={`Aprovar ${member.nickname}`}>Aprovar</button><button disabled={disabled} className="secondary" onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: false }); }} aria-label={`Rejeitar ${member.nickname}`}>Rejeitar</button></div>}
      <ParticipantTools member={member} room={room} rooms={rooms} disabled={disabled}/>
    </li>)}</ul>
    {!host && me?.request === 'pending' && <p className="lobby-note">Você entrou como espectador. O anfitrião recebeu sua solicitação de participação.</p>}
    {!host && me?.request === 'approved' && <p className="lobby-note" role="status">Sua participação foi aprovada. Você joga na próxima partida compatível.</p>}
    <RoomAdministration room={room} rooms={rooms} disabled={disabled}/>
  </div>;
}
