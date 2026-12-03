import type { useRooms } from '../useRooms.js';
export type RoomsModel = ReturnType<typeof useRooms>;
export interface RoomLobbyProps { rooms: RoomsModel; connected: boolean; lanUrls: string[] }
