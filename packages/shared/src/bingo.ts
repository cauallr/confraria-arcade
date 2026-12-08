import { z } from 'zod';

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export const BINGO_BALL_COUNT = 75;
export const BINGO_PACES = [4, 7, 10] as const;
export const BINGO_CARD_COUNTS = [1, 2, 3, 4] as const;
export const BINGO_CLAIM_MS = 6000;

export const bingoBallSchema = z.number().int().min(1).max(BINGO_BALL_COUNT);
export const bingoCardCountSchema = z.literal(BINGO_CARD_COUNTS);
export const bingoPrizeSchema = z.enum(['line', 'full']);
const bingoModeSchema = z.enum(['line-full', 'line', 'full']);
const bingoLinePatternSchema = z.enum(['any', 'horizontal']);

export const bingoSettingsSchema = z.object({
  seconds: z.literal(BINGO_PACES),
  cardsPerPlayer: bingoCardCountSchema.default(1),
  visibility: z.enum(['private', 'public']).default('private'),
  mode: bingoModeSchema.default('line-full'),
  linePattern: bingoLinePatternSchema.default('any'),
  hintCurrent: z.boolean().default(true),
  hintMissed: z.boolean().default(true),
  accelerate: z.boolean().default(false),
}).strict();
export const bingoCardSchema = z.array(bingoBallSchema.nullable()).length(25);
export const bingoTicketSchema = z.object({
  id: z.uuid(),
  playerId: z.uuid(),
  number: bingoCardCountSchema,
  cells: bingoCardSchema,
  marked: z.array(bingoBallSchema).max(24),
}).strict();
export const bingoTicketsSchema = z.array(bingoTicketSchema).max(10 * BINGO_CARD_COUNTS.length);

const playerSchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  kind: z.enum(['human', 'npc']),
  cardCount: bingoCardCountSchema,
  autoMark: z.boolean().default(false),
  withdrawn: z.boolean(),
}).strict();
const claimSchema = z.object({ playerId: z.uuid(), ticketId: z.uuid(), number: bingoCardCountSchema }).strict();
const claimsSchema = z.array(claimSchema).max(10 * BINGO_CARD_COUNTS.length);
export const publicBingoSchema = z.object({
  id: z.uuid(),
  number: z.number().int().positive(),
  settings: bingoSettingsSchema,
  players: z.array(playerSchema).min(1).max(10),
  publicTickets: bingoTicketsSchema.nullable(),
  drawn: z.array(bingoBallSchema).max(BINGO_BALL_COUNT),
  phase: z.enum(['drawing', 'paused', 'claiming', 'finished']),
  prize: bingoPrizeSchema,
  deadline: z.number().int().nonnegative().nullable(),
  serverTime: z.number().int().nonnegative(),
  claimants: claimsSchema,
  winners: z.object({ line: claimsSchema, full: claimsSchema }).strict(),
  finish: z.enum(['won', 'exhausted', 'ended']).nullable(),
}).strict();

export type BingoPlayer = z.infer<typeof playerSchema>;
export type BingoCardCount = z.infer<typeof bingoCardCountSchema>;
export type BingoCard = z.infer<typeof bingoCardSchema>;
export type BingoTicket = z.infer<typeof bingoTicketSchema>;
export type BingoPrize = z.infer<typeof bingoPrizeSchema>;
export type BingoSettings = z.infer<typeof bingoSettingsSchema>;
export type BingoClaim = z.infer<typeof claimSchema>;
export type PublicBingo = z.infer<typeof publicBingoSchema>;
export const BASIC_BINGO_SETTINGS: BingoSettings = {
  seconds: 7, cardsPerPlayer: 1, visibility: 'private', mode: 'line-full', linePattern: 'any',
  hintCurrent: true, hintMissed: true, accelerate: false,
};

export const BINGO_PRIZE_LABELS: Record<BingoPrize, string> = { line: 'Quina', full: 'Cartela cheia' };

export const BINGO_PRIZES_BY_MODE = {
  'line-full': ['line', 'full'],
  line: ['line'],
  full: ['full'],
} as const satisfies Record<BingoSettings['mode'], readonly BingoPrize[]>;

export function bingoDrawSeconds(settings: BingoSettings, draws: number) {
  const reductions = settings.accelerate ? Math.min(2, Math.floor(draws / 15)) : 0;
  return Math.max(3, settings.seconds - 2 * reductions);
}

export function bingoLetter(ball: number) {
  return BINGO_LETTERS[Math.floor((ball - 1) / 15)];
}

const indices = [0, 1, 2, 3, 4];
const horizontal = indices.map(row => indices.map(column => 5 * row + column));
const lines = [
  ...horizontal,
  ...indices.map(column => indices.map(row => 5 * row + column)),
  indices.map(index => 6 * index),
  indices.map(index => 4 + 4 * index),
];

export function bingoProgress(card: BingoCard, marked: ReadonlySet<number>, prize: BingoPrize, pattern: BingoSettings['linePattern'] = 'any') {
  if (prize === 'full') return card.filter(ball => ball !== null && marked.has(ball)).length;
  return Math.max(...(pattern === 'horizontal' ? horizontal : lines).map(line => line.filter(index => {
    const ball = card[index]!;
    return ball === null || marked.has(ball);
  }).length));
}

export function bingoLineTargets(card: BingoCard, marked: ReadonlySet<number>, pattern: BingoSettings['linePattern'] = 'any') {
  const targets = new Set<number>();
  for (const line of pattern === 'horizontal' ? horizontal : lines) {
    const unmarked = line.map(index => card[index]!).filter(ball => ball !== null && !marked.has(ball));
    if (unmarked.length === 1) targets.add(unmarked[0]!);
  }
  return targets;
}

export function hasBingo(card: BingoCard, marked: ReadonlySet<number>, prize: BingoPrize, pattern: BingoSettings['linePattern'] = 'any') {
  return bingoProgress(card, marked, prize, pattern) === (prize === 'line' ? 5 : 24);
}
