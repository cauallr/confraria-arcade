import { z } from 'zod';
import {avatarDataSchema,avatarIdSchema} from './avatar.js';
import { gameIdSchema } from './catalog.js';
import { publicRoundSchema } from './blackjack.js';
import { goldSchema, matchConfigSchema, npcSchema, publicMatchSchema } from './match.js';
import {discardConfigSchema,discardMoveSchema,publicDiscardMatchSchema} from './discard.js';

export const ROOM_CAPACITY = 20;
export const nicknameSchema = z.string().trim().min(1).max(24).refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value), 'Apelido inválido');
export const roomCodeSchema = z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{8}$/);
export const sessionTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const memberSchema = z.object({
  id: z.uuid(), nickname: nicknameSchema, avatarId:avatarIdSchema.nullable().default(null), connected: z.boolean(),
  participation: z.enum(['approved', 'spectator']), request: z.enum(['pending', 'approved', 'rejected']),
  joinedAt: z.iso.datetime(), disconnectedAt:z.number().nonnegative().nullable(), absent:z.boolean(),
}).strict();
export const roomSchema = z.object({
  id: z.uuid(), code: roomCodeSchema, hostId: z.uuid(), cohostId:z.uuid().nullable(), revision: z.number().int().positive(),
  capacity: z.literal(ROOM_CAPACITY), members: z.array(memberSchema).max(ROOM_CAPACITY), selectedGameId: gameIdSchema.nullable(), round: publicRoundSchema.nullable(), maxPlayers: z.number().int().min(1).max(10),
  settings:matchConfigSchema, npcs:z.array(npcSchema).max(10), characterGold:z.record(z.string(),z.number().int().nonnegative()), match:publicMatchSchema.nullable(),
  discardSettings:discardConfigSchema,discard:publicDiscardMatchSchema.nullable(),
}).strict();
const commandId = { requestId: z.uuid() };
export const rulePreferencesSchema=z.object({settings:matchConfigSchema,discardSettings:discardConfigSchema,maxPlayers:z.number().int().min(1).max(10)}).strict();
export type RulePreferences=z.infer<typeof rulePreferencesSchema>;
export const roomCommandSchema = z.discriminatedUnion('action', [
  z.object({ ...commandId, action: z.literal('create'), nickname: nicknameSchema,avatarData:avatarDataSchema.optional(), gameId:gameIdSchema.optional(),preferences:rulePreferencesSchema.optional() }).strict(),
  z.object({...commandId,action:z.literal('set-cohost'),targetId:z.uuid().nullable()}).strict(),
  z.object({...commandId,action:z.literal('transfer-host'),targetId:z.uuid(),expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({...commandId,action:z.literal('kick'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('unblock'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('deactivate'),targetId:z.uuid()}).strict(),
  z.object({...commandId,action:z.literal('switch-game'),gameId:gameIdSchema,confirmEnd:z.literal(true),expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({ ...commandId, action: z.literal('join'), nickname: nicknameSchema,avatarData:avatarDataSchema.optional(), code: roomCodeSchema }).strict(),
  z.object({ ...commandId, action: z.literal('decide'), targetId: z.uuid(), approve: z.boolean() }).strict(),
  z.object({...commandId,action:z.literal('withdraw')}).strict(),
  z.object({ ...commandId, action: z.literal('leave') }).strict(),
  z.object({ ...commandId, action: z.literal('close') }).strict(),
  z.object({ ...commandId, action: z.literal('return-lobby') }).strict(),
  z.object({ ...commandId, action: z.literal('configure-table'), maxPlayers: z.number().int().min(1).max(10) }).strict(),
  z.object({ ...commandId, action:z.literal('configure-game'), settings:matchConfigSchema, expectedRoomRevision:z.number().int().positive() }).strict(),
  z.object({...commandId,action:z.literal('configure-discard'),settings:discardConfigSchema,expectedRoomRevision:z.number().int().positive()}).strict(),
  z.object({...commandId,action:z.literal('discard-action'),move:discardMoveSchema,playerId:z.uuid().optional(),roundId:z.uuid(),expectedRevision:z.number().int().positive()}).strict(),
  z.object({ ...commandId, action:z.literal('add-npc'), nickname:nicknameSchema }).strict(),
  z.object({ ...commandId, action:z.literal('remove-npc'), targetId:z.uuid() }).strict(),
  z.object({ ...commandId, action:z.literal('set-gold'), targetId:z.uuid(), gold:goldSchema }).strict(),
  z.object({ ...commandId, action:z.literal('end-match') }).strict(),
  z.object({ ...commandId, action:z.literal('skip-turn'), roundId:z.uuid(), expectedRevision:z.number().int().positive() }).strict(),
  z.object({ ...commandId, action:z.literal('dealer-action'), move:z.enum(['reveal','hit','stand']), roundId:z.uuid(), expectedRevision:z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('select-game'), gameId: gameIdSchema }).strict(),
  z.object({ ...commandId, action: z.literal('start-round'), playerIds: z.array(z.uuid()).min(1).max(10).refine((ids) => new Set(ids).size === ids.length), expectedRoomRevision: z.number().int().positive() }).strict(),
  z.object({ ...commandId, action: z.literal('game-action'), move: z.enum(['hit', 'stand','double','split']), playerId:z.uuid().optional(), roundId: z.uuid(), expectedRevision: z.number().int().positive() }).strict(),
]);
export const roomErrorSchema = z.enum(['SERVER_BUSY', 'ROOM_BLOCKED', 'INVALID_PAYLOAD', 'ROOM_NOT_FOUND', 'ROOM_FULL', 'ALREADY_IN_ROOM', 'NOT_IN_ROOM', 'FORBIDDEN', 'MEMBER_NOT_FOUND', 'REQUEST_NOT_PENDING', 'HOST_MUST_CLOSE', 'SESSION_REPLACED', 'RATE_LIMITED', 'COMMAND_CONFLICT', 'INTERNAL_ERROR', 'ROUND_IN_PROGRESS', 'GAME_NOT_AVAILABLE', 'INVALID_ROSTER', 'STALE_STATE', 'NOT_YOUR_TURN', 'NOT_A_PLAYER', 'ROUND_NOT_PLAYING','MATCH_IN_PROGRESS','MATCH_FINISHED','ILLEGAL_MOVE','INSUFFICIENT_GOLD','GOLD_REQUIRED']);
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
  SERVER_BUSY:'O servidor atingiu seu limite de salas. Aguarde uma sala ser encerrada ou fale com quem hospeda.',
  ROOM_BLOCKED:'Sua sessão está bloqueada nesta sala. O anfitrião precisa liberá-la antes de um novo pedido de entrada.',
  MATCH_IN_PROGRESS:'Encerre a partida antes de mudar regras ou participantes.', MATCH_FINISHED:'A partida terminou. Volte ao lobby para começar outra.',
  ILLEGAL_MOVE:'Esta ação não está disponível para a mão atual.', INSUFFICIENT_GOLD:'Gold insuficiente para esta ação ou entrada.', GOLD_REQUIRED:'Informe no lobby o gold de cada personagem selecionado.',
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
