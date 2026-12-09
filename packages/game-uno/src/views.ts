import type {PrivateDiscardHand,PublicDiscardMatch} from '@confrade/shared';
import {currentHand,legalRune} from './rules.js';
import type {DiscardState} from './types.js';
export function publicDiscard(state:DiscardState):PublicDiscardMatch {
  const r=state.round;return {id:state.id,phase:state.phase,config:{...state.config},completedRounds:state.completedRounds,winnerIds:[...state.winnerIds],endReason:state.endReason,turnDeadline:null,players:state.players.map(p=>({id:p.id,nickname:p.nickname,kind:p.kind,points:p.points,withdrawn:p.withdrawn})),
    round:{id:r.id,number:r.number,revision:r.revision,turn:r.turn,phase:r.phase,events:structuredClone(r.events),tableCards:r.discardPile.slice(-6).map(c=>({...c})),currentPlayerId:r.phase==='playing'?currentHand(state).id:null,topCard:{...r.discardPile.at(-1)!},color:r.color,direction:r.direction,pendingDraw:r.pendingDraw,drawCount:r.drawPile.length,discardCount:r.discardPile.length,players:r.players.map(p=>({id:p.id,nickname:p.nickname,cardCount:p.cards.length,announced:p.announced,withdrawn:p.withdrawn})),winnerId:r.winnerId,pointsAwarded:r.pointsAwarded,lastEvent:r.lastEvent,cancelled:r.cancelled}};
}
export function privateDiscard(state:DiscardState,viewerId:string):PrivateDiscardHand[] {
  const r=state.round;return state.players.filter(p=>p.controllerId===viewerId&&!p.withdrawn).flatMap(p=>{
    const hand=r.players.find(h=>h.id===p.id);if(!hand) return [];
    const turn=state.phase==='active'&&r.phase==='playing'&&currentHand(state).id===p.id;
    const playableIds=turn?hand.cards.filter(c=>legalRune(state,hand,c)).map(c=>c.id):[];
    return [{playerId:p.id,nickname:p.nickname,kind:p.kind,cards:hand.cards.map(c=>({...c})),playableIds,canDraw:turn&&!r.hasDrawn&&(r.pendingDraw>0||state.config.voluntaryDraw||playableIds.length===0),canPass:turn&&r.hasDrawn&&r.pendingDraw===0,canAnnounce:turn&&hand.cards.length===2&&!hand.announced&&playableIds.length>0}];
  });
}
