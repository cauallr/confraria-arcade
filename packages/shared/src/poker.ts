import { z } from 'zod';
import { cardSchema } from './blackjack.js';

const chips = z.number().int().nonnegative();
const stake = z.number().int().min(1).max(10000);
export const pokerSettingsSchema = z.object({
  mode: z.enum(['table', 'house']),
  smallBlind: stake,
  bigBlind: stake,
  ante: stake,
  turnSeconds: z.union([z.literal(0), z.number().int().min(15).max(120)]),
  handLimit: z.number().int().min(0).max(50),
  payout: z.enum(['standard', 'even']),
}).strict().refine(config => config.smallBlind <= config.bigBlind);
export type PokerSettings = z.infer<typeof pokerSettingsSchema>;
export const BASIC_POKER_SETTINGS: PokerSettings = {
  mode: 'table', smallBlind: 5, bigBlind: 10, ante: 10, turnSeconds: 30, handLimit: 0, payout: 'standard',
};
export const DEFAULT_POKER_PO = 200;
export const POKER_CHIP_COLLECTION_MS = 1600;
export const pokerChipsSchema = chips.max(1_000_000_000);
export const pokerMoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('fold') }).strict(),
  z.object({ type: z.literal('check') }).strict(),
  z.object({ type: z.literal('call') }).strict(),
  z.object({ type: z.literal('bet'), total: chips.positive() }).strict(),
]);
export type PokerMove = z.infer<typeof pokerMoveSchema>;

const wagerSchema = z.object({ min: chips, max: chips, raise: z.boolean() }).strict();
const actionsSchema = z.object({ check: z.boolean(), call: chips, wager: wagerSchema.nullable() }).strict();
export type PokerActions = z.infer<typeof actionsSchema>;

const pokerSeatSchema = z.object({
  id: z.uuid(), nickname: z.string(), kind: z.enum(['human', 'npc']),
  stack: chips, invested: chips, wager: chips, payout: chips,
  folded: z.boolean(), withdrawn: z.boolean(), hidden: z.number().int().min(0).max(2),
  cards: z.array(cardSchema).max(2), handName: z.string().nullable(),
  outcome: z.enum(['win', 'loss', 'tie', 'fold', 'refund']).nullable(),
}).strict();
export const publicPokerSchema = z.object({
  id: z.uuid(), handId: z.uuid(), revision: z.number().int().positive(), number: z.number().int().positive(),
  settings: pokerSettingsSchema, buttonId: z.uuid(), smallId: z.uuid().nullable(), bigId: z.uuid().nullable(),
  actorId: z.uuid().nullable(), phase: z.enum(['opening','acting','collecting','dealing','result']),
  street: z.enum(['preflop','flop','turn','river']),
  board: z.array(cardSchema).max(5), dealer: z.array(cardSchema).max(2),
  houseQualified: z.boolean().nullable(),
  players: z.array(pokerSeatSchema).min(1).max(10), pot: chips,
  winnerIds: z.array(z.uuid()).max(10), endReason: z.enum(['limit', 'players', 'manual']).nullable(),
  deadline: z.number().nullable(), serverTime: z.number(),
  lastAction:z.object({id:z.number().int().positive(),playerId:z.uuid(),type:z.enum(['fold','check','call','bet','raise']),amount:chips,total:chips}).strict().optional(),
  event: z.object({
    type: z.enum(['deal','fold','check','call','bet','raise','result']),
    playerId: z.uuid().nullable(), amount: chips,
  }).strict(),
}).strict();
export const pokerViewSchema = z.object({
  handId: z.uuid(),
  hands: z.array(z.object({ playerId: z.uuid(), cards: z.array(cardSchema).max(2), actions: actionsSchema.nullable(), handName: z.string().nullable().optional(), combination: z.object({name:z.string(),cards:z.array(cardSchema).max(5)}).optional() }).strict()).max(10),
}).strict();
export type PublicPoker = z.infer<typeof publicPokerSchema>;
export type PokerView = z.infer<typeof pokerViewSchema>;
export type PokerSeat = z.infer<typeof pokerSeatSchema>;

export function minimumPokerStack(settings: PokerSettings) {
  return settings.mode === 'house' ? 3 * settings.ante : 1;
}
