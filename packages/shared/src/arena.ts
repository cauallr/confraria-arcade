import { z } from 'zod';
export const ballSchema=z.object({n:z.number(),x:z.number(),y:z.number(),out:z.boolean()});
export type Ball=z.infer<typeof ballSchema>;
export const arenaSchema=z.object({
 id:z.uuid(), game:z.enum(['truco','pool','gallop']), players:z.array(z.object({id:z.uuid(),nickname:z.string()})),
 rev:z.number(),turn:z.number(), scores:z.array(z.number()),winners:z.array(z.number()),finished:z.boolean(),
 note:z.string(),deadline:z.number().nullable(),start:z.number(),ready:z.number(),
 cards:z.array(z.object({seat:z.number(),card:z.number()})),counts:z.array(z.number()),vira:z.number(),
 tricks:z.array(z.number()),value:z.number(),answer:z.number(),ask:z.number(),raiseSide:z.number(),handNo:z.number(),
 balls:z.array(ballSchema),group:z.number(),free:z.boolean(),
 shot:z.object({before:z.array(ballSchema),angle:z.number(),power:z.number(),at:z.number()}).nullable()
});
export type Arena=z.infer<typeof arenaSchema>;
export const arenaMove=z.discriminatedUnion('type',[
 z.object({type:z.literal('tap'),count:z.int().min(1).max(4),seq:z.int().positive()}),
 z.object({type:z.literal('shoot'),angle:z.number().min(-7).max(7),power:z.number().min(1).max(100),x:z.number(),y:z.number()}),
 z.object({type:z.literal('card'),index:z.int().min(0).max(2),covered:z.boolean()}),
 z.object({type:z.enum(['raise','yes','no'])})
]);
export type ArenaMove=z.infer<typeof arenaMove>;
export const ranks=['4','5','6','7','Q','J','K','A','2','3'];
export const suits=['♦','♠','♥','♣'];
export const face=(c:number)=>c<0?'✦':ranks[Math.floor(c/4)]!+suits[c%4]!;
export const nextValue=(v:number)=>v===1?3:v+3;
