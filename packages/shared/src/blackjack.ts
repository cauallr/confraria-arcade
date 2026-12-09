import { z } from 'zod';
import { discardViewSchema } from './discard.js';

export const cardSchema = z.object({ rank: z.enum(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']), suit: z.enum(['clubs', 'diamonds', 'hearts', 'spades']) }).strict();
export type Card = z.infer<typeof cardSchema>;
export const handStatusSchema = z.enum(['playing', 'stood', 'bust', 'blackjack', 'withdrawn']);
export const handResultSchema = z.enum(['win', 'loss', 'push']);
export const publicRoundSchema = z.object({
  id: z.uuid(), number: z.number().int().positive(), revision: z.number().int().positive(), phase: z.enum(['playing', 'finished']),
  currentPlayerId: z.uuid().nullable(),
  turn:z.number().int().positive().optional(),
  handsRevealed:z.boolean().optional(),
  players: z.array(z.object({ id: z.uuid(), nickname: z.string(), cardCount: z.number().int().nonnegative(), status: handStatusSchema, result: handResultSchema.nullable(),hands:z.array(z.object({cards:z.array(cardSchema),hiddenCount:z.number().int().nonnegative().optional(),hiddenFirst:z.boolean().optional(),total:z.number().int().nullable(),blackjack:z.boolean().nullable(),status:handStatusSchema,result:handResultSchema.nullable()}).strict()).max(2).optional() }).strict()).min(1).max(10),
  dealer: z.object({ cards: z.array(cardSchema), hiddenCount: z.number().int().nonnegative(), total: z.number().int().nullable(), blackjack: z.boolean().nullable() }).strict(),
  stage:z.enum(['players','dealer']).optional(), currentHandIndex:z.number().int().min(0).max(1).optional(),
  dealerActions:z.array(z.enum(['reveal','hit','stand'])).optional(), cancelled:z.string().nullable().optional(),
}).strict();
export const privateHandSchema = z.object({ cards: z.array(cardSchema), total: z.number().int(), soft: z.boolean(), blackjack: z.boolean() }).strict();
export const controlledHandSchema = z.object({ playerId:z.uuid(), nickname:z.string(), kind:z.enum(['human','npc']), hands:z.array(z.object({ view:privateHandSchema, status:handStatusSchema, result:handResultSchema.nullable(), stake:z.number().int().nonnegative(), moves:z.array(z.enum(['hit','stand','double','split'])) }).strict()).max(2) }).strict();
export const gameViewSchema = z.object({ roomId: z.uuid(), roomRevision:z.number().int().positive(), round: publicRoundSchema.nullable(), hand: privateHandSchema.nullable(), controlledHands:z.array(controlledHandSchema).max(10).optional(),administration:z.object({blocked:z.array(z.object({id:z.uuid(),nickname:z.string()}).strict())}).strict().optional(),discard:discardViewSchema.optional() }).strict();
export type ControlledHand = z.infer<typeof controlledHandSchema>;
export type PublicRound = z.infer<typeof publicRoundSchema>;
export type PrivateHand = z.infer<typeof privateHandSchema>;
export type GameView = z.infer<typeof gameViewSchema>;
export type HandStatus = z.infer<typeof handStatusSchema>;
export type HandResult = z.infer<typeof handResultSchema>;
