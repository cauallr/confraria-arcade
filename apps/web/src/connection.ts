/// <reference types="vite/client" />
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@confrade/shared';
import { readSessionToken } from './sessionStorage.js';

export type ArcadeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export function createConnection(): ArcadeSocket {
  const vercel = import.meta.env.MODE === 'vercel';
  return io({ autoConnect: false, ...(vercel ? {path: '/api/arcade/socket.io', transports: ['websocket']} : {}), auth: (callback) => { callback({ token: readSessionToken() }); } });
}

export function createRequestId(): string {
  // randomUUID requires HTTPS; getRandomValues also works on HTTP in the LAN.
  return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (character) => {
    const value = Number(character);
    return (value ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (value / 4)))).toString(16);
  });
}
