import type {PoolAim} from './arena.js';
import { z } from 'zod';
import type {TableMessage,TableMessageInput} from './table.js';
import type { Room, RoomCommand, RoomResponse, SessionReady } from './rooms.js';
export * from './rooms.js';
export * from './arcade.js';
export * from './avatar.js';
export * from './catalog.js';
export * from './blackjack.js';
export * from './match.js';
export * from './discard.js';
export * from './bingo.js';
export * from './poker.js';
export * from './table.js';
import { gameViewSchema as baseGameViewSchema } from './blackjack.js';
import { bingoTicketsSchema } from './bingo.js';
import { pokerViewSchema } from './poker.js';

export * from './arena.js';
export * from './physics.js';
export const gameViewSchema = baseGameViewSchema.extend({
  partnerCards:z.array(z.number()).optional(),
  arenaCards:z.array(z.number()).optional(),
  bingo: z.object({ roundId: z.uuid(), tickets: bingoTicketsSchema }).strict().optional(),
  poker: pokerViewSchema.optional(),
  intents: z.record(z.uuid(),z.enum(['hit','stand'])).optional(),
});
export type GameView = z.infer<typeof gameViewSchema>;

export const pingRequestSchema = z.object({ requestId: z.uuid() }).strict();
export const pingResponseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), requestId: z.uuid(), serverTime: z.iso.datetime() }).strict(),
  z.object({ ok: z.literal(false), code: z.enum(['INVALID_PAYLOAD','RATE_LIMITED']) }).strict(),
]);
export const serverInfoSchema = z.object({ name: z.literal('CONFRARIA ARCADE'), protocolVersion: z.literal(1) }).strict();
export const networkInfoSchema = z.object({ urls: z.array(z.url()) }).strict();
export type PingRequest = z.infer<typeof pingRequestSchema>;
export type PingResponse = z.infer<typeof pingResponseSchema>;
export type ServerInfo = z.infer<typeof serverInfoSchema>;
export interface ClientToServerEvents {
  'pool:aim': (aim:PoolAim)=>void;
  'table:message': (message:TableMessageInput, acknowledge:(ok:boolean)=>void)=>void;
  'room:command': (payload: RoomCommand, acknowledge: (response: RoomResponse) => void) => void;
  'foundation:ping': (payload: PingRequest, acknowledge: (response: PingResponse) => void) => void;
}
export interface ServerToClientEvents {
  'pool:aim': (aim:PoolAim)=>void;
  'table:message': (message:TableMessage)=>void;
  'game:state': (view: GameView) => void;
  'session:ready': (info: SessionReady) => void;
  'session:replaced': () => void;
  'room:state': (room: Room) => void;
  'room:removed': (info: {code:string})=>void;
  'room:closed': (info: { code: string }) => void;
  'foundation:ready': (info: ServerInfo) => void;
}
export * from './accounts.js';
