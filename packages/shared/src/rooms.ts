import {poolTableSetupSchema,poolSizeSchema,poolCupSchema,variants} from './arena.js';
import { z } from 'zod';
import { armMoveSchema, horseNumberSchema, horseStakeSchema, publicArmDuelSchema, publicHorseRaceSchema } from './arcade.js';
import {avatarDataSchema,avatarIdSchema} from './avatar.js';
import { gameIdSchema } from './catalog.js';
import { publicRoundSchema } from './blackjack.js';
import { goldSchema, matchConfigSchema, npcSchema, publicMatchSchema } from './match.js';
import {discardConfigSchema,discardMoveSchema,publicDiscardMatchSchema} from './discard.js';

import { pokerChipsSchema, pokerMoveSchema, pokerSettingsSchema, publicPokerSchema } from './poker.js';
import { bingoBallSchema, bingoCardCountSchema, bingoPrizeSchema, bingoSettingsSchema, publicBingoSchema } from './bingo.js';

import {fullNameSchema, tableSettingsSchema} from './table.js';

export const ROOM_CAPACITY = 20;
export const nicknameSchema = z.string().trim().min(1).max(24).refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value), 'Apelido inválido');
export const roomCodeSchema = z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{8}$/);
export const sessionTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const memberSchema = z.object({
  id: z.uuid(), nickname: nicknameSchema, fullName:fullNameSchema.optional(), avatarId:avatarIdSchema.nullable().default(null), connected: z.boolean(),
  participation: z.enum(['approved', 'spectator']), request: z.enum(['pending', 'approved', 'rejected']),
  joinedAt: z.iso.datetime(), disconnectedAt:z.number().nonnegative().nullable(), absent:z.boolean(),
}).strict();
export const roomSchema = z.object({
  id: z.uuid(), code: roomCodeSchema, hostId: z.uuid(), cohostId:z.uuid().nullable(), revision: z.number().int().positive(),
  capacity: z.literal(ROOM_CAPACITY), members: z.array(memberSchema).max(ROOM_CAPACITY), selectedGameId: gameIdSchema.nullable(), round: publicRoundSchema.nullable(), maxPlayers: z.number().int().min(1).max(10),
  settings:matchConfigSchema, npcs:z.array(npcSchema).max(12), characterGold:z.record(z.string(),z.number().int().nonnegative()), match:publicMatchSchema.nullable(),
  discardSettings:discardConfigSchema,discard:publicDiscardMatchSchema.nullable(),
  seatQueue: z.array(z.uuid()).optional(), seatIncoming: z.array(z.uuid()).optional(),
  tableSettings: tableSettingsSchema.optional(), po: z.record(z.uuid(),z.number().int().nonnegative()).optional(),
  tablePot: z.object({ amount:z.number().int().nonnegative(), settled:z.boolean(), winners:z.array(z.uuid()).max(10) }).strict().optional(),
  decisionAt: z.number().nullable().optional(), openingMoves:z.boolean().optional(),
  flow: z.object({ serverTime: z.number(), nextAt: z.number().nullable(), pausedAt: z.number().nullable(), waiting: z.boolean() }).strict().optional(),
  pokerSettings: pokerSettingsSchema.optional(), pokerFunds: z.record(z.uuid(), z.number().int().nonnegative()).optional(), poker: publicPokerSchema.nullable().optional(),
  pokerParticipants: z.array(z.uuid()).max(ROOM_CAPACITY + 10).optional(), pokerQueue: z.array(z.uuid()).max(ROOM_CAPACITY).optional(), pokerIncoming: z.array(z.uuid()).max(10).optional(), pokerAdjustments: z.record(z.uuid(), z.number().int()).optional(),
  poolSize:poolSizeSchema.optional(),poolCup:poolCupSchema.optional(),arena: arenaSchema.optional(), horseRace: publicHorseRaceSchema.optional(), armDuel: publicArmDuelSchema.optional(),
  bingoSettings: bingoSettingsSchema.optional(), bingoCardCounts: z.record(z.uuid(), bingoCardCountSchema).optional(), bingoAutoNpcs: z.array(z.uuid()).max(10).optional(), bingo: publicBingoSchema.nullable().optional(),
}).strict();
const commandId = { requestId: z.uuid() };
export const rulePreferencesSchema=z.object({settings:matchConfigSchema,discardSettings:discardConfigSchema,maxPlayers:z.number().int().min(1).max(10),pokerSettings:pokerSettingsSchema.optional(),tableSettings:tableSettingsSchema.optional()}).strict();
export type RulePreferences=z.infer<typeof rulePreferencesSchema>;
const poDeltaSchema=z.number().int().min(-1_000_000_000).max(1_000_000_000).refine(value=>value!==0);

