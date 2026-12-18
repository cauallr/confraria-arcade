import {describe,it,expect} from 'vitest';
import {envidoPoints,createArena,handFor,partnerHand,moveArena,strength,tickArena} from '../../apps/server/src/rooms/arena.ts';
import {rack,simulate} from '@confrade/shared';
const seats=['a','b','c','d'].map(id=>({id,nickname:id}));
const pair=seats.slice(0,2);
describe('Truco paulista',()=>{
 it('vira, manilha e naipes',()=>{
  expect(strength(0,36)).toBeGreaterThan(strength(39,36));
  expect(strength(3,37)).toBeGreaterThan(strength(2,37));
  expect(strength(39,0)).toBe(strength(36,0));
 });
 it('protege a mão e recusa ações desatualizadas e fora de turno',()=>{
  const s=createArena('truco',pair,0);
  expect(handFor(s,'x')).toEqual([]);
  expect(new Set([...s.hands.flat(),s.a.vira]).size).toBe(7);
  expect(moveArena(s,'b',1,{type:'raise'},0)).toBe(false);
  expect(moveArena(s,'a',1,{type:'raise'},0)).toBe(true);
  expect(moveArena(s,'b',1,{type:'yes'},0)).toBe(false);
  expect(moveArena(s,'b',2,{type:'raise'},0)).toBe(true);
  expect(moveArena(s,'a',3,{type:'no'},0)).toBe(true);
  expect(s.a.scores).toEqual([0,3]);
 });
 it.each([2,4])('conclui uma partida com %i participantes',n=>{
  const s=createArena('truco',seats.slice(0,n),0);
  const a=s.a;
  for(let k=0;k<700&&!a.finished;k++){
   if(a.deadline){tickArena(s,a.deadline);continue;}
   const i=a.ask?a.answer:a.turn;
   expect(moveArena(s,a.players[i]!.id,a.rev,a.ask?{type:'yes'}:{type:'card',index:0,covered:false},0)).toBe(true);
  }
  expect(Math.max(...a.scores)).toBeGreaterThanOrEqual(12);
  expect(a.winners).toHaveLength(n/2);
 });
 it('na decisão de onze somente a dupla pode ver a mão parceira',()=>{
  const s=createArena('truco',seats,0);
  s.a.scores=[3,11];s.pending=2;s.a.deadline=1;tickArena(s,1);
  expect(partnerHand(s,'b')).toEqual(s.hands[3]);
  expect(partnerHand(s,'c')).toEqual([]);
  expect(partnerHand(s,'x')).toEqual([]);
  expect(moveArena(s,'b',s.a.rev,{type:'yes'},1)).toBe(true);
  expect(partnerHand(s,'b')).toEqual([]);
 });
 it('mão de onze e mão de ferro',()=>{
  const s=createArena('truco',pair,0);
  s.a.scores=[11,10];s.pending=2;s.a.deadline=1;tickArena(s,1);
  expect(s.a.ask).toBe(11);
  expect(moveArena(s,'a',s.a.rev,{type:'no'},1)).toBe(true);
  tickArena(s,2000);
  expect(handFor(s,'b')).toEqual([-1,-1,-1]);
  expect(moveArena(s,'a',s.a.rev,{type:'raise'},2000)).toBe(false);
 });
});
describe('Sinuca',()=>{
 const shot={type:'shoot',angle:-Math.PI/2,power:45,x:400,y:180} as const;
 it('reproduz a mesma trajetória e preserva a formação inicial',()=>{
  const before=rack(),r=simulate(before,0,90);
  expect(r.balls).toEqual(simulate(before,0,90,true).balls);
  expect(r.first).toBe(1);expect(before).toEqual(rack());
  expect(r.balls[0]!.spin).not.toEqual([0,0,0,1]);
  expect(Math.hypot(...r.balls[0]!.spin!)).toBeCloseTo(1,8);
 });
 it.each([true,false])('oito com grupo limpo %s',clean=>{
  const s=createArena('pool',pair,0);
  s.a.group=0;
  for(const b of s.a.balls)b.out=b.n!==0&&b.n!==8&&(clean||b.n!==1);
  Object.assign(s.a.balls[0]!,{x:400,y:180});
  Object.assign(s.a.balls[8]!,{x:400,y:75});
  expect(moveArena(s,'a',1,shot,0)).toBe(true);
  expect(s.a.winners).toEqual([clean?0:1]);
  expect(s.a.poolStats).toEqual([{shots:1,pocketed:[8]},{shots:0,pocketed:[]}]);
 });
 it('falta muda turno e impede reposição sobre outra bola',()=>{
  const s=createArena('pool',pair,0);
  expect(moveArena(s,'a',1,shot,0)).toBe(true);
  expect(s.a.free).toBe(true);
  expect(moveArena(s,'b',2,{...shot,x:560,y:200},9000)).toBe(false);
 });
});
it('limita cadência, ignora repetição e respeita empates',()=>{
 const s=createArena('gallop',pair,0);
 const tap={type:'tap',count:4,seq:1} as const;
 expect(moveArena(s,'a',0,tap,2000)).toBe(false);
 for(const p of pair){
  expect(moveArena(s,p.id,0,tap,3000)).toBe(true);
  expect(moveArena(s,p.id,0,tap,3400)).toBe(false);
  expect(moveArena(s,p.id,0,{...tap,seq:2},3400)).toBe(true);
 }
 tickArena(s,18600);
 expect(s.a.scores).toEqual([5,5]);expect(s.a.winners).toEqual([0,1]);
});

it('sinuca em duplas usa o grupo do parceiro e premia os dois',()=>{
 const s=createArena('pool',seats,0);
 s.a.group=0;s.a.turn=2;
 for(const b of s.a.balls)b.out=b.n!==0&&b.n!==8;
 Object.assign(s.a.balls[0]!,{x:400,y:180});
 Object.assign(s.a.balls[8]!,{x:400,y:75});
 expect(moveArena(s,'c',1,{type:'shoot',angle:-Math.PI/2,power:40,x:400,y:180},0)).toBe(true);
 expect(s.a.winners).toEqual([0,2]);
});
it('manilhas fixas, envido e aceitação sem trocar de vez',()=>{
 expect(strength(3,0,'mineiro')).toBeGreaterThan(strength(14,0,'mineiro'));
 expect(strength(29,0,'gauderio')).toBeGreaterThan(strength(31,0,'gauderio'));
 expect(envidoPoints([12,8,19])).toBe(33);
 const s=createArena('truco',pair,0,'gauderio');
 s.a.scores=[12,13];s.points=[31,30];s.a.envido='open';
 expect(moveArena(s,'a',1,{type:'falta'},0)).toBe(true);
 expect(partnerHand(s,'b')).toEqual([]);
 expect(moveArena(s,'b',2,{type:'yes'},1)).toBe(true);
 expect(s.a.scores).toEqual([23,13]);expect(s.a.turn).toBe(0);
});
