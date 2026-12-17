import {DEFAULT_TABLE_PO} from '@confrade/shared';
import type { CSSProperties } from 'react';
import type { PublicBingo, Room } from '@confrade/shared';
import { PlayerAvatar } from '../profile/PlayerAvatar.js';
import { TableIdentity } from '../game/TableSocial.js';

const places = [
  { x: 23, y: 77, scale: 1.12 }, { x: 77, y: 77, scale: 1.12 },
  { x: 30, y: 59, scale: .95 }, { x: 70, y: 59, scale: .95 },
  { x: 17, y: 48, scale: .83 }, { x: 83, y: 48, scale: .83 },
  { x: 12, y: 66, scale: 1.01 }, { x: 88, y: 66, scale: 1.01 },
  { x: 7.5, y: 86, scale: 1.14 }, { x: 92.5, y: 86, scale: 1.14 },
];

export function BingoAudience({ room, round, viewer, onInspect }: {
  room: Room;
  round: PublicBingo;
  viewer: string | null;
  onInspect: (id: string) => void;
}) {
  const audience = room.members.filter(member => !round.players.some(player => player.id === member.id));
  const winners = [...round.winners.line, ...round.winners.full];
  return <>
    <ul className="bingo-seats" aria-label="Jogadores no salão">
      {round.players.map((player, index) => {
        const member = room.members.find(entry => entry.id === player.id);
        const npc = player.kind === 'npc';
        const self = player.id === viewer;
        const present = npc ? room.members.some(entry => entry.id === room.hostId && entry.connected) : member?.connected;
        const state = player.withdrawn ? 'Saiu' : !present ? 'Ausente' : npc ? player.autoMark ? 'NPC automático' : 'NPC' : self ? 'Você' : player.id === room.hostId ? 'Anfitrião' : null;
        const won = winners.some(claim => claim.playerId === player.id);
        const claiming = round.claimants.some(claim => claim.playerId === player.id);
        const place = places[index]!;
        return <li className="bingo-seat" key={player.id}
          style={{ '--seat-x': place.x + '%', '--seat-y': place.y + '%', '--seat-scale': place.scale } as CSSProperties}
          data-self={self} data-npc={npc} data-absent={player.withdrawn || !present} data-winning={won || claiming}>
          <button type="button" className="bingo-seat-button" onClick={() => onInspect(player.id)}
            aria-label={(round.publicTickets ? 'Ver cartelas de ' : 'Ver jogador ') + player.nickname}>
            <span className="bingo-seat-scenery" aria-hidden="true" />
            <span className="bingo-seat-avatar">
              <TableIdentity id={player.id} nickname={player.nickname} interactive={false} index={index} facing={place.x < 50 ? 'right' : 'left'} />
              {won || claiming ? <i className="bingo-seat-star" aria-label={claiming ? 'Pediu Bingo' : 'Tem prêmio'}>✦</i> : null}
            </span>
            <span className="bingo-seat-tag"><strong>{player.nickname}</strong><small>{room.po?.[player.id]??DEFAULT_TABLE_PO} PO</small>{state && <small>{state}</small>}</span>
          </button>
        </li>;
      })}
    </ul>
    {audience.length > 0 && <div className="bingo-spectators">
      <span>Assistindo</span>
      <ul aria-label="Espectadores no salão">{audience.map(member => <li key={member.id} data-absent={!member.connected}>
        <PlayerAvatar nickname={member.nickname} avatarId={member.avatarId} /><span>{member.nickname}</span>
      </li>)}</ul>
    </div>}
  </>;
}
