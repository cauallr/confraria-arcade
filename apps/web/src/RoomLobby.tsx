import type { RoomLobbyProps } from './rooms/types.js';
import { SimpleLobby } from './rooms/SimpleLobby.js';
export function RoomLobby({rooms,connected,lanUrls}:RoomLobbyProps) {
  return <section className="room-section" aria-label="Sua sala">
    {rooms.room&&rooms.error&&<p className="room-alert error" role="alert">{rooms.error}</p>}
    {rooms.notice&&<p className="room-alert" role="status">{rooms.notice}</p>}
    {rooms.storageWarning&&<p className="room-alert">O navegador bloqueou o armazenamento. Sua identidade só será mantida enquanto esta página estiver aberta.</p>}
    {rooms.room&&<SimpleLobby key={rooms.room.id} room={rooms.room} rooms={rooms} connected={connected} lanUrls={lanUrls}/>}
  </section>;
}
