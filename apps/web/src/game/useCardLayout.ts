import {useLayoutEffect,useRef} from 'react';
import type {RefObject} from 'react';
import {useReducedMotion} from './useHandPresentation.js';

/** FLIP only stores layout coordinates. Authoritative cards and commands never wait for it. */
export function useCardLayout(root:RefObject<HTMLElement|null>,scope:string,revision:number,enabled:boolean){
  const previous=useRef({scope:'',positions:new Map<string,{x:number;y:number}>()});const reduced=useReducedMotion();
  useLayoutEffect(()=>{
    const cards=Array.from(root.current?.querySelectorAll<HTMLElement>('.rune-hand-card')??[]);
    const positions=new Map(cards.map(card=>[card.dataset.cardId!,{x:card.offsetLeft,y:card.offsetTop}]));
    const animations:Animation[]=[];
    if(enabled&&!reduced&&previous.current.scope===scope){
      for(const card of cards){const old=previous.current.positions.get(card.dataset.cardId!);const now=positions.get(card.dataset.cardId!)!;if(!old||Math.abs(old.x-now.x)+Math.abs(old.y-now.y)<1)continue;
        const animation=card.animate([{translate:`${old.x-now.x}px ${old.y-now.y}px`},{translate:'0 0'}],{duration:260,easing:'cubic-bezier(.2,.7,.25,1)'});animations.push(animation);void animation.finished.catch(()=>{});
      }
    }
    previous.current={scope:enabled?scope:'',positions:enabled?positions:new Map()};return()=>animations.forEach(a=>a.cancel());
  },[root,scope,revision,enabled,reduced]);
}
