export type HandPhase='ready'|'settling'|'moving'|'arriving';
export const HAND_TIMING={settling:2200,moving:850,arriving:300} as const;
export interface HandPresentation {scope:string;displayed:string|null;requested:string|null;phase:HandPhase;serial:number;outgoing:string|null}
export interface HandIntent {scope:string;target:string|null;allowed:readonly string[];enabled:boolean;automatic:boolean;keepCurrent:boolean}
export function initialPresentation(scope:string,target:string|null):HandPresentation{return {scope,displayed:target,requested:target,phase:'ready',serial:0,outgoing:null};}
/** Stores identities only. Private cards always come from the latest authorized projection. */
export function reconcilePresentation(previous:HandPresentation,input:HandIntent):HandPresentation {
  let target=input.enabled&&input.target&&input.allowed.includes(input.target)?input.target:null;
  const valid=previous.displayed!==null&&input.allowed.includes(previous.displayed);
  if(input.keepCurrent&&input.automatic&&valid&&input.enabled&&previous.scope===input.scope)target=previous.displayed;
  if(!input.enabled||previous.scope!==input.scope||!valid){
    if(previous.scope===input.scope&&previous.displayed===target&&previous.phase==='ready')return previous;
    return {...initialPresentation(input.scope,target),serial:previous.serial+1};
  }
  if(target===previous.requested)return previous.outgoing&&!input.allowed.includes(previous.outgoing)?{...previous,outgoing:null}:previous;
  if(!target||target===previous.displayed)return {...initialPresentation(input.scope,target),serial:previous.serial+1};
  return {...previous,displayed:target,requested:target,outgoing:previous.displayed,phase:'moving',serial:previous.serial+1};
}
export function advancePresentation(state:HandPresentation):HandPresentation {
  if(state.phase==='moving')return {...state,phase:'settling'};
  return state.phase!=='ready'?{...state,phase:'ready',outgoing:null}:state;
}
