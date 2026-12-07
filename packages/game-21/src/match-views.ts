import type { ControlledHand, PublicMatch, PublicRound } from '@confrade/shared';
import { score } from './cards.js';
import { dealerMoves, legalMoves } from './match-engine.js';
import type { MatchState } from './match-types.js';
export function publicMatch(state:MatchState, turnDeadline:number|null=null):PublicMatch {
  return { id:state.id,phase:state.phase,config:{...state.config},completedRounds:state.completedRounds,winnerIds:[...state.winnerIds],endReason:state.endReason,turnDeadline,players:state.players.map(p=>({id:p.id,nickname:p.nickname,kind:p.kind,gold:p.gold,initialGold:p.initialGold,points:p.points,lives:p.lives,eliminated:p.eliminated,withdrawn:p.withdrawn})) };
}
export function publicMatchRound(state:MatchState):PublicRound {
  const r=state.round; const visible=r.dealerRevealed||r.phase==='finished'; const dealer=score(r.dealer);
  return { id:r.id,number:r.number,revision:r.revision,turn:r.turn,phase:r.phase,currentPlayerId:r.currentPlayerId,currentHandIndex:r.currentHandIndex,stage:r.stage,cancelled:r.cancelled,dealerActions:dealerMoves(state),
    players:r.players.map(p=>({ id:p.id,nickname:p.nickname,cardCount:p.hands.reduce((n,h)=>n+h.cards.length,0),status:p.hands.some(h=>h.status==='playing')?'playing':p.hands.every(h=>h.status==='withdrawn')?'withdrawn':p.hands.every(h=>h.status==='bust')?'bust':p.hands.some(h=>h.status==='blackjack')?'blackjack':'stood',result:p.hands.some(h=>h.result==='win')?'win':p.hands.some(h=>h.result==='push')?'push':p.hands.every(h=>h.result==='loss')?'loss':null,...(state.config.cardVisibility==='open'?{hands:p.hands.map(h=>({cards:h.cards.map(c=>({...c})),total:score(h.cards).total,blackjack:h.natural,status:h.status,result:h.result}))}:{}) })),
    dealer:{ cards:(visible?r.dealer:r.dealer.slice(0,1)).map(c=>({...c})),hiddenCount:visible?0:Math.max(0,r.dealer.length-1),total:visible&&r.dealer.length?dealer.total:null,blackjack:visible&&r.dealer.length?dealer.blackjack:null },
  };
}
export function controlledMatchHands(state:MatchState, viewerId:string):ControlledHand[] {
  return state.players.filter(p=>p.controllerId===viewerId&&!p.withdrawn).flatMap(p=>{
    const roundPlayer=state.round.players.find(r=>r.id===p.id); if(!roundPlayer) return [];
    return [{playerId:p.id,nickname:p.nickname,kind:p.kind,hands:roundPlayer.hands.map((h,index)=>({view:{...score(h.cards),blackjack:h.natural},status:h.status,result:h.result,stake:h.stake,moves:legalMoves(state,p.id,index)}))}];
  });
}
