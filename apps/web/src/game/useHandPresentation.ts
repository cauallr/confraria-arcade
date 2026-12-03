import {useEffect,useState,useSyncExternalStore} from 'react';
import {advancePresentation,HAND_TIMING,initialPresentation,reconcilePresentation} from './handPresentation.js';
import type {HandIntent} from './handPresentation.js';
const query='(prefers-reduced-motion: reduce)';
const subscribe=(notify:()=>void)=>{const media=matchMedia(query);media.addEventListener('change',notify);return()=>media.removeEventListener('change',notify);};
export function useReducedMotion(){return useSyncExternalStore(subscribe,()=>matchMedia(query).matches,()=>true);}
export function useHandPresentation(input:HandIntent){
  const reduced=useReducedMotion();const [stored,setStored]=useState(()=>initialPresentation(input.scope,input.target));
  const state=reconcilePresentation(stored,input);
  if(state!==stored)setStored(state);
  const {phase,scope,serial}=state;
  useEffect(()=>{if(phase==='ready')return;const duration=reduced&&phase!=='settling'?0:HAND_TIMING[phase];const timer=setTimeout(()=>setStored(current=>current.scope===scope&&current.serial===serial&&current.phase===phase?advancePresentation(current):current),duration);return()=>clearTimeout(timer);},[phase,scope,serial,reduced]);
  // Cosmetic phases never delay the actor, its authorized cards, or valid commands.
  return {...state,continue:()=>setStored(current=>({...current,phase:'ready',outgoing:null}))};
}
