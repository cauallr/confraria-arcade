import { z } from 'zod';
export const ballSchema=z.object({n:z.number(),x:z.number(),y:z.number(),out:z.boolean(),spin:z.tuple([z.number(),z.number(),z.number(),z.number()]).optional()});
export type Ball=z.infer<typeof ballSchema>;
export const variants=z.enum(['paulista','mineiro','gauderio']);
export const variantNames={paulista:'Paulista',mineiro:'Mineiro',gauderio:'Gaudério'};
export const variantRules={
 paulista:'Até 12 pontos. Manilha pela vira. Mão de 1, 3, 6, 9 ou 12. Com 11, aceite por 3 ou corra por 1. Em 11 a 11, cartas às cegas.',
 mineiro:'Até 12 pontos. Manilhas fixas 4♣, 7♥, A♠ e 7♦. Mão de 2, 4, 6, 10 ou 12. Com 10, aceite por 4 ou corra por 2. Em 10 a 10, cartas às cegas.',
 gauderio:'Truco cego simplificado até 24. Baralho espanhol de 40 cartas. Ás de Espadas, Ás de Bastos, 7 de Espadas e 7 de Ouros são as maiores. Mão de 1 a 4. Flor automática de 3 para a maior, sem contra-flor. Antes de jogar, peça Envido (2) ou Falta (quanto falta ao líder). Recusa vale 1. Duas do mesmo naipe somam 20 mais os valores, figuras valem zero. Empate favorece quem joga antes.'
};
export const arenaSchema=z.object({
 variant:variants,envido:z.enum(['open','envido','falta','closed']),bonus:z.string(),
 id:z.uuid(), game:z.enum(['truco','pool','gallop']), players:z.array(z.object({id:z.uuid(),nickname:z.string()})),
 rev:z.number(),turn:z.number(), scores:z.array(z.number()),winners:z.array(z.number()),finished:z.boolean(),
 note:z.string(),deadline:z.number().nullable(),start:z.number(),ready:z.number(),
 cards:z.array(z.object({seat:z.number(),card:z.number()})),counts:z.array(z.number()),vira:z.number(),
 tricks:z.array(z.number()),value:z.number(),answer:z.number(),ask:z.number(),raiseSide:z.number(),handNo:z.number(),
 poolStats:z.array(z.object({shots:z.number(),pocketed:z.array(z.number())})).optional(),
 balls:z.array(ballSchema),group:z.number(),free:z.boolean(),
 shot:z.object({before:z.array(ballSchema),angle:z.number(),power:z.number(),at:z.number(),shooter:z.number().int().nonnegative().optional()}).nullable()
});
export type Arena=z.infer<typeof arenaSchema>;
export const arenaMove=z.discriminatedUnion('type',[
 z.object({type:z.literal('tap'),count:z.int().min(1).max(4),seq:z.int().positive()}),
 z.object({type:z.literal('shoot'),angle:z.number().min(-7).max(7),power:z.number().min(1).max(100),x:z.number(),y:z.number()}),
 z.object({type:z.literal('card'),index:z.int().min(0).max(2),covered:z.boolean()}),
 z.object({type:z.enum(['raise','yes','no','envido','falta'])})
]);
export type ArenaMove=z.infer<typeof arenaMove>;
export const ranks=['4','5','6','7','Q','J','K','A','2','3'];
export const suits=['♦','♠','♥','♣'];
export const face=(c:number)=>c<0?'✦':ranks[Math.floor(c/4)]!+suits[c%4]!;
export const nextValue=(v:number,variant:Arena['variant']='paulista')=>variant==='gauderio'?v+1:variant==='mineiro'?(v===6?10:v+2):v===1?3:v+3;

export const poolAimSchema=z.object({
 id:z.uuid(),rev:z.int().positive(),angle:z.number().min(-7).max(7),power:z.number().min(1).max(100),
 x:z.number().min(0).max(800),y:z.number().min(0).max(400)
}).strict();
export type PoolAim=z.infer<typeof poolAimSchema>;

export const poolSizeSchema=z.union([z.literal(0),z.literal(3),z.literal(6),z.literal(8),z.literal(10),z.literal(12)]);
export const poolTeamColorSchema=z.enum(['gold','green','red','blue','violet','white']);
export const poolTableSetupSchema=z.array(z.object({
 number:z.int().min(1).max(3),
 teams:z.tuple([
  z.object({ids:z.array(z.uuid()).min(1).max(2),color:poolTeamColorSchema}),
  z.object({ids:z.array(z.uuid()).min(1).max(2),color:poolTeamColorSchema})
 ])
})).min(1).max(3);
export type PoolTableSetup=z.infer<typeof poolTableSetupSchema>;
export const poolCupSchema=z.object({
 id:z.uuid(),stage:z.enum(['qualifying','final','finished','cancelled']),
 parallel:z.boolean().optional(),tableNumbers:z.array(z.int()).optional(),
 teams:z.array(z.object({color:poolTeamColorSchema.optional(),players:arenaSchema.shape.players.min(1).max(2),wins:z.int(),fouls:z.int(),out:z.boolean()})).min(2).max(6),
 tables:z.array(arenaSchema).min(1).max(3),
 finalists:z.array(z.int()),round:z.int(),advanceAt:z.number().nullable(),
 results:z.array(z.object({tableId:z.uuid().optional(),number:z.int().positive().optional(),phase:z.enum(['qualifying','final']).optional(),left:z.int(),right:z.int(),winner:z.int()})),
 winners:z.array(z.uuid())
});
export type PoolCup=z.infer<typeof poolCupSchema>;
