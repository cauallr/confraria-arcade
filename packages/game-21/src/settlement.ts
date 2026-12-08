import type { HandResult } from '@confrade/shared';
import { score } from './cards.js';
import type { MatchHand, MatchState } from './match-types.js';

export function eligible(state:MatchState) { return state.players.filter(p=>!p.withdrawn && !p.eliminated && (state.config.scoring!=='gold'||p.gold>=state.config.stake)); }
export function closeMatch(state:MatchState, reason:string) {
  state.phase='finished'; state.endReason=reason;
  const candidates=reason==='elimination'||reason==='target' ? state.players.filter(p=>!p.eliminated&&!p.withdrawn) : state.players;
  const value=(p:MatchState['players'][number])=>state.config.scoring==='gold'?p.gold:p.points;
  const highest=Math.max(...candidates.map(value));
  state.winnerIds=state.config.scoring==='free'?[]:candidates.filter(p=>value(p)===highest).map(p=>p.id);
}
export function checkEnd(state:MatchState) {
  const available=eligible(state);
  if(state.config.ending==='rounds' && state.completedRounds>=state.config.rounds) closeMatch(state,'rounds');
  else if(state.config.ending==='target' && state.players.some(p=>!p.withdrawn&&p.points>=state.config.targetPoints)) closeMatch(state,'target');
  else if(state.config.ending==='elimination' && available.length<=(state.players.length>1?1:0)) closeMatch(state,'elimination');
  else if(available.length<(state.config.mode==='competitive'?2:1)) closeMatch(state,'insufficient-players');
}
function valid(hand:MatchHand) { return hand.status!=='withdrawn' && score(hand.cards).total<=21; }
function rank(hand:MatchHand) { return valid(hand)?hand.natural?22:score(hand.cards).total:-1; }
export function settle(state:MatchState) {
  const round=state.round;
  const all=round.players.flatMap(p=>p.hands);
  const exact=state.config.mode==='competitive'&&state.config.victory==='exact-21';
  const value=(hand:MatchHand)=>exact?(valid(hand)&&score(hand.cards).total===21?21:-1):rank(hand);
  const best=Math.max(...all.map(value));
  const leaders=round.players.filter(p=>p.hands.some(h=>value(h)===best&&best>=0)).length;
  const dealer=score(round.dealer);
  for(const player of round.players) {
    const account=state.players.find(p=>p.id===player.id)!;
    for(const hand of player.hands) {
      const total=score(hand.cards).total;
      let result:HandResult;
      if(!valid(hand)) result='loss';
      else if(state.config.mode==='competitive') result=exact&&best<0?'push':value(hand)===best?leaders>1?'push':'win':'loss';
      else result=dealer.blackjack?hand.natural?'push':'loss':hand.natural||dealer.total>21||total>dealer.total?'win':total===dealer.total?'push':'loss';
      hand.result=result;
      if(state.config.scoring==='gold') account.gold+=result==='push'?hand.stake:result==='win'?hand.stake+hand.stake*(hand.natural?1.5:1):0;
      if(state.config.scoring==='points') account.points+=(result==='push'?state.config.tiePoints:result==='win'?hand.natural?state.config.blackjackPoints:state.config.winPoints:0)*hand.multiplier;
    }
    if(state.config.ending==='elimination'&&state.config.scoring==='points'&&player.hands.every(h=>h.result==='loss')) account.lives=Math.max(0,account.lives-1);
    account.eliminated=account.eliminated||(state.config.ending==='elimination'&&(state.config.scoring==='gold'?account.gold<state.config.stake:account.lives===0));
  }
  round.phase='finished'; round.currentPlayerId=null; round.dealerRevealed=true;
  state.completedRounds+=1; checkEnd(state);
}
export function cancelRound(state:MatchState, reason:string) {
  if(state.round.phase==='finished') return;
  for(const player of state.round.players) {
    const account=state.players.find(p=>p.id===player.id)!;
    if(state.config.scoring==='gold') account.gold+=player.hands.reduce((sum,h)=>sum+h.stake,0);
    for(const hand of player.hands) { hand.status='stood'; hand.result=null; }
  }
  state.round.phase='finished'; state.round.currentPlayerId=null; state.round.cancelled=reason; state.round.revision+=1;
}
