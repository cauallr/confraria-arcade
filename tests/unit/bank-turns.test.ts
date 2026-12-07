import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {BASIC_CONFIG} from '@confrade/shared';
import type {Card} from '@confrade/shared';
import {act,createRound,getPublicState,createMatch,moveMatch,publicMatchRound,moveDealer,expireMatchTurn,withdrawMatch} from '@confrade/game-21';
import {orderedDeck} from '../fixtures/cards.js';
const players=Array.from({length:2},(_,i)=>({id:randomUUID(),nickname:'Pessoa '+i,kind:'human' as const,controllerId:'',gold:100})).map(p=>({...p,controllerId:p.id}));
function start(ranks:Card['rank'][],count=1,manual=false){return createMatch(randomUUID(),{...BASIC_CONFIG,dealer:manual?'manual':'automatic'},players.slice(0,count),randomUUID(),orderedDeck(ranks));}

describe('alternância entre jogadores e banca',()=>{
  it.each(['simples','personalizado'] as const)('%s: cada compra do jogador recebe só uma resposta da banca e devolve a vez',kind=>{
    const deck=orderedDeck(['2','2','3','3','2','4','3','5','2','3','4']);
    let basic=createRound({id:randomUUID(),number:1,deck},players.slice(0,1));let match=start(['2','2','3','3','2','4','3','5','2','3','4']);
    for(const [index,total] of [9,14,17,17].entries()){
      if(kind==='simples')basic=act(basic,players[0]!.id,'hit');else match=moveMatch(match,players[0]!.id,'hit');
      const view=kind==='simples'?getPublicState(basic):publicMatchRound(match);
      expect(view.phase).toBe('playing');expect(view.currentPlayerId).toBe(players[0]!.id);expect(view.dealer.total).toBe(total);expect(view.dealer.cards).toHaveLength(Math.min(index+3,5));expect(view.dealer.hiddenCount).toBe(0);
    }
    const done=kind==='simples'?getPublicState(act(basic,players[0]!.id,'stand')):publicMatchRound(moveMatch(match,players[0]!.id,'stand'));expect(done.phase).toBe('finished');expect(done.players[0]!.result).toBe('loss');
  });
  it('percorre os jogadores uma ação por vez antes da resposta da banca',()=>{
    let s=start(['2','3','2','3','4','3','2','2','4'],2);s=moveMatch(s,players[0]!.id,'hit');expect(s.round.currentPlayerId).toBe(players[1]!.id);expect(s.round.dealerRevealed).toBe(false);
    s=moveMatch(s,players[1]!.id,'hit');expect(s.round.currentPlayerId).toBe(players[0]!.id);expect(publicMatchRound(s).dealer.total).toBe(9);
    const turn=s.round.turn;const next=withdrawMatch(s,players[1]!.id);expect(next.round.currentPlayerId).toBe(players[0]!.id);expect(next.round.turn).toBe(turn);
  });
  it('banca manual revela na própria vez, compra uma carta e devolve aos jogadores',()=>{
    let s=start(['2','2','3','3','2','4','3','5'],1,true);s=moveMatch(s,players[0]!.id,'hit');expect(s.round.stage).toBe('dealer');expect(publicMatchRound(s).dealer.hiddenCount).toBe(1);
    expect(()=>moveMatch(s,players[0]!.id,'hit')).toThrow('NOT_YOUR_TURN');s=moveDealer(s,'reveal');s=moveDealer(s,'hit');expect(s.round.stage).toBe('players');expect(s.round.currentPlayerId).toBe(players[0]!.id);expect(publicMatchRound(s).dealer.total).toBe(9);
    s=moveMatch(s,players[0]!.id,'hit');s=expireMatchTurn(s);expect(s.round.stage).toBe('players');expect(s.round.currentPlayerId).toBe(players[0]!.id);expect(publicMatchRound(s).dealer.total).toBe(14);
  });
  it('banca que estoura sai da sequência enquanto o jogador termina sua mão',()=>{
    let s=start(['2','10','3','6','2','10']);s=moveMatch(s,players[0]!.id,'hit');expect(publicMatchRound(s).dealer.total).toBe(26);expect(s.round.phase).toBe('playing');s=moveMatch(s,players[0]!.id,'stand');expect(s.round.players[0]!.hands[0]!.result).toBe('win');
  });
  it('banca para em soft 17 e não recebe mais cartas nas voltas seguintes',()=>{
    let s=start(['2','A','3','6','2','3']);s=moveMatch(s,players[0]!.id,'hit');s=moveMatch(s,players[0]!.id,'hit');expect(publicMatchRound(s).dealer.total).toBe(17);expect(s.round.dealer).toHaveLength(2);expect(s.round.currentPlayerId).toBe(players[0]!.id);
  });
});
