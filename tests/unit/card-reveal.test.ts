import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {BASIC_CONFIG,matchConfigSchema,publicRoundSchema} from '@confrade/shared';
import type {MatchConfig} from '@confrade/shared';
import {createMatch,moveMatch,publicMatchRound,controlledMatchHands,nextMatchRound,endMatch} from '@confrade/game-21';
import {orderedDeck} from '../fixtures/cards.js';
const players=Array.from({length:2},(_,i)=>({id:randomUUID(),nickname:'Pessoa '+i,kind:'human' as const,controllerId:'',gold:100})).map(p=>({...p,controllerId:p.id}));
function create(config:Partial<MatchConfig>={}){return createMatch(randomUUID(),{...BASIC_CONFIG,mode:'competitive',cardVisibility:'first-two',...config},players,randomUUID(),orderedDeck(['2','3','3','4','5']));}
function finish(state:ReturnType<typeof create>){let s=state;while(s.round.phase==='playing')s=moveMatch(s,s.round.currentPlayerId!,'stand');return s;}
describe('visibilidade parcial e revelação do 21',()=>{
  it('oculta cartas posteriores e seus totais no transporte, mantendo a mão completa só ao controlador',()=>{
    const s=moveMatch(create(),players[0]!.id,'hit');const view=publicMatchRound(s);const hand=view.players[0]!.hands![0]!;
    expect(hand).toMatchObject({hiddenCount:1,total:null,blackjack:null});expect(hand.cards).toHaveLength(2);expect(hand.cards).toEqual(s.round.players[0]!.hands[0]!.cards.slice(0,2));expect(publicRoundSchema.safeParse(view).success).toBe(true);
    expect(controlledMatchHands(s,players[0]!.id)[0]!.hands[0]!.view.cards).toHaveLength(3);expect(controlledMatchHands(s,randomUUID())).toEqual([]);expect(view.handsRevealed).toBe(false);
    hand.cards[0]!.rank='K';expect(s.round.players[0]!.hands[0]!.cards[0]!.rank).toBe('2');
  });
  it('modo parcial sem revelação continua parcial ao final, e escondido continua sem cartas',()=>{
    const s=finish(moveMatch(create(),players[0]!.id,'hit'));expect(publicMatchRound(s).players[0]!.hands![0]).toMatchObject({hiddenCount:1,total:null});expect(publicMatchRound(s).handsRevealed).toBe(false);
    expect(publicMatchRound(finish(create({cardVisibility:'hidden'}))).players.every(p=>p.hands===undefined)).toBe(true);
  });
  it.each(['hidden','first-two','open'] as const)('revelação por rodada mostra mãos/resultados completos sobre a visibilidade %s',cardVisibility=>{
    const s=finish(moveMatch(create({cardVisibility,revealAtEnd:'round'}),players[0]!.id,'hit'));const view=publicMatchRound(s);expect(s.phase).toBe('active');expect(view.handsRevealed).toBe(true);
    expect(view.players[0]!.hands![0]).toMatchObject({hiddenCount:0,total:10,result:'win'});expect(view.players[0]!.hands![0]!.cards).toHaveLength(3);expect(view.players[1]!.hands![0]!.result).toBe('loss');
    const next=nextMatchRound(s,randomUUID(),orderedDeck(['2','3','3','4']));const fresh=publicMatchRound(next);expect(fresh.handsRevealed).toBe(false);if(cardVisibility==='hidden')expect(fresh.players[0]!.hands).toBeUndefined();
  });
  it('revelação só no fim da partida não abre a primeira rodada e abre a última',()=>{
    let s=finish(create({cardVisibility:'hidden',revealAtEnd:'match',ending:'rounds',rounds:2}));expect(s.phase).toBe('active');expect(publicMatchRound(s).handsRevealed).toBe(false);expect(publicMatchRound(s).players[0]!.hands).toBeUndefined();
    s=finish(nextMatchRound(s,randomUUID(),orderedDeck(['2','3','3','4'])));expect(s.phase).toBe('finished');expect(publicMatchRound(s).handsRevealed).toBe(true);expect(publicMatchRound(s).players.every(p=>p.hands?.[0]?.cards.length===2)).toBe(true);
  });
  it('encerramento manual revela conforme escolha, mas cancelamento não inventa resultado',()=>{
    const s=endMatch(create({revealAtEnd:'match'}));const view=publicMatchRound(s);expect(view.handsRevealed).toBe(true);expect(view.players.every(p=>p.hands![0]!.result===null)).toBe(true);expect(view.cancelled).toBeTruthy();
    expect(publicMatchRound(endMatch(create({revealAtEnd:'never',cardVisibility:'hidden'}))).players[0]!.hands).toBeUndefined();
  });
  it('a regra de duas cartas vale separadamente em mãos divididas',()=>{
    let s=createMatch(randomUUID(),{...BASIC_CONFIG,mode:'competitive',split:true,cardVisibility:'first-two'},players,randomUUID(),orderedDeck(['8','2','8','3','2','3','4']));
    s=moveMatch(s,players[0]!.id,'split');s=moveMatch(s,players[1]!.id,'stand');s=moveMatch(s,players[0]!.id,'hit');const hands=publicMatchRound(s).players[0]!.hands!;
    expect(hands.map(h=>h.cards.length)).toEqual([2,2]);expect(hands.map(h=>h.hiddenCount)).toEqual([1,0]);expect(hands[0]!.total).toBeNull();expect(hands[1]!.total).toBe(11);
  });
  it('preferências antigas recebem padrão sem revelação adicional',()=>{
    const legacy:Record<string,unknown>={...BASIC_CONFIG};delete legacy.revealAtEnd;expect(matchConfigSchema.parse(legacy).revealAtEnd).toBe('never');
  });
});
