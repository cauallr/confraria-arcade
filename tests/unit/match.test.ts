import { describe,expect,it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { BASIC_CONFIG, matchConfigSchema, publicMatchSchema, publicRoundSchema } from '@confrade/shared';
import type { Card, MatchConfig } from '@confrade/shared';
import { controlledMatchHands, createDeck, createMatch, dealerMoves, endMatch, expireMatchTurn, legalMoves, moveDealer, moveMatch, nextMatchRound, publicMatch, publicMatchRound, withdrawMatch } from '@confrade/game-21';
import type { MatchState } from '@confrade/game-21';
import { orderedDeck } from '../fixtures/cards.js';
const roster=Array.from({length:3},(_,i)=>({id:randomUUID(),nickname:`Pessoa ${i}`,kind:'human' as const,controllerId:'',gold:1000})).map(p=>({...p,controllerId:p.id}));
function start(config:Partial<MatchConfig>={},ranks:Card['rank'][]=['10','9','10','7','7','7','4'],count=2) {return createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'points',...config},roster.slice(0,count),randomUUID(),orderedDeck(ranks));}
function finish(state:MatchState) {let s=state;for(let guard=0;s.round.phase==='playing'&&guard<30;guard++) s=expireMatchTurn(s);expect(s.round.phase).toBe('finished');return s;}