export const roomCommandSchema = z.discriminatedUnion('action', [
  z.object({ ...commandId, action: z.literal('create'), nickname: nicknameSchema,avatarData:avatarDataSchema.nullable().optional(), fullName:fullNameSchema.optional(), gameId:gameIdSchema.optional(),preferences:rulePreferencesSchema.optional() }).strict(),
  z.object({...commandId,action:z.literal('set-cohost'),targetId:z.uuid().nullable()}).strict(),
  z.object({...commandId,action:z.literal('transfer-host'),targetId:z.uuid(),expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({...commandId,action:z.literal('kick'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('unblock'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('deactivate'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('switch-game'),gameId:gameIdSchema,confirmEnd:z.literal(true),expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({ ...commandId, action: z.literal('join'), nickname: nicknameSchema,avatarData:avatarDataSchema.nullable().optional(), fullName:fullNameSchema.optional(), code: roomCodeSchema }).strict(),
  z.object({ ...commandId, action: z.literal('decide'), targetId: z.uuid(), approve: z.boolean() }).strict(),
  z.object({...commandId,action:z.literal('withdraw')}).strict(),
  z.object({ ...commandId, action: z.literal('leave') }).strict(),
  z.object({ ...commandId, action: z.literal('close') }).strict(),
  z.object({ ...commandId, action: z.literal('return-lobby') }).strict(),
  z.object({ ...commandId, action: z.literal('pause-table'), paused: z.boolean() }).strict(),
  z.object({ ...commandId, action: z.literal('seat-next'), playerId:z.uuid() }).strict(),
  z.object({ ...commandId, action: z.literal('poker-seat-next'), playerId:z.uuid() }).strict(),
  z.object({ ...commandId, action: z.literal('poker-adjust'), playerId:z.uuid(), delta:poDeltaSchema }).strict(),
  z.object({ ...commandId, action: z.literal('adjust-table-po'), playerId:z.uuid(), delta:poDeltaSchema }).strict(),
  z.object({ ...commandId, action: z.literal('poker-show'), playerId:z.uuid(), handId:z.uuid() }).strict(),
  z.object({ ...commandId, action: z.literal('configure-shared-table'), settings: tableSettingsSchema }).strict(),
  z.object({ ...commandId, action: z.literal('fund-table'), playerId: z.uuid(), amount: pokerChipsSchema }).strict(),
  z.object({ ...commandId, action: z.literal('game-intent'), playerId:z.uuid(), roundId:z.uuid(), move:z.enum(['hit','stand']) }).strict(),
  z.object({ ...commandId, action: z.literal('game-show'), playerId:z.uuid(), roundId:z.uuid() }).strict(),
  z.object({ ...commandId, action: z.literal('configure-table'), maxPlayers: z.number().int().min(1).max(10) }).strict(),
  z.object({ ...commandId, action:z.literal('configure-game'), settings:matchConfigSchema, expectedRoomRevision:z.number().int().positive() }).strict(),
  z.object({...commandId,action:z.literal('configure-discard'),settings:discardConfigSchema,expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({...commandId,action:z.literal('discard-action'),move:discardMoveSchema,playerId:z.uuid().optional(),roundId:z.uuid(),expectedRevision:z.number().int().positive()}).strict(),
  z.object({ ...commandId, action: z.literal('configure-poker'), settings: pokerSettingsSchema, expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('fund-poker'), playerId: z.uuid(), amount: pokerChipsSchema }).strict(),
  z.object({ ...commandId, action: z.literal('poker-action'), playerId: z.uuid(), handId: z.uuid(), expectedRevision: z.number().int().positive(), move: pokerMoveSchema }).strict(),
  z.object({ ...commandId, action: z.literal('poker-next'), handId: z.uuid(), expectedRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('horse-bet'), roundId: z.uuid(), playerId: z.uuid(), horse: horseNumberSchema, amount: horseStakeSchema }).strict(),
  z.object({ ...commandId, action: z.literal('horse-start'), roundId: z.uuid() }).strict(),
  z.object({ ...commandId, action:z.literal('configure-pool'),size:poolSizeSchema }).strict(),
  z.object({ ...commandId, action:z.literal('arena'),roundId:z.uuid(),rev:z.int(),move:arenaMove }).strict(),
  z.object({ ...commandId, action: z.literal('arm-input'), roundId: z.uuid(), playerId: z.uuid(), beat: z.number().int().positive(), move: armMoveSchema }).strict(),
  z.object({ ...commandId, action: z.literal('configure-bingo'), settings: bingoSettingsSchema, expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('configure-bingo-cards'), playerId: z.uuid(), count: bingoCardCountSchema.nullable(), expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('configure-bingo-npc'), npcId: z.uuid(), autoMark: z.boolean(), expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('bingo-control'), move: z.enum(['pause', 'resume']), roundId: z.uuid() }).strict(),
  z.object({ ...commandId, action: z.literal('bingo-claim'), prize: bingoPrizeSchema, roundId: z.uuid(), ticketId: z.uuid(), playerId: z.uuid().optional() }).strict(),
  z.object({ ...commandId, action: z.literal('bingo-mark'), roundId: z.uuid(), ticketId: z.uuid(), playerId: z.uuid().optional(), ball: bingoBallSchema, marked: z.boolean() }).strict(),
  z.object({ ...commandId, action:z.literal('add-npc'), nickname:nicknameSchema }).strict(),
  z.object({ ...commandId, action:z.literal('remove-npc'), targetId:z.uuid() }).strict(),
  z.object({ ...commandId, action:z.literal('set-gold'), targetId:z.uuid(), gold:goldSchema }).strict(),
  z.object({ ...commandId, action:z.literal('end-match') }).strict(),
  z.object({ ...commandId, action:z.literal('skip-turn'), roundId:z.uuid(), expectedRevision:z.number().int().positive() }).strict(),
  z.object({ ...commandId, action:z.literal('dealer-action'), move:z.enum(['reveal','hit','stand']), roundId:z.uuid(), expectedRevision:z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('select-game'), gameId: gameIdSchema }).strict(),
  z.object({ ...commandId, action: z.literal('start-round'), poolTables:poolTableSetupSchema.optional(), variant:variants.optional(), gallop:z.boolean().optional(), playerIds: z.array(z.uuid()).min(1).max(12).refine((ids) => new Set(ids).size === ids.length), expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('game-action'), move: z.enum(['hit', 'stand','double','split']), playerId:z.uuid().optional(), roundId: z.uuid(), expectedRevision: z.number().int().positive() }).strict(),
]);
export const roomErrorSchema = z.enum(['SERVER_BUSY', 'ROOM_BLOCKED', 'INVALID_PAYLOAD', 'ROOM_NOT_FOUND', 'ROOM_FULL', 'ALREADY_IN_ROOM', 'NOT_IN_ROOM', 'FORBIDDEN', 'MEMBER_NOT_FOUND', 'REQUEST_NOT_PENDING', 'HOST_MUST_CLOSE', 'SESSION_REPLACED', 'RATE_LIMITED', 'COMMAND_CONFLICT', 'INTERNAL_ERROR', 'ROUND_IN_PROGRESS', 'GAME_NOT_AVAILABLE', 'INVALID_ROSTER', 'STALE_STATE', 'NOT_YOUR_TURN', 'NOT_A_PLAYER', 'ROUND_NOT_PLAYING','MATCH_IN_PROGRESS','MATCH_FINISHED','ILLEGAL_MOVE','INSUFFICIENT_GOLD','GOLD_REQUIRED', 'DUPLICATE_21_WAGER', 'BINGO_INCOMPLETE', 'BINGO_PAUSED', 'BINGO_NOT_DRAWN', 'BINGO_SUBMITTED', 'BINGO_NPC_AUTOMATIC', 'POKER_FUNDS', 'WAGER_FUNDS', 'WAGER_LOCKED', 'TABLE_PAUSED']);
export const roomResponseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), requestId: z.uuid(), room: roomSchema.nullable() }).strict(),
  z.object({ ok: z.literal(false), requestId: z.string(), code: roomErrorSchema }).strict(),
]);
export const sessionReadySchema = z.object({ token: sessionTokenSchema, participantId: z.uuid(), room: roomSchema.nullable() }).strict();
export const roomClosedSchema = z.object({ code: roomCodeSchema }).strict();
export type Room = z.infer<typeof roomSchema>;
export type Member = z.infer<typeof memberSchema>;
export type RoomCommand = z.infer<typeof roomCommandSchema>;
export type RoomResponse = z.infer<typeof roomResponseSchema>;
export type RoomErrorCode = z.infer<typeof roomErrorSchema>;
export type SessionReady = z.infer<typeof sessionReadySchema>;
export type RoomAction = RoomCommand['action'];
export type RoomInput = RoomCommand extends infer Command ? Command extends RoomCommand ? Omit<Command, 'requestId'> : never : never;
export const roomErrorMessages: Record<RoomErrorCode, string> = {
  BINGO_INCOMPLETE: 'Complete as marcações desta cartela antes de pedir Bingo.',
  BINGO_NOT_DRAWN: 'Marque apenas os números da sua cartela que já saíram no sorteio.',
  WAGER_FUNDS: 'Saldo de PO insuficiente para esta aposta.',
  WAGER_LOCKED: 'A aposta já foi confirmada para esta corrida.',
  POKER_FUNDS: 'Defina PO suficientes para todos os assentos desta mesa.',
  TABLE_PAUSED: 'A mesa está pausada. Aguarde o anfitrião retomar.',
  BINGO_NPC_AUTOMATIC: 'A cartela deste NPC é marcada pelo sorteio. Você ainda pode pedir Bingo por ele.',
  BINGO_SUBMITTED: 'Esta cartela está em conferência. Aguarde o resultado do pedido.',
  BINGO_PAUSED: 'O sorteio está pausado. Aguarde o anfitrião retomar para pedir Bingo.',
  SERVER_BUSY:'O servidor atingiu seu limite de salas. Aguarde uma sala ser encerrada ou fale com quem hospeda.',
  ROOM_BLOCKED:'Sua sessão está bloqueada nesta sala. O anfitrião precisa liberá-la antes de um novo pedido de entrada.',
  MATCH_IN_PROGRESS:'Encerre a partida antes de mudar regras ou participantes.', MATCH_FINISHED:'A partida terminou. Volte ao lobby para começar outra.',
  ILLEGAL_MOVE:'Esta ação não está disponível para a mão atual.', INSUFFICIENT_GOLD:'Gold insuficiente para esta ação ou entrada.', GOLD_REQUIRED:'Informe no lobby o gold de cada personagem selecionado.',
  DUPLICATE_21_WAGER:'Para apostar os PO da sala no 21, escolha o modo Livre ou Por pontos.',
  ROUND_IN_PROGRESS: 'A rodada está em andamento. Aguarde o resultado para iniciar outra ou trocar o jogo.',
  GAME_NOT_AVAILABLE: 'Este jogo ainda não está disponível. Escolha uma mesa disponível no lobby.',
  INVALID_ROSTER: 'Escolha de 1 a 10 participantes conectados e aprovados.',
  STALE_STATE: 'A mesa foi atualizada. Confira o estado atual antes de jogar novamente.',
  NOT_YOUR_TURN: 'Aguarde sua vez de jogar.', NOT_A_PLAYER: 'Você está assistindo a esta rodada.',
  ROUND_NOT_PLAYING: 'Esta rodada já terminou ou ainda não começou.',
  INVALID_PAYLOAD: 'Confira o apelido (1 a 24 caracteres) e o código de 8 caracteres.',
  ROOM_NOT_FOUND: 'Sala não encontrada. Confira o código; reiniciar o servidor encerra as salas.',
  ROOM_FULL: 'Esta sala atingiu o limite de 20 pessoas.',
  ALREADY_IN_ROOM: 'Saia da sala atual antes de entrar em outra.',
  NOT_IN_ROOM: 'Você não está em uma sala.', FORBIDDEN: 'Somente o anfitrião pode fazer isso.',
  MEMBER_NOT_FOUND: 'Este participante não está mais na sala.',
  REQUEST_NOT_PENDING: 'Esta solicitação já foi decidida ou o participante está desconectado.',
  HOST_MUST_CLOSE: 'Para sair como anfitrião, encerre a sala para todos.',
  SESSION_REPLACED: 'Sua sessão foi aberta em outra aba.',
  RATE_LIMITED: 'Muitas ações em pouco tempo. Aguarde alguns segundos.',
  COMMAND_CONFLICT: 'Este comando já foi usado. Tente novamente.',
  INTERNAL_ERROR: 'Não foi possível realizar a ação. Tente novamente.',
};

import { arenaMove,arenaSchema } from './arena.js';
