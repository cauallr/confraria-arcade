import type { ControlledHand, PublicMatch, PublicRound } from '@confrade/shared';
import { score } from './cards.js';
import { dealerMoves, legalMoves } from './match-engine.js';
import type { MatchState } from './match-types.js';
import type { MatchHand } from './match-types.js';
function publicHands(state:MatchState,hands:MatchHand[],revealed:boolean,voluntary:boolean) {
  const visibility=state.config.cardVisibility;
  const revealBust=(hand:MatchHand)=>hand.status==='bust'&&(voluntary||state.config.bustVisibility==='always');
  if(!revealed&&visibility==='hidden'&&!hands.some(revealBust))return {};
  return {hands:hands.map(hand=>{
    const visible=revealed||revealBust(hand)||visibility==='open'?hand.cards
      :visibility==='first-two'?hand.cards.slice(0,2):visibility==='extra'?hand.cards.slice(2):[];
    const hiddenCount=hand.cards.length-visible.length;
    return {cards:visible.map(c=>({...c})),hiddenCount,...(visibility==='extra'&&hiddenCount?{hiddenFirst:true}:{}),total:hiddenCount?null:score(hand.cards).total,
      blackjack:hiddenCount||state.config.manualTwentyOne&&state.round.phase==='playing'?null:hand.natural,status:hand.status,result:hand.result};
  })};
}
export function publicMatch(state:MatchState, turnDeadline:number|null=null):PublicMatch {
  return { id:state.id,phase:state.phase,config:{...state.config},completedRounds:state.completedRounds,winnerIds:[...state.winnerIds],endReason:state.endReason,turnDeadline,players:state.players.map(p=>({id:p.id,nickname:p.nickname,kind:p.kind,gold:p.gold,initialGold:p.initialGold,points:p.points,lives:p.lives,eliminated:p.eliminated,withdrawn:p.withdrawn})) };
}
export function publicMatchRound(state:MatchState, shown:ReadonlySet<string>=new Set()):PublicRound {
  const r=state.round; const visible=r.dealerRevealed||r.phase==='finished'; const dealer=score(r.dealer);
  const revealed=r.phase==='finished'&&(state.config.revealAtEnd==='round'||state.config.revealAtEnd==='match'&&state.phase==='finished');
  return { id:r.id,number:r.number,revision:r.revision,turn:r.turn,phase:r.phase,currentPlayerId:r.currentPlayerId,currentHandIndex:r.currentHandIndex,stage:r.stage,cancelled:r.cancelled,dealerActions:dealerMoves(state),handsRevealed:revealed,
    players:r.players.map(p=>({ id:p.id,nickname:p.nickname,cardCount:p.hands.reduce((n,h)=>n+h.cards.length,0),status:p.hands.some(h=>h.status==='playing')?'playing':p.hands.every(h=>h.status==='withdrawn')?'withdrawn':p.hands.every(h=>h.status==='bust')?'bust':p.hands.some(h=>h.status==='blackjack')?'blackjack':'stood',result:p.hands.some(h=>h.result==='win')?'win':p.hands.some(h=>h.result==='push')?'push':p.hands.every(h=>h.result==='loss')?'loss':null,...publicHands(state,p.hands,revealed,shown.has(p.id)) })),
    dealer:{ cards:(visible?r.dealer:r.dealer.slice(0,1)).map(c=>({...c})),hiddenCount:visible?0:Math.max(0,r.dealer.length-1),total:visible&&r.dealer.length?dealer.total:null,blackjack:visible&&r.dealer.length?dealer.blackjack:null },
  };
}
export function controlledMatchHands(state:MatchState, viewerId:string):ControlledHand[] {
  return state.players.filter(p=>p.controllerId===viewerId&&!p.withdrawn).flatMap(p=>{
    const roundPlayer=state.round.players.find(r=>r.id===p.id); if(!roundPlayer) return [];
    return [{playerId:p.id,nickname:p.nickname,kind:p.kind,hands:roundPlayer.hands.map((h,index)=>({view:{...score(h.cards),blackjack:h.natural},status:h.status,result:h.result,stake:h.stake,moves:legalMoves(state,p.id,index)}))}];
  });
}