describe('21 completo: resultados, saldos e múltiplas mãos',()=>{
  it('competitivo não tem banca; natural vence 21 feito com três cartas',()=>{
    let s=start({mode:'competitive'},['A','10','K','5','6']);
    expect(s.round.dealer).toEqual([]); expect(s.round.currentPlayerId).toBe(roster[1]!.id);
    s=moveMatch(s,roster[1]!.id,'hit');
    expect(s.round.players.map(p=>p.hands[0]!.result)).toEqual(['win','loss']);expect(s.players.map(p=>p.points)).toEqual([3,0]);
  });
  it('competitivo empata as melhores mãos e perde quem estoura',()=>{
    const tie=finish(start({mode:'competitive'},['10','K','8','8']));expect(tie.players.map(p=>p.points)).toEqual([1,1]);
    let bust=start({mode:'competitive'},['K','10','Q','9','5','6']);bust=moveMatch(bust,roster[0]!.id,'hit');bust=moveMatch(bust,roster[1]!.id,'hit');
    expect(bust.players.map(p=>p.points)).toEqual([0,0]);
  });
  it('pontos personalizados, quantidade de rodadas e campeões compartilhados',()=>{
    let s=finish(start({mode:'competitive',ending:'rounds',rounds:2,tiePoints:7},['10','K','8','8']));
    expect(s.phase).toBe('active');s=finish(nextMatchRound(s,randomUUID(),orderedDeck(['10','K','8','8'])));
    expect(s.phase).toBe('finished');expect(s.completedRounds).toBe(2);expect(s.players.map(p=>p.points)).toEqual([14,14]);expect(s.winnerIds).toHaveLength(2);
    expect(()=>nextMatchRound(s,randomUUID(),createDeck())).toThrow('MATCH_FINISHED');
  });
  it('encerra por meta de pontos ao concluir a primeira rodada que alcança a meta',()=>{
    const config={mode:'competitive',ending:'target',targetPoints:4} as const;
    const first=finish(start(config,['10','10','K','8']));
    expect(first.players.map(p=>p.points)).toEqual([2,0]);
    expect(first.phase).toBe('active');
    const second=finish(nextMatchRound(first,randomUUID(),orderedDeck(['10','10','K','8'])));
    expect(second.players.map(p=>p.points)).toEqual([4,0]);
    expect(second.phase).toBe('finished');
    expect(second.endReason).toBe('target');
    expect(second.winnerIds).toEqual([roster[0]!.id]);
  });
  it('gold usa saldo informado, paga 3:2 exato e não reinicia a próxima rodada',()=>{
    let s=start({scoring:'gold'},['A','9','K','8'],1);
    expect(s.players[0]!.gold).toBe(1030);expect(s.completedRounds).toBe(1);
    s=nextMatchRound(s,randomUUID(),orderedDeck(['10','9','8','8']));expect(s.players[0]!.gold).toBe(1010);
    expect(endMatch(s).players[0]!.gold).toBe(1030);
  });
  it('dobrar compra somente uma carta e liquida o dobro sem mutação parcial',()=>{
    const s=start({scoring:'gold',double:true},['5','10','6','7','K'],1);const copy=structuredClone(s);
    const done=moveMatch(s,roster[0]!.id,'double');expect(done.round.phase).toBe('finished');expect(done.round.players[0]!.hands[0]!.cards).toHaveLength(3);
    expect(done.players[0]!.gold).toBe(1040);expect(s).toEqual(copy);
    expect(()=>moveMatch(done,roster[0]!.id,'double')).toThrow('ROUND_NOT_PLAYING');
  });
  it('dividir cria duas mãos, cobra a segunda e não ocupa vaga adicional',()=>{
    let s=start({scoring:'gold',split:true,double:true},['8','10','8','7','2','3','K','9'],1);
    s=moveMatch(s,roster[0]!.id,'split');expect(s.players).toHaveLength(1);expect(s.round.players[0]!.hands).toHaveLength(2);expect(s.players[0]!.gold).toBe(960);
    expect(legalMoves(s,roster[0]!.id,0)).not.toContain('split');s=moveMatch(s,roster[0]!.id,'double');expect(s.round.currentHandIndex).toBe(1);
    s=moveMatch(s,roster[0]!.id,'hit');s=finish(s);expect(s.players[0]!.gold).toBe(1060);
  });
  it('ases divididos recebem só uma carta e 21 dividido não recebe bônus natural',()=>{
    const done=moveMatch(start({split:true,scoring:'gold'},['A','10','A','7','K','Q'],1),roster[0]!.id,'split');
    expect(done.round.phase).toBe('finished');expect(done.round.players[0]!.hands.every(h=>!h.natural&&h.cards.length===2)).toBe(true);expect(done.players[0]!.gold).toBe(1040);
  });
  it('não divide K+Q nem dobra após pedir e não permite ações desabilitadas',()=>{
    expect(()=>moveMatch(start({},['K','10','Q','7'],1),roster[0]!.id,'split')).toThrow('ILLEGAL_MOVE');
    let s=start({double:true,split:true},['2','10','3','7','4'],1);s=moveMatch(s,roster[0]!.id,'hit');expect(legalMoves(s,roster[0]!.id,0)).toEqual(['hit','stand']);
  });
  it('saldo insuficiente impede entrar, dobrar e dividir; sem reposição automática',()=>{
    const poor={...roster[0]!,gold:20};
    const s=createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'gold',double:true,split:true},[poor],randomUUID(),orderedDeck(['8','10','8','7']));
    expect(s.players[0]!.gold).toBe(0);expect(legalMoves(s,poor.id,0)).toEqual(['hit','stand']);
    const done=finish(s);expect(done.phase).toBe('finished');expect(done.endReason).toBe('insufficient-players');
    expect(()=>createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'gold'},[{...poor,gold:0}],randomUUID(),createDeck())).toThrow('INSUFFICIENT_GOLD');
  });
  it('eliminação por vidas só perde uma vida se todas as mãos perderem',()=>{
    let s=start({ending:'elimination',lives:1},['10','9','10','7','7','7']);s=finish(s);
    expect(s.players.map(p=>p.eliminated)).toEqual([false,true]);expect(s.phase).toBe('finished');expect(s.winnerIds).toEqual([roster[0]!.id]);
  });
  it('desistência perde valores e vidas e não readmite na mesma partida',()=>{
    let s=start({scoring:'gold'});s=withdrawMatch(s,roster[0]!.id);s=finish(s);
    expect(s.players[0]!.gold).toBe(980);expect(s.players[0]!.withdrawn).toBe(true);
    const next=nextMatchRound(s,randomUUID(),orderedDeck(['10','9','8','8']));expect(next.round.players.map(p=>p.id)).toEqual([roster[1]!.id]);
  });
  it('banca manual revela só na vez, segue 17 e não recebe segredos humanos',()=>{
    let s=start({dealer:'manual'},['10','9','8','7','2'],1);const before=publicMatchRound(s);
    expect(before.dealer.hiddenCount).toBe(1);expect(before.dealer.total).toBeNull();s=moveMatch(s,roster[0]!.id,'stand');
    expect(s.round.stage).toBe('dealer');expect(dealerMoves(s)).toEqual(['reveal']);expect(publicMatchRound(s).dealer.hiddenCount).toBe(1);
    expect(()=>moveDealer(s,'stand')).toThrow('ILLEGAL_MOVE');s=moveDealer(s,'reveal');expect(dealerMoves(s)).toEqual(['hit']);s=moveDealer(s,'hit');expect(dealerMoves(s)).toEqual(['stand']);s=moveDealer(s,'stand');expect(s.round.phase).toBe('finished');
    expect(JSON.stringify(publicMatchRound(s))).not.toContain('"total":18,"soft"');
  });
  it('expiração para mão ou conclui banca manual, sem virar cartas de adversários',()=>{
    let s=start({dealer:'manual'},['10','9','8','7','2'],1);s=expireMatchTurn(s);expect(s.round.stage).toBe('dealer');s=expireMatchTurn(s);expect(s.round.phase).toBe('finished');
  });
  it('esgotamento e encerramento manual reembolsam sem pontos nem rodada contada',()=>{
    const deck:Card[]=[{rank:'2',suit:'clubs'},{rank:'10',suit:'clubs'},{rank:'3',suit:'clubs'},{rank:'7',suit:'clubs'}];
    const s=createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'gold'},roster.slice(0,1),randomUUID(),deck);
    const cancelled=moveMatch(s,roster[0]!.id,'hit');expect(cancelled.round.cancelled).toMatch(/baralho/);expect(cancelled.players[0]!.gold).toBe(1000);expect(cancelled.completedRounds).toBe(0);
    const ended=endMatch(s);expect(ended.phase).toBe('finished');expect(ended.players[0]!.gold).toBe(1000);expect(ended.completedRounds).toBe(0);expect(s.players[0]!.gold).toBe(980);
  });
  it('visões de NPCs pertencem só ao controlador e não compartilham referências',()=>{
    const npc={...roster[2]!,kind:'npc' as const,controllerId:roster[0]!.id};
    const s=createMatch(randomUUID(),{...BASIC_CONFIG,scoring:'points'},[roster[0]!,roster[1]!,npc],randomUUID(),createDeck());
    const original=structuredClone(s);expect(controlledMatchHands(s,roster[0]!.id)).toHaveLength(2);expect(controlledMatchHands(s,roster[1]!.id)).toHaveLength(1);expect(controlledMatchHands(s,randomUUID())).toEqual([]);
    controlledMatchHands(s,roster[0]!.id)[0]!.hands[0]!.view.cards[0]!.rank='K';expect(s).toEqual(original);
    expect(publicMatchSchema.safeParse(publicMatch(s)).success).toBe(true);expect(publicRoundSchema.safeParse(publicMatchRound(s)).success).toBe(true);
  });
});

const combinations:MatchConfig[]=[];
for(const mode of ['bank','competitive'] as const) for(const scoring of ['free','points','gold'] as const) for(const dealer of ['automatic','manual'] as const) for(const ending of ['manual','rounds','elimination'] as const) {
  const config={...BASIC_CONFIG,mode,scoring,dealer,ending,double:true,split:true,rounds:1,lives:1};if(matchConfigSchema.safeParse(config).success) combinations.push(config);
}
describe('matriz das modalidades suportadas',()=>{
  it.each(combinations)('$mode / $scoring / $dealer / $ending termina e preserva cartas e privacidade',config=>{
    const s=finish(start(config));const all=[...s.round.deck,...s.round.dealer,...s.round.players.flatMap(p=>p.hands.flatMap(h=>h.cards))];
    expect(all).toHaveLength(52);expect(new Set(all.map(c=>`${c.rank}:${c.suit}`)).size).toBe(52);expect(s.players.every(p=>Number.isInteger(p.gold)&&p.gold>=0)).toBe(true);
    expect(publicRoundSchema.safeParse(publicMatchRound(s)).success).toBe(true);expect(publicMatchRound(s).players.every(p=>!('cards' in p)&&!('total' in p))).toBe(true);
  });
});
