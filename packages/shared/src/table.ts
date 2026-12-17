import { z } from 'zod';

export const tableGameSchema = z.enum(['twenty-one', 'discard', 'bingo', 'poker','pool','truco','horse-racing','arm-wrestling']);
export const tableBetSchema = z.object({ enabled: z.boolean(), amount: z.number().int().min(0).max(10_000) }).strict();
export const tableSettingsSchema = z.object({
  order: z.enum(['shuffle', 'manual']),
  bets: z.record(tableGameSchema, tableBetSchema),
}).strict();
export type TableSettings = z.infer<typeof tableSettingsSchema>;
const free = { enabled: false, amount: 10 };
export const DEFAULT_TABLE_SETTINGS: TableSettings = {
  order: 'shuffle',
  bets: { pool:{...free},truco:{...free},'horse-racing':{...free},'arm-wrestling':{...free},'twenty-one': {...free}, discard: {...free}, bingo: {...free}, poker: { enabled: true, amount: 0 } },
};
export const DEFAULT_TABLE_PO = 200;
export const fullNameSchema = z.string().trim().min(1).max(70).refine(value => !/[\p{Cc}\p{Cf}]/u.test(value));
export const TABLE_REACTIONS = ['sad','happy','angry','heart','like','cry','laugh','surprised'] as const;
export type TableReaction = typeof TABLE_REACTIONS[number];
export const TABLE_TARGET_REACTIONS = ['tomato','kiss','like','heart','laugh','cry','angry','surprised','clap','confetti','wink'] as const;
export type TableTargetReaction = typeof TABLE_TARGET_REACTIONS[number];

export const tableMessageInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: z.string().trim().min(1).max(120).refine(value => !/[\p{Cc}\p{Cf}]/u.test(value)) }).strict(),
  z.object({ kind: z.literal('reaction'), reaction: z.enum(TABLE_REACTIONS) }).strict(),
  z.object({ kind: z.literal('throw'), reaction: z.enum(TABLE_TARGET_REACTIONS), targetId: z.uuid() }).strict(),
]);
export const tableMessageSchema = z.object({
  id: z.uuid(), roomId: z.uuid(), playerId: z.uuid(), message: tableMessageInputSchema,
}).strict();
export type TableMessageInput = z.infer<typeof tableMessageInputSchema>;
export type TableMessage = z.infer<typeof tableMessageSchema>;
export type TableGame = z.infer<typeof tableGameSchema>;
