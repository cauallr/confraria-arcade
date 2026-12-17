import { z } from 'zod';

export const matchConfigSchema = z.object({
  mode: z.enum(['bank', 'competitive']), scoring: z.enum(['free', 'points', 'gold']),
  victory:z.enum(['closest','exact-21']).default('closest'), cardVisibility:z.enum(['hidden','first-two','extra','open']).default('hidden'),
  decisionSeconds:z.number().int().min(0).max(30).optional(), manualTwentyOne:z.boolean().optional(),
  bustVisibility:z.enum(['never','optional','always']).optional(),
  revealAtEnd:z.enum(['never','round','match']).default('never'),
  dealer: z.enum(['automatic', 'manual']), double: z.boolean(), split: z.boolean(),
  ending: z.enum(['manual', 'rounds', 'target', 'elimination']), rounds: z.number().int().min(1).max(50), targetPoints: z.number().int().min(1).max(10_000).default(20),
  lives: z.number().int().min(1).max(20), turnSeconds: z.union([z.literal(0), z.number().int().min(5).max(300)]),
  stake: z.number().int().min(2).max(10_000).multipleOf(2),
  winPoints: z.number().int().min(0).max(100), blackjackPoints: z.number().int().min(0).max(100), tiePoints: z.number().int().min(0).max(100),
}).strict().refine((c) => c.mode !== 'competitive' || c.dealer === 'automatic', 'Competitivo não tem banca')
  .refine((c) => c.scoring !== 'free' || c.ending !== 'elimination', 'Eliminação requer pontos ou gold')
  .refine((c) => c.ending !== 'target' || c.scoring === 'points', 'Meta de pontos requer o modo por pontos');
export type MatchConfig = z.infer<typeof matchConfigSchema>;
export const BASIC_CONFIG: MatchConfig = { mode:'bank', scoring:'free', victory:'closest',cardVisibility:'hidden',revealAtEnd:'never',dealer:'automatic', double:false, split:false, ending:'manual', rounds:5, targetPoints:20, lives:3, turnSeconds:0, stake:20, winPoints:2, blackjackPoints:3, tiePoints:1 };
export const TABLE_21_DEFAULTS = {decisionSeconds:0, turnSeconds:12, manualTwentyOne:true, bustVisibility:'optional'} as const;
export const MATCH_PRESETS: Record<string, { title: string; config: MatchConfig }> = {
  free: { title:'Livre, sem apostas', config:BASIC_CONFIG },
  points: { title:'Por pontos, sem apostas', config:{ ...BASIC_CONFIG, scoring:'points', ending:'rounds' } },
  gold: { title:'Gold dos personagens', config:{ ...BASIC_CONFIG, scoring:'gold', ending:'rounds' } },
  competitive: { title:'Competitivo por pontos', config:{ ...BASIC_CONFIG, mode:'competitive', scoring:'points', ending:'rounds' } },
};
export const goldSchema = z.number().int().min(0).max(1_000_000_000);
export const npcSchema = z.object({ id:z.uuid(), nickname:z.string(), controllerId:z.uuid() }).strict();
export const publicMatchSchema = z.object({
  id:z.uuid(), phase:z.enum(['active','finished']), config:matchConfigSchema, completedRounds:z.number().int().nonnegative(),
  winnerIds:z.array(z.uuid()), endReason:z.string().nullable(), turnDeadline:z.number().nullable(),
  players:z.array(z.object({ id:z.uuid(), nickname:z.string(), kind:z.enum(['human','npc']), gold:z.number().int().nonnegative(), initialGold:z.number().int().nonnegative(), points:z.number().int().nonnegative(), lives:z.number().int().nonnegative(), eliminated:z.boolean(), withdrawn:z.boolean() }).strict()).max(10),
}).strict();
export type PublicMatch = z.infer<typeof publicMatchSchema>;
