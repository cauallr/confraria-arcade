import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {BASIC_CONFIG,publicRoundSchema} from '@confrade/shared';
import type {Card,MatchConfig} from '@confrade/shared';
import {createMatch,moveMatch,withdrawMatch,publicMatchRound,controlledMatchHands} from '@confrade/game-21';
import {orderedDeck} from '../fixtures/cards.js';

const roster=Array.from({length:3},(_,i)=>({id:randomUUID(),nickname:`Pessoa ${i}`,controllerId:'',kind:'human' as const,gold:100})).map(p=>({...p,controllerId:p.id}));
function create(ranks:Card['rank'][],config:Partial<MatchConfig>={},count=3){return createMatch(randomUUID(),{...BASIC_CONFIG,mode:'competitive',...config},roster.slice(0,count),randomUUID(),orderedDeck(ranks));}
function finish(state:ReturnType<typeof create>){let s=state;for(let i=0;i<10&&s.round.phase==='playing';i++)s=moveMatch(s,s.round.currentPlayerId!,'stand');return s;}

describe('21 entre jogadores por turnos',()=>{
  it('A compra, B compra, C para; volta para A e pula quem já parou',()=>{
    const initial=create(['2','3','4','2','3','4','5','2']);const [a,b,c]=roster.map(p=>p.id);
    let s=moveMatch(initial,a!,'hit');expect(s.round.currentPlayerId).toBe(b);expect(s.round.turn).toBe(2);expect(initial.round.players[0]!.hands[0]!.cards).toHaveLength(2);
    expect(()=>moveMatch(s,a!,'hit')).toThrow('NOT_YOUR_TURN');s=moveMatch(s,b!,'hit');expect(s.round.currentPlayerId).toBe(c);
    s=moveMatch(s,c!,'stand');expect(s.round.currentPlayerId).toBe(a);s=moveMatch(s,a!,'stand');expect(s.round.currentPlayerId).toBe(b);
    s=moveMatch(s,b!,'stand');expect(s.round.phase).toBe('finished');expect(s.round.dealer).toEqual([]);
  });
  it('atingir 21 fecha a mão, mas espera os outros concluírem',()=>{
    let s=create(['10','2','10','2','A','2'],{},2);s=moveMatch(s,roster[0]!.id,'hit');expect(s.round.phase).toBe('playing');expect(s.round.currentPlayerId).toBe(roster[1]!.id);
    s=moveMatch(s,roster[1]!.id,'hit');expect(s.round.currentPlayerId).toBe(roster[1]!.id);expect(s.round.turn).toBe(3);
    s=finish(s);expect(s.round.players.map(p=>p.hands[0]!.result)).toEqual(['win','loss']);
  });
  it('sair fora da vez não transfere a vez de outro participante',()=>{
    let s=create(['2','3','4','2','3','4','5']);s=moveMatch(s,roster[0]!.id,'hit');s=withdrawMatch(s,roster[2]!.id);expect(s.round.currentPlayerId).toBe(roster[1]!.id);
    s=withdrawMatch(s,roster[1]!.id);expect(s.round.currentPlayerId).toBe(roster[0]!.id);
  });
  it('dividir consome a ação; a segunda mão só joga após fechar a primeira',()=>{
    let s=create(['8','2','8','2','3','4','2'],{split:true},2);s=moveMatch(s,roster[0]!.id,'split');expect(s.round.currentPlayerId).toBe(roster[1]!.id);
    s=moveMatch(s,roster[1]!.id,'hit');expect(s.round.currentPlayerId).toBe(roster[0]!.id);expect(s.round.currentHandIndex).toBe(0);
    s=moveMatch(s,roster[0]!.id,'stand');expect(s.round.currentPlayerId).toBe(roster[1]!.id);s=moveMatch(s,roster[1]!.id,'stand');expect(s.round.currentHandIndex).toBe(1);expect(s.round.currentPlayerId).toBe(roster[0]!.id);
  });
  it('somente 21: sem 21 devolve gold das mãos válidas, mas quem estoura perde',()=>{
    let s=create(['10','9','10','8','5'],{victory:'exact-21',scoring:'gold'},2);s=moveMatch(s,roster[0]!.id,'hit');s=finish(s);
    expect(s.round.players.map(p=>p.hands[0]!.result)).toEqual(['loss','push']);expect(s.players.map(p=>p.gold)).toEqual([80,100]);
    expect(finish(create(['10','9','8','8'],{victory:'exact-21'},2)).round.players.map(p=>p.hands[0]!.result)).toEqual(['push','push']);
  });
  it('somente 21: dois totais 21 empatam mesmo com quantidades diferentes de cartas',()=>{
    let s=create(['A','10','K','5','6'],{victory:'exact-21'},2);s=moveMatch(s,roster[1]!.id,'hit');expect(s.round.players.map(p=>p.hands[0]!.result)).toEqual(['push','push']);
    const closest=finish(create(['10','9','8','8'],{victory:'closest'},2));expect(closest.round.players.map(p=>p.hands[0]!.result)).toEqual(['win','loss']);
  });
  it('cartas abertas só ampliam a projeção pública, nunca o controle das mãos',()=>{
    const hidden=create(['2','3','4','2','3','4']);expect(publicMatchRound(hidden).players.every(p=>p.hands===undefined)).toBe(true);
    const open=create(['2','3','4','2','3','4'],{cardVisibility:'open'});const view=publicMatchRound(open);expect(publicRoundSchema.safeParse(view).success).toBe(true);expect(view.players.map(p=>p.hands![0]!.total)).toEqual([4,6,8]);
    expect(controlledMatchHands(open,randomUUID())).toEqual([]);expect(controlledMatchHands(open,roster[0]!.id).map(h=>h.playerId)).toEqual([roster[0]!.id]);
    view.players[0]!.hands![0]!.cards.pop();expect(open.round.players[0]!.hands[0]!.cards).toHaveLength(2);
  });
});
