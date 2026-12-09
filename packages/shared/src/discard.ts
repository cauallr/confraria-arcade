import {z} from 'zod';
export const runeColorSchema=z.enum(['ember','tide','moss','amethyst']);
export const runeValueSchema=z.enum(['0','1','2','3','4','5','6','7','8','9','skip','reverse','draw-two','wild','wild-four','wild-six','wild-eight','wild-ten']);
export const runeCardSchema=z.object({id:z.string().min(1).max(24),color:runeColorSchema.nullable(),value:runeValueSchema}).strict();
export type RuneColor=z.infer<typeof runeColorSchema>;
export type RuneCard=z.infer<typeof runeCardSchema>;
export const RUNE_COLORS:readonly RuneColor[]=['ember','tide','moss','amethyst'];
export const RUNE_COLOR_NAMES:Record<RuneColor,string>={ember:'Vermelho',tide:'Azul',moss:'Verde',amethyst:'Roxo'};
export const RUNE_DRAW_VALUES = {'draw-two':2,'wild-four':4,'wild-six':6,'wild-eight':8,'wild-ten':10} as const;
export type RuneDrawValue = keyof typeof RUNE_DRAW_VALUES;
export function isRuneDraw(value:RuneCard['value']):value is RuneDrawValue {return Object.hasOwn(RUNE_DRAW_VALUES,value);}
export const MAX_RUNE_CARDS = 134;
export const RUNE_VALUE_NAMES:Record<RuneCard['value'],string>={'0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9',skip:'Salto',reverse:'Retorno','draw-two':'+2',wild:'Coringa','wild-four':'+4','wild-six':'+6','wild-eight':'+8','wild-ten':'+10'};
export const discardConfigSchema=z.object({
  mode:z.enum(['single','championship']),ending:z.enum(['rounds','target']),rounds:z.number().int().min(1).max(50),targetPoints:z.number().int().min(50).max(1000),
  stacking:z.enum(['off','same','mixed']),voluntaryDraw:z.boolean(),announceRequired:z.boolean(),missedPenalty:z.number().int().min(0).max(4),turnSeconds:z.union([z.literal(0),z.number().int().min(5).max(300)]),
  fast:z.object({sequence:z.boolean(),identical:z.boolean(),extraDraw:z.boolean()}).strict().optional(),
}).strict();
export type DiscardConfig=z.infer<typeof discardConfigSchema>;
export const BASIC_DISCARD_CONFIG:DiscardConfig={mode:'single',ending:'rounds',rounds:5,targetPoints:200,stacking:'off',voluntaryDraw:true,announceRequired:true,missedPenalty:2,turnSeconds:7};
export const DISCARD_PRESETS:Record<string,{title:string;config:DiscardConfig}>={
  simple:{title:'Partida única',config:BASIC_DISCARD_CONFIG},
  championship:{title:'Campeonato por pontos',config:{...BASIC_DISCARD_CONFIG,mode:'championship',ending:'target'}},
  fast:{title:'Última Runa Fast',config:{...BASIC_DISCARD_CONFIG,fast:{sequence:true,identical:true,extraDraw:true}}},
  stacked:{title:'Reviravoltas e acúmulo',config:{...BASIC_DISCARD_CONFIG,stacking:'mixed'}},
};
const comboCardIds = z.array(z.string().min(1).max(24)).min(2).max(MAX_RUNE_CARDS);
export function runeComboKind(cards:readonly RuneCard[],fast:DiscardConfig['fast']):'sequence'|'identical'|null {
  const [first, second] = cards;
  if (!fast||!first||!second||new Set(cards.map(card=>card.id)).size!==cards.length) return null;
  if (fast.identical&&first.color!==null&&cards.every(card=>card.color===first.color&&card.value===first.value)) return 'identical';
  const step = Number(second.value)-Number(first.value);
  return fast.sequence&&Math.abs(step)===1&&cards.every((card,index)=>Number(card.value)===Number(first.value)+index*step)?'sequence':null;
}
export const discardMoveSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('play'),cardId:z.string().min(1).max(24),color:runeColorSchema.optional()}).strict(),
  z.object({type:z.literal('combo'),cardIds:comboCardIds}).strict(),
  z.object({type:z.literal('draw')}).strict(),z.object({type:z.literal('pass')}).strict(),z.object({type:z.literal('announce'),cardIds:comboCardIds.optional()}).strict(),
]);
export type DiscardMove=z.infer<typeof discardMoveSchema>;
export const runeEventSchema=z.discriminatedUnion('kind',[
  z.object({id:z.number().int().positive(),kind:z.literal('play'),playerId:z.uuid(),card:runeCardSchema,color:runeColorSchema.optional()}).strict(),
  z.object({id:z.number().int().positive(),kind:z.literal('draw'),playerId:z.uuid(),count:z.number().int().min(1).max(MAX_RUNE_CARDS)}).strict(),
  z.object({id:z.number().int().positive(),kind:z.enum(['pass','announce','withdraw']),playerId:z.uuid()}).strict(),
]);
export type RuneEvent=z.infer<typeof runeEventSchema>;
export const publicDiscardRoundSchema=z.object({
  id:z.uuid(),number:z.number().int().positive(),revision:z.number().int().positive(),turn:z.number().int().nonnegative(),phase:z.enum(['playing','finished']),currentPlayerId:z.uuid().nullable(),
  events:z.array(runeEventSchema).max(32),tableCards:z.array(runeCardSchema).min(1).max(6),topCard:runeCardSchema,color:runeColorSchema,direction:z.union([z.literal(1),z.literal(-1)]),pendingDraw:z.number().int().nonnegative(),drawCount:z.number().int().nonnegative(),discardCount:z.number().int().positive(),
  players:z.array(z.object({id:z.uuid(),nickname:z.string(),cardCount:z.number().int().nonnegative(),announced:z.boolean(),withdrawn:z.boolean()}).strict()).min(2).max(10),winnerId:z.uuid().nullable(),pointsAwarded:z.number().int().nonnegative(),lastEvent:z.string(),cancelled:z.boolean(),
}).strict();
export const publicDiscardMatchSchema=z.object({id:z.uuid(),phase:z.enum(['active','finished']),config:discardConfigSchema,completedRounds:z.number().int().nonnegative(),winnerIds:z.array(z.uuid()),endReason:z.string().nullable(),turnDeadline:z.number().nullable(),round:publicDiscardRoundSchema,
  players:z.array(z.object({id:z.uuid(),nickname:z.string(),kind:z.enum(['human','npc']),points:z.number().int().nonnegative(),withdrawn:z.boolean()}).strict()).min(2).max(10),
}).strict();
export const privateDiscardHandSchema=z.object({playerId:z.uuid(),nickname:z.string(),kind:z.enum(['human','npc']),cards:z.array(runeCardSchema).max(MAX_RUNE_CARDS),playableIds:z.array(z.string()),canDraw:z.boolean(),canPass:z.boolean(),canAnnounce:z.boolean()}).strict();
export const discardViewSchema=z.object({state:publicDiscardMatchSchema,hands:z.array(privateDiscardHandSchema).max(10)}).strict();
export type PublicDiscardMatch=z.infer<typeof publicDiscardMatchSchema>;
export type PublicDiscardRound=z.infer<typeof publicDiscardRoundSchema>;
export type PrivateDiscardHand=z.infer<typeof privateDiscardHandSchema>;
export type DiscardView=z.infer<typeof discardViewSchema>;
