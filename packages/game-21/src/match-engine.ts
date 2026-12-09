import type { Card, MatchConfig } from '@confrade/shared';
import { matchConfigSchema } from '@confrade/shared';
import { score } from './cards.js';
import { MatchError } from './match-types.js';
import type { MatchHand, MatchMove, MatchRoster, MatchState } from './match-types.js';
import { cancelRound, checkEnd, closeMatch, eligible, settle } from './settlement.js';

class EmptyDeck extends Error {}
function draw(state:MatchState):Card { const card=state.round.deck.shift(); if(!card) throw new EmptyDeck(); return card; }
function newHand(stake:number):MatchHand { return { cards:[],status:'playing',result:null,stake,multiplier:1,natural:false,splitAces:false }; }
function contender(state:MatchState) { return state.round.players.some(p=>p.hands.some(h=>!['bust','withdrawn'].includes(h.status))); }
function autoBank(state:MatchState) {
  state.round.dealerRevealed=true;
  if(contender(state)) while(score(state.round.dealer).total<17) state.round.dealer.push(draw(state));
  settle(state);
}
function advance(state:MatchState,afterPlayerId?:string) {
  const players=state.round.players;
  const after=afterPlayerId?players.findIndex(p=>p.id===afterPlayerId):-1;
  const playing=(p:typeof players[number])=>p.hands.some(h=>h.status==='playing');
  let next=players.slice(after+1).find(playing);
  const first=players.find(playing);
  if(!next&&first) {
    if(state.config.mode==='bank'&&(!state.round.dealerRevealed||score(state.round.dealer).total<17)) {
      state.round.stage='dealer';state.round.currentPlayerId=null;state.round.currentHandIndex=0;
      if(state.config.dealer==='manual')return;
      state.round.dealerRevealed=true;
      if(score(state.round.dealer).total<17)state.round.dealer.push(draw(state));
      state.round.turn+=1;
    }
    next=first;
  }
  state.round.currentPlayerId=next?.id??null;
  state.round.currentHandIndex=next?.hands.findIndex(h=>h.status==='playing')??0;
  if(next) {state.round.stage='players';return;}
  if(state.config.mode==='competitive'||state.round.dealerRevealed&&score(state.round.dealer).total>=17) settle(state);
  else if(state.config.dealer==='automatic') autoBank(state);
  else state.round.stage='dealer';
}
function transaction(state:MatchState, operation:(next:MatchState)=>void):MatchState {
  const next=structuredClone(state);
  try { operation(next); return next; }
  catch(error) {
    if(!(error instanceof EmptyDeck)) throw error;
    const cancelled=structuredClone(state); cancelRound(cancelled,'O baralho acabou. Rodada cancelada e valores devolvidos.'); return cancelled;
  }
}
function initialize(state:MatchState, id:string, deck:readonly Card[]) {
  const roster=eligible(state);
  if(roster.length<(state.config.mode==='competitive'?2:1)||roster.length>10) throw new MatchError('INVALID_ROSTER');
  state.round={ id,number:(state.round?.number??0)+1,revision:1,turn:1,phase:'playing',stage:'players',currentPlayerId:null,currentHandIndex:0,players:roster.map(p=>({id:p.id,nickname:p.nickname,hands:[newHand(state.config.scoring==='gold'?state.config.stake:0)]})),deck:deck.map(c=>({...c})),dealer:[],dealerRevealed:false,cancelled:null };
  for(const p of roster) if(state.config.scoring==='gold') p.gold-=state.config.stake;
  try {
    for(let deal=0;deal<2;deal++) { for(const p of state.round.players) p.hands[0]!.cards.push(draw(state)); if(state.config.mode==='bank') state.round.dealer.push(draw(state)); }
    for(const p of state.round.players) { const hand=p.hands[0]!; hand.natural=score(hand.cards).blackjack; if(hand.natural&&!state.config.manualTwentyOne) hand.status='blackjack'; }
    if(!state.config.manualTwentyOne&&state.config.mode==='bank'&&score(state.round.dealer).blackjack) settle(state); else advance(state);
  } catch(error) { if(!(error instanceof EmptyDeck)) throw error; cancelRound(state,'O baralho acabou. Rodada cancelada e valores devolvidos.'); }
}
export function createMatch(id:string, config:MatchConfig, roster:readonly MatchRoster[], roundId:string, deck:readonly Card[]):MatchState {
  if(roster.length<(config.mode==='competitive'?2:1)||roster.length>10||new Set(roster.map(p=>p.id)).size!==roster.length) throw new MatchError('INVALID_ROSTER');
  if(config.scoring==='gold'&&roster.some(p=>p.gold<config.stake)) throw new MatchError('INSUFFICIENT_GOLD');
  const state={ id,phase:'active',config:matchConfigSchema.parse(config),players:roster.map(p=>({...p,initialGold:p.gold,points:0,lives:config.lives,eliminated:false,withdrawn:false})),completedRounds:0,winnerIds:[],endReason:null } as unknown as MatchState;
  initialize(state,roundId,deck); return state;
}
export function nextMatchRound(state:MatchState, roundId:string, deck:readonly Card[], entrants:readonly MatchRoster[]=[]):MatchState {
  if(state.phase!=='active') throw new MatchError('MATCH_FINISHED');
  if(state.round.phase!=='finished') throw new MatchError('ILLEGAL_MOVE');
  const next=structuredClone(state);
  for(const entrant of entrants) {
    next.players=next.players.filter(player=>player.id!==entrant.id);
    next.players.push({...entrant,initialGold:entrant.gold,points:0,lives:next.config.lives,eliminated:false,withdrawn:false});
  }
  checkEnd(next);
  if(next.phase==='active') initialize(next,roundId,deck);
  return next;
}
export function legalMoves(state:MatchState, playerId:string, handIndex:number):MatchMove[] {
  const round=state.round; const player=round.players.find(p=>p.id===playerId); const hand=player?.hands[handIndex];
  if(state.phase!=='active'||round.phase!=='playing'||round.stage!=='players'||round.currentPlayerId!==playerId||round.currentHandIndex!==handIndex||hand?.status!=='playing') return [];
  const account=state.players.find(p=>p.id===playerId)!;
  const funded=state.config.scoring!=='gold'||account.gold>=hand.stake;
  if(state.config.manualTwentyOne&&score(hand.cards).total===21) return ['stand'];
  const moves:MatchMove[]=['hit','stand'];
  if(hand.cards.length===2&&funded&&!hand.splitAces) {
    if(state.config.double) moves.push('double');
    if(state.config.split&&player!.hands.length===1&&hand.cards[0]!.rank===hand.cards[1]!.rank) moves.push('split');
  }
  return moves;
}
export function moveMatch(state:MatchState, playerId:string, move:MatchMove):MatchState {
  if(state.round.phase!=='playing') throw new MatchError('ROUND_NOT_PLAYING');
  if(!state.round.players.some(p=>p.id===playerId)) throw new MatchError('NOT_A_PLAYER');
  if(state.round.currentPlayerId!==playerId) throw new MatchError('NOT_YOUR_TURN');
  if(!legalMoves(state,playerId,state.round.currentHandIndex).includes(move)) throw new MatchError('ILLEGAL_MOVE');
  return transaction(state,next=>{
    const player=next.round.players.find(p=>p.id===playerId)!; const account=next.players.find(p=>p.id===playerId)!;
    const hand=player.hands[next.round.currentHandIndex]!;
    if(move==='stand') hand.status='stood';
    else if(move==='split') {
      if(next.config.scoring==='gold') account.gold-=hand.stake;
      const second=newHand(hand.stake); second.cards=[hand.cards.pop()!]; hand.natural=false;
      player.hands.push(second); hand.cards.push(draw(next)); second.cards.push(draw(next));
      if(hand.cards[0]!.rank==='A') { hand.splitAces=true; second.splitAces=true; hand.status='stood'; second.status='stood'; }
      else for(const h of player.hands) if(!next.config.manualTwentyOne&&score(h.cards).total===21) h.status='stood';
    } else {
      if(move==='double') { if(next.config.scoring==='gold') account.gold-=hand.stake; hand.stake*=2; hand.multiplier=2; }
      hand.cards.push(draw(next)); const total=score(hand.cards).total;
      if(total>21) hand.status='bust'; else if(total===21&&!next.config.manualTwentyOne||move==='double') hand.status='stood';
    }
    next.round.revision+=1; next.round.turn+=1; advance(next,playerId);
  });
}
export function withdrawMatch(state:MatchState, playerId:string):MatchState {
  const next=structuredClone(state); const account=next.players.find(p=>p.id===playerId);
  if(!account||account.withdrawn) return next;
  account.withdrawn=true;
  if(next.round.phase==='playing') {
    const player=next.round.players.find(p=>p.id===playerId);
    player?.hands.forEach(h=>{ h.status='withdrawn'; }); next.round.revision+=1;
    return transaction(next,n=>{ if(n.round.stage==='players'&&n.round.currentPlayerId===playerId) {n.round.turn+=1;advance(n,playerId);} });
  }
  checkEnd(next); return next;
}
export function dealerMoves(state:MatchState):('reveal'|'hit'|'stand')[] {
  if(state.round.phase!=='playing'||state.round.stage!=='dealer') return [];
  if(!state.round.dealerRevealed) return ['reveal'];
  return !contender(state)||score(state.round.dealer).total>=17?['stand']:['hit'];
}
export function moveDealer(state:MatchState, move:'reveal'|'hit'|'stand'):MatchState {
  if(!dealerMoves(state).includes(move)) throw new MatchError('ILLEGAL_MOVE');
  return transaction(state,next=>{
    if(move==='reveal') next.round.dealerRevealed=true;
    else {
      if(move==='hit')next.round.dealer.push(draw(next));
      next.round.turn+=1;
      if(next.round.players.some(p=>p.hands.some(h=>h.status==='playing')))advance(next);
      else if(move==='stand')settle(next);
    }
    next.round.revision+=1;
  });
}
export function expireMatchTurn(state:MatchState):MatchState {
  if(state.round.phase!=='playing') return state;
  if(state.round.stage==='dealer') return transaction(state,next=>{
    if(next.round.players.some(p=>p.hands.some(h=>h.status==='playing'))) {
      next.round.dealerRevealed=true;if(score(next.round.dealer).total<17)next.round.dealer.push(draw(next));next.round.turn+=1;advance(next);
    }else autoBank(next);
    next.round.revision+=1;
  });
  return moveMatch(state,state.round.currentPlayerId!,'stand');
}
export function endMatch(state:MatchState):MatchState {
  const next=structuredClone(state); cancelRound(next,'Rodada cancelada pelo anfitrião. Valores devolvidos.'); closeMatch(next,'manual'); return next;
}
