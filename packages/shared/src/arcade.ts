import { z } from 'zod';

const phaseClock = {
  id: z.uuid(),
  number: z.number().int().positive(),
  deadline: z.number().nullable(),
};
const seatSchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  kind: z.enum(['human', 'npc']),
  withdrawn: z.boolean(),
}).strict();

export const HORSE_BET_SECONDS = 25;
export const HORSE_RACE_SECONDS = 8;
export const HORSE_MIN_STAKE = 1;
export const HORSE_MAX_STAKE = 10_000;
export const horseNumberSchema = z.number().int().min(1).max(15);
export const horseStakeSchema = z.number().int().min(HORSE_MIN_STAKE).max(HORSE_MAX_STAKE);
export const HORSE_FIELD = [
  { number: 1, name: 'Secretariat' },
  { number: 2, name: 'Seabiscuit' },
  { number: 3, name: 'Man o’ War' },
  { number: 4, name: 'Citation' },
  { number: 5, name: 'Affirmed' },
  { number: 6, name: 'American Pharoah' },
  { number: 7, name: 'Justify' },
  { number: 8, name: 'Zenyatta' },
  { number: 9, name: 'Winx' },
  { number: 10, name: 'Frankel' },
  { number: 11, name: 'Black Caviar' },
  { number: 12, name: 'Deep Impact' },
  { number: 13, name: 'Oguri Cap' },
  { number: 14, name: 'Silence Suzuka' },
  { number: 15, name: 'Tokai Teio' },
] as const;
const horseResultSchema = z.object({
  number: z.number().int().positive(),
  order: z.array(horseNumberSchema).length(HORSE_FIELD.length),
}).strict();
export type HorseResult = z.infer<typeof horseResultSchema>;

export const publicHorseRaceSchema = z.object({
  ...phaseClock,
  phase: z.enum(['betting', 'racing', 'finished']),
  players: z.array(seatSchema).min(1).max(10),
  progress: z.array(z.number().int().min(0).max(100)).length(HORSE_FIELD.length),
  bets: z.array(z.object({
    playerId: z.uuid(), horse: horseNumberSchema, amount: z.number().int().positive(), returned: z.number().int().nonnegative().nullable(),
  }).strict()).max(150),
  order: z.array(horseNumberSchema).max(HORSE_FIELD.length),
  history: z.array(horseResultSchema).max(12),
  cancelled: z.boolean(),
}).strict();
export type PublicHorseRace = z.infer<typeof publicHorseRaceSchema>;

export const ARM_EVENTS = ['target', 'drag', 'sequence', 'timing', 'mash', 'hold', 'bar'] as const;
export const ARM_BEATS = ARM_EVENTS.length;
export const ARM_PIN = ARM_BEATS * 3;
export const ARM_BEAT_MS = 4400;
export const ARM_ZONE_MS = 125;
export const ARM_MASH_GOAL = 16;
export const ARM_SEQUENCE_LENGTH = 4;
export const ARM_DRAG_CHECKPOINTS = [.25, .5, .75] as const;
const armCoordinate = z.number().min(0).max(100);
const armScore = z.number().int().min(0).max(3);
const armPoint = z.object({ x: armCoordinate, y: armCoordinate }).strict();
const armMoment = z.number().int().nonnegative();
const armChallengeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('timing'), at: armMoment }).strict(),
  z.object({ kind: z.literal('target'), at: armMoment, spot: armPoint }).strict(),
  z.object({ kind: z.literal('drag'), start: armPoint, bend: armPoint, end: armPoint }).strict(),
  z.object({ kind: z.literal('sequence'), pads: z.array(armPoint).length(ARM_SEQUENCE_LENGTH) }).strict(),
  z.object({ kind: z.literal('mash') }).strict(),
  z.object({ kind: z.literal('hold'), duration: armMoment }).strict(),
  z.object({ kind: z.literal('bar'), x: armCoordinate }).strict(),
]);
const armAttemptSchema = z.object({
  score: armScore.nullable(), hits: z.number().int().min(0).max(ARM_MASH_GOAL),
  sequence: z.number().int().min(0).max(ARM_SEQUENCE_LENGTH), traced: z.number().int().min(0).max(ARM_DRAG_CHECKPOINTS.length),
  dragging: z.boolean(), position: armPoint.nullable(), heldAt: z.number().nullable(),
}).strict();
const bracketMatchSchema = z.object({
  round: z.number().int().positive(), seats: z.tuple([z.uuid().nullable(), z.uuid().nullable()]),
  state: z.enum(['waiting', 'active', 'done', 'bye']), winnerId: z.uuid().nullable(),
}).strict();
export const armMoveSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['tap', 'drag-cancel', 'press', 'release']) }).strict(),
  z.object({ kind: z.literal('pad'), index: z.number().int().min(0).max(ARM_SEQUENCE_LENGTH - 1) }).strict(),
  z.object({ kind: z.enum(['drag-start', 'move', 'drop']), position: armPoint }).strict(),
]);
export type ArmMove = z.infer<typeof armMoveSchema>;
export type ArmChallenge = z.infer<typeof armChallengeSchema>;
export type ArmPoint = z.infer<typeof armPoint>;
export type ArmDrag = Extract<ArmChallenge, { kind: 'drag' }>;

export function armPathPoint({ start, bend, end }: ArmDrag, fraction: number): ArmPoint {
  const remaining = 1 - fraction;
  return {
    x: remaining ** 2 * start.x + 2 * remaining * fraction * bend.x + fraction ** 2 * end.x,
    y: remaining ** 2 * start.y + 2 * remaining * fraction * bend.y + fraction ** 2 * end.y,
  };
}
export type ArmAttempt = z.infer<typeof armAttemptSchema>;
export type ArmBracketMatch = z.infer<typeof bracketMatchSchema>;

export const publicArmDuelSchema = z.object({
  ...phaseClock,
  phase: z.enum(['ready', 'duel', 'feedback', 'finished']),
  players: z.tuple([seatSchema, seatSchema]),
  roster: z.array(seatSchema).min(2).max(10),
  bracket: z.array(bracketMatchSchema).min(1).max(15),
  matchIndex: z.number().int().nonnegative(),
  championId: z.uuid().nullable(),
  botId: z.uuid().nullable(),
  beat: z.number().int().min(0),
  challenges: z.tuple([armChallengeSchema, armChallengeSchema]).nullable(),
  attempts: z.tuple([armAttemptSchema, armAttemptSchema]),
  pressure: z.number().int().min(-ARM_PIN).max(ARM_PIN),
  winnerId: z.uuid().nullable(),
  decidedByDraw: z.boolean(),
  cancelled: z.boolean(),
}).strict();
export type PublicArmDuel = z.infer<typeof publicArmDuelSchema>;
export type ArcadeSeat = z.infer<typeof seatSchema>;

export function horsePayout(horse:number,amount:number){return amount*(HORSE_FIELD[horse-1]?14:0);}
