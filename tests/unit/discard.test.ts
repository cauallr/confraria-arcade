import {describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {BASIC_DISCARD_CONFIG,discardViewSchema,publicDiscardMatchSchema,RUNE_COLORS} from '@confrade/shared';
import {actDiscard,createDiscard,createDiscardModule,createRuneDeck,endDiscard,forceDiscardTurn,nextDiscardRound,privateDiscard,publicDiscard,runePoints,withdrawDiscard} from '@confrade/game-uno';
import type {DiscardState} from '@confrade/game-uno';
import {runeScenario,takeRune,winningRuneDeck} from '../fixtures/runes.js';
const random=()=>0;
function act(s:DiscardState,move:Parameters<typeof actDiscard>[2]){return actDiscard(s,s.round.players[s.round.currentIndex]!.id,move,random);}
function play(s:DiscardState,index=0,color?:'ember'|'tide'|'moss'|'amethyst'){const card=s.round.players[s.round.currentIndex]!.cards[index]!;return act(s,{type:'play',cardId:card.id,...(color?{color}:{})});}
function allCards(s:DiscardState){return [...s.round.drawPile,...s.round.discardPile,...s.round.players.flatMap(p=>p.cards)];}
describe('Última Runa: baralho, compra e descarte',()=>{
  it('108 cartas únicas com distribuição correta, ações e valores',()=>{const d=createRuneDeck();expect(d).toHaveLength(108);expect(new Set(d.map(c=>c.id)).size).toBe(108);for(const color of RUNE_COLORS){expect(d.filter(c=>c.color===color)).toHaveLength(25);expect(d.filter(c=>c.color===color&&c.value==='0')).toHaveLength(1);}expect(d.filter(c=>c.color===null)).toHaveLength(8);expect(d.filter(c=>c.value==='wild-four').every(c=>runePoints(c)===50)).toBe(true);expect(d.filter(c=>c.value==='skip').every(c=>runePoints(c)===20)).toBe(true);});
  it('joga por cor, número ou símbolo e rejeita carta que não pertence à mão',()=>{
    const s=runeScenario([['ember:1','tide:9','moss:3'],['tide:2']]);const copy=structuredClone(s);expect(privateDiscard(s,s.players[0]!.id)[0]!.playableIds).toHaveLength(2);
    expect(()=>act(s,{type:'play',cardId:'forjada'})).toThrow('ILLEGAL_MOVE');expect(()=>play(s,2)).toThrow('ILLEGAL_MOVE');expect(play(s,0).round.color).toBe('ember');expect(play(s,1).round.color).toBe('tide');expect(s).toEqual(copy);
  });
  it('coringas exigem cor; +4 é legal mesmo com carta da cor atual',()=>{
    const s=runeScenario([['wild','wild-four','ember:5'],['tide:2']]);expect(()=>play(s,0)).toThrow('ILLEGAL_MOVE');expect(()=>play(s,1)).toThrow('ILLEGAL_MOVE');const four=play(s,1,'tide');expect(four.round.color).toBe('tide');expect(four.round.players[1]!.cards).toHaveLength(5);expect(play(s,0,'moss').round.color).toBe('moss');
    const legal=runeScenario([['wild-four','tide:5'],['moss:2'],['amethyst:3']]);const next=play(legal,0,'amethyst');expect(next.round.players[1]!.cards).toHaveLength(5);expect(next.round.currentIndex).toBe(2);expect(()=>play(s,2,'tide')).toThrow('ILLEGAL_MOVE');
  });
  it('após comprar, pode jogar uma carta válida anterior ou a comprada, ou passar',()=>{
    const s=runeScenario([['ember:5','tide:2'],['moss:4']]);const drawnId=s.round.drawPile[0]!.id;const next=act(s,{type:'draw'});const view=privateDiscard(next,s.players[0]!.id)[0]!;
    expect(view.playableIds).toEqual([s.round.players[0]!.cards[0]!.id,drawnId]);expect(view.canDraw).toBe(false);expect(view.canPass).toBe(true);
    expect(play(next,0).round.currentIndex).toBe(1);expect(play(next,2).round.currentIndex).toBe(1);expect(()=>play(next,1)).toThrow('ILLEGAL_MOVE');
    expect(()=>act(next,{type:'draw'})).toThrow('ILLEGAL_MOVE');expect(act(next,{type:'pass'}).round.currentIndex).toBe(1);expect(()=>act(s,{type:'pass'})).toThrow('ILLEGAL_MOVE');
  });
  it('comprar uma carta sem encaixe preserva a vez se uma carta anterior puder ser jogada',()=>{
    const s=runeScenario([['ember:5','tide:2'],['moss:4']]);const old=structuredClone(s);const card=takeRune(s.round.drawPile,'tide:1');s.round.drawPile.unshift(card);
    const next=act(s,{type:'draw'});const view=privateDiscard(next,s.players[0]!.id)[0]!;
    expect(next.round.currentIndex).toBe(0);expect(next.round.turn).toBe(s.round.turn);expect(next.round.revision).toBe(s.round.revision+1);expect(view.canPass).toBe(true);expect(view.canDraw).toBe(false);
    expect(view.playableIds).toEqual([old.round.players[0]!.cards[0]!.id]);expect(play(next,0).round.currentIndex).toBe(1);expect(()=>play(next,2)).toThrow('ILLEGAL_MOVE');
    expect(allCards(next)).toHaveLength(108);expect(new Set(allCards(next).map(c=>c.id)).size).toBe(108);expect(s.round.players[0]!.cards).toEqual(old.round.players[0]!.cards);
  });
  it('compra voluntária configurável e mão sem encaixe após comprar passa automaticamente',()=>{
    const s=runeScenario([['ember:5','tide:2'],['moss:4']],'ember:9',{voluntaryDraw:false});expect(()=>act(s,{type:'draw'})).toThrow('ILLEGAL_MOVE');
    const stuck=runeScenario([['tide:1'],['moss:2']],'amethyst:9');expect(act(stuck,{type:'draw'}).round.currentIndex).toBe(1);
  });
  it('+4 anterior à compra pode ser jogado mesmo com carta da cor atual na mão',()=>{
    const s=runeScenario([['wild-four','ember:5','tide:2'],['moss:4']]);const next=act(s,{type:'draw'});const view=privateDiscard(next,s.players[0]!.id)[0]!;
    expect(view.playableIds).toContain(s.round.players[0]!.cards[0]!.id);const after=play(next,0,'moss');expect(after.round.color).toBe('moss');expect(after.round.players[1]!.cards).toHaveLength(5);
  });
  it('recicla descartes mantendo topo e nunca inventa cartas sem reposição',()=>{
    const s=runeScenario([['tide:1'],['moss:2']]);const top=s.round.discardPile[0]!;s.round.discardPile=[...s.round.drawPile,top];s.round.drawPile=[];
    const next=act(s,{type:'draw'});expect(next.round.discardPile).toEqual([top]);expect(allCards(next)).toHaveLength(108);expect(new Set(allCards(next).map(c=>c.id)).size).toBe(108);
    const scarce=runeScenario([['tide:1'],['moss:2']]);scarce.round.players[1]!.cards.push(...scarce.round.drawPile);scarce.round.drawPile=[];const done=forceDiscardTurn(scarce,random);expect(allCards(done)).toHaveLength(108);expect(done.round.currentIndex).toBe(1);
  });
  it('sessão alheia, fora da vez e rodada concluída são rejeitadas',()=>{
    const s=runeScenario([['ember:5'],['moss:2']]);expect(()=>actDiscard(s,randomUUID(),{type:'draw'},random)).toThrow('NOT_A_PLAYER');expect(()=>actDiscard(s,s.players[1]!.id,{type:'draw'},random)).toThrow('NOT_YOUR_TURN');expect(()=>act(play(s),{type:'draw'})).toThrow('ROUND_NOT_PLAYING');
  });
});
describe('efeitos, acúmulo e última carta',()=>{
  it('retorno inverte sentido com três e retorno/salto devolvem vez com dois',()=>{
    const three=play(runeScenario([['ember:reverse','ember:5'],['tide:2'],['moss:3']]));expect(three.round.direction).toBe(-1);expect(three.round.currentIndex).toBe(2);
    for(const value of ['reverse','skip'] as const){const two=play(runeScenario([[`ember:${value}`,'ember:5'],['tide:2']]));expect(two.round.currentIndex).toBe(0);expect(two.round.turn).toBe(2);}
  });
  it('+2 sem acúmulo compra e pula o próximo',()=>{const next=play(runeScenario([['ember:draw-two','ember:5'],['tide:2'],['moss:3']]));expect(next.round.players[1]!.cards).toHaveLength(3);expect(next.round.currentIndex).toBe(2);expect(next.round.pendingDraw).toBe(0);});
  it('acúmulo do mesmo tipo independe da cor e compra a dívida toda',()=>{
    let s=runeScenario([['ember:draw-two','ember:5'],['tide:draw-two','tide:6'],['moss:3']],'ember:9',{stacking:'same'});s=play(s);expect(s.round.pendingDraw).toBe(2);s=play(s);expect(s.round.pendingDraw).toBe(4);s=act(s,{type:'draw'});expect(s.round.players[2]!.cards).toHaveLength(5);expect(s.round.currentIndex).toBe(0);
  });
  it('misto aceita +4 sobre +2 e o mesmo tipo rejeita essa combinação',()=>{
    for(const stacking of ['same','mixed'] as const){let s=runeScenario([['ember:draw-two','ember:5'],['wild-four','tide:2'],['moss:3']],'ember:9',{stacking});s=play(s);if(stacking==='same')expect(()=>play(s,0,'moss')).toThrow('ILLEGAL_MOVE');else{const next=play(s,0,'moss');expect(next.round.pendingDraw).toBe(6);expect(next.round.color).toBe('moss');}}
  });
  it('anúncio antes da penúltima evita penalidade e anúncio não avança a vez',()=>{
    const s=runeScenario([['ember:5','ember:6'],['tide:2']]);const announced=act(s,{type:'announce'});expect(announced.round.turn).toBe(s.round.turn);expect(play(announced).round.players[0]!.cards).toHaveLength(1);expect(play(s).round.players[0]!.cards).toHaveLength(3);
  });
  it('exigência/quantidade de penalidade configuráveis e comprar invalida anúncio',()=>{
    for(const settings of [{announceRequired:false},{missedPenalty:0}])expect(play(runeScenario([['ember:5','ember:6'],['tide:2']],'ember:9',settings)).round.players[0]!.cards).toHaveLength(1);
    let s=runeScenario([['ember:5','ember:6'],['tide:2']]);s=act(s,{type:'announce'});s=act(s,{type:'draw'});expect(s.round.players[0]!.announced).toBe(false);
  });
  it('prazo/intervenção compra e passa sem comprar duas vezes no mesmo turno',()=>{
    const s=runeScenario([['ember:5'],['tide:2']]);const drawn=act(s,{type:'draw'});const next=forceDiscardTurn(drawn,random);expect(next.round.players[0]!.cards).toHaveLength(2);expect(next.round.currentIndex).toBe(1);
  });
});
describe('vitória, campeonato e privacidade',()=>{
  it('último +2 aplica penalidade antes da pontuação',()=>{const s=play(runeScenario([['ember:draw-two'],['tide:5']],'ember:9',{mode:'championship',ending:'rounds',rounds:1}));expect(s.round.players[1]!.cards).toHaveLength(3);expect(s.round.pointsAwarded).toBe(6);expect(s.players[0]!.points).toBe(6);expect(s.phase).toBe('finished');});
  it('meta de pontos e próxima rodada preservam pontos e alternam primeiro',()=>{
    const target=play(runeScenario([['ember:5'],['wild']],'ember:9',{mode:'championship',ending:'target',targetPoints:50}));expect(target.phase).toBe('finished');expect(target.players[0]!.points).toBe(50);
    const first=play(runeScenario([['ember:5'],['tide:2']],'ember:9',{mode:'championship',ending:'rounds',rounds:2}));expect(first.phase).toBe('active');const next=nextDiscardRound(first,randomUUID(),createRuneDeck());expect(next.players[0]!.points).toBe(2);expect(next.round.number).toBe(2);expect(next.round.currentIndex).toBe(1);expect(next.round.players.every(p=>p.cards.length===7)).toBe(true);
  });
  it('encerramento manual cancela sem atribuir pontos; saída reserva cartas sem revelar',()=>{
    const s=runeScenario([['ember:5'],['tide:2'],['moss:3']],'ember:9',{mode:'championship'});const stopped=endDiscard(s);expect(stopped.round.cancelled).toBe(true);expect(stopped.completedRounds).toBe(0);expect(stopped.winnerIds).toEqual([]);
    const left=withdrawDiscard(s,s.players[0]!.id);expect(privateDiscard(left,s.players[0]!.id)).toEqual([]);expect(left.round.players[0]!.cards).toHaveLength(1);expect(left.round.currentIndex).toBe(1);const won=withdrawDiscard(left,s.players[1]!.id);expect(won.phase).toBe('finished');expect(won.winnerIds).toEqual([s.players[2]!.id]);expect(allCards(won)).toHaveLength(108);
  });
  it('host só vê mão própria e NPCs; snapshots são cópias mesmo após resultado',()=>{
    const s=runeScenario([['ember:5'],['tide:2'],['moss:3']]);s.players[2]!.kind='npc';s.players[2]!.controllerId=s.players[0]!.id;const original=structuredClone(s);
    expect(privateDiscard(s,s.players[0]!.id)).toHaveLength(2);expect(privateDiscard(s,s.players[1]!.id)).toHaveLength(1);expect(privateDiscard(s,randomUUID())).toEqual([]);const view=publicDiscard(s);expect(view.round.players.every(p=>!('cards' in p))).toBe(true);expect(publicDiscardMatchSchema.safeParse(view).success).toBe(true);
    privateDiscard(s,s.players[0]!.id)[0]!.cards[0]!.value='9';view.round.topCard.value='8';expect(s).toEqual(original);expect(discardViewSchema.safeParse({state:publicDiscard(s),hands:privateDiscard(s,s.players[0]!.id)}).success).toBe(true);
  });
  it.each([2,3,4,5,6,7,8,9,10])('partida com %i participantes/NPCs termina, conserva 108 cartas e segue GameModule',count=>{
    const hostId=randomUUID();const roster=Array.from({length:count},(_,index)=>({id:index===0?hostId:randomUUID(),nickname:`Personagem ${index}`,kind:index===0?'human' as const:'npc' as const,controllerId:hostId}));
    const game=createDiscardModule(random);let s=game.create({id:randomUUID(),roundId:randomUUID(),settings:BASIC_DISCARD_CONFIG,deck:winningRuneDeck(count)},roster);
    expect(s.round.players.every(p=>p.cards.length===7)).toBe(true);for(let guard=0;s.round.phase==='playing'&&guard<200;guard++) {
      const actor=s.round.players[s.round.currentIndex]!;
      if(actor.id!==hostId){s=forceDiscardTurn(s,random);continue;}
      if(actor.cards.length===2&&!actor.announced)s=game.act(s,hostId,{type:'announce'});
      const card=s.round.players[0]!.cards[0]!;s=game.act(s,hostId,{type:'play',cardId:card.id,...(card.color===null?{color:'ember' as const}:{})});
    }
    expect(s.phase).toBe('finished');expect(game.getResult(s)).toEqual({winnerIds:[hostId]});expect(allCards(s)).toHaveLength(108);expect(new Set(allCards(s).map(c=>c.id)).size).toBe(108);expect(game.getPrivateState(s,hostId)).toHaveLength(count);
  });
  it('rejeita roster de uma pessoa ou acima de dez',()=>{
    for(const count of [1,11])expect(()=>createDiscard({id:randomUUID(),roundId:randomUUID(),settings:BASIC_DISCARD_CONFIG,deck:createRuneDeck()},Array.from({length:count},()=>({id:randomUUID(),nickname:'Pessoa',kind:'human',controllerId:randomUUID()})))).toThrow('INVALID_ROSTER');
  });
});

const allFast={sequence:true,identical:true,extraDraw:true};
describe('Última Runa Fast',()=>{
  it('usa as quantidades e raridades configuradas e mantém o baralho clássico disponível',()=>{
    const deck=createRuneDeck({...BASIC_DISCARD_CONFIG,fast:allFast});
    expect(deck).toHaveLength(134);
    const counts=['draw-two','wild-four','wild-six','wild-eight','wild-ten'].map(value=>deck.filter(card=>card.value===value).length);
    expect(counts).toEqual([20,12,3,2,1]);
    expect(createRuneDeck({...BASIC_DISCARD_CONFIG,fast:{...allFast,extraDraw:false}})).toHaveLength(108);
  });

  it('baixa uma sequência multicolorida em um turno e permite anunciar antes de ficar com uma carta',()=>{
    const state=runeScenario([['ember:3','tide:4','moss:5','amethyst:7'],['tide:2']],'ember:9',{fast:allFast});
    const hand=state.round.players[0]!.cards;
    const ids=hand.slice(0,3).map(card=>card.id);
    expect(()=>act(state,{type:'combo',cardIds:[ids[0]!,ids[2]!]})).toThrow('ILLEGAL_MOVE');
    expect(()=>act(state,{type:'combo',cardIds:ids.slice().reverse()})).toThrow('ILLEGAL_MOVE');
    const announced=act(state,{type:'announce',cardIds:ids});
    const next=act(announced,{type:'combo',cardIds:ids});
    expect(next.round.players[0]?.cards).toEqual(hand.slice(3));
    expect(next.round.players[0]?.announced).toBe(true);
    expect(next.round.color).toBe('moss');
    expect(next.round.turn).toBe(state.round.turn+1);
    expect(next.round.events.filter(event=>event.kind==='play')).toHaveLength(3);
  });

  it('valida combinações idênticas e acumula compras altas',()=>{
    const state=runeScenario([['ember:draw-two','ember:draw-two','tide:1'],['wild-ten','tide:3'],['amethyst:5']],'ember:9',{fast:{...allFast,sequence:false},stacking:'mixed',announceRequired:false});
    const [first,second]=state.round.players[0]!.cards;
    expect(()=>act(state,{type:'combo',cardIds:[first!.id,first!.id]})).toThrow('ILLEGAL_MOVE');
    const combined=act(state,{type:'combo',cardIds:[first!.id,second!.id]});
    expect(combined.round.pendingDraw).toBe(4);
    const ten=play(combined,0,'moss');
    expect(ten.round.pendingDraw).toBe(14);
    expect(act(ten,{type:'draw'}).round.players[2]!.cards).toHaveLength(15);
  });
});
