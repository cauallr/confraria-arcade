import {useLayoutEffect,useRef} from 'react';
import type {Room} from '@confrade/shared';
import type {SoundModel} from '../audio/useSoundEffects.js';
import {presentationEvents,presentationScope} from './presentationEvents.js';
import type {PresentationEvent} from './presentationEvents.js';
import {useReducedMotion} from './useHandPresentation.js';

type Point={x:number;y:number};
const glyphs={reverse:'↶',skip:'⊘',color:'✦',announce:'Ⅰ',bust:'✕',blackjack:'21',win:'✧',loss:'◇',push:'=',cancel:'—',withdraw:'↗',stand:'✓',pass:'→',gold:'◉',turn:'✦'};
/** One bounded, cancellable public-event queue. Its completion never authorizes a game action. */
export function TableMotion({room,viewerId,connected,sound}:{room:Room;viewerId:string|null;connected:boolean;sound:SoundModel}){
  const root=useRef<HTMLDivElement>(null);const before=useRef<Room|null>(null);const queue=useRef<PresentationEvent[]>([]);
  const seen=useRef(new Set<string>());const running=useRef(false);const active=useRef<PresentationEvent|null>(null);const animations=useRef(new Set<Animation>());const generation=useRef(0);const reduced=useReducedMotion();const soundRef=useRef(sound);const lastReduced=useRef(reduced);
  useLayoutEffect(()=>{soundRef.current=sound;},[sound]);
  useLayoutEffect(()=>{
    const clearHidden=()=>{if(!document.hidden)return;generation.current++;queue.current=[];running.current=false;active.current=null;if(root.current)root.current.dataset.phase='idle';for(const a of animations.current)a.cancel();animations.current.clear();};
    document.addEventListener('visibilitychange',clearHidden);return()=>document.removeEventListener('visibilitychange',clearHidden);
  },[]);
  useLayoutEffect(()=>()=>{generation.current++;queue.current=[];for(const a of animations.current)a.cancel();animations.current.clear();before.current=null;},[]);
  useLayoutEffect(()=>{
    const element=root.current;const field=element?.parentElement;if(!element||!field)return;
    const old=before.current;before.current=room;
    const fresh=!old||presentationScope(old)!==presentationScope(room);
    if(fresh||!connected||lastReduced.current!==reduced){generation.current++;queue.current=[];for(const a of animations.current)a.cancel();animations.current.clear();running.current=false;seen.current.clear();element.dataset.phase='idle';}
    lastReduced.current=reduced;if(!connected)return;
    const incoming=presentationEvents(old,room,viewerId).filter(e=>!seen.current.has(e.id));for(const e of incoming)seen.current.add(e.id);
    if(seen.current.size>256)seen.current=new Set([...seen.current].slice(-128));
    const owns=(id:string|null)=>!!id&&(id===viewerId||room.npcs.some(n=>n.id===id&&n.controllerId===viewerId));
    const cue=(event:PresentationEvent)=>{
      const s=soundRef.current;
      if(event.kind==='deal')s.play('deal');else if(event.kind==='shuffle')s.play('shuffle');
      else if(event.kind==='draw')s.play((event.count??1)>1?'penalty':'draw');
      else if(event.kind==='play')s.play('play');else if(event.kind==='reveal')s.play('reveal');else if(event.kind==='color'||event.kind==='gold')s.play(event.kind);
      else if(event.kind==='reverse'||event.kind==='skip'||event.kind==='announce'||event.kind==='withdraw'||event.kind==='stand'||event.kind==='pass')s.play(event.kind);
      else if(event.kind==='bust'||event.kind==='loss')s.play('loss');
      else if(event.kind==='blackjack'||event.kind==='win')s.play('win');
      else if(event.kind==='push')s.play('finish');
      else if(event.kind==='cancel')s.play('cancel');
      else if(event.kind==='turn'&&owns(event.playerId))s.play('turn');
    };
    const origin=()=>field.getBoundingClientRect();
    function point(target:Element|null,fallback:Point):Point {if(!target)return fallback;const r=target.getBoundingClientRect(),area=origin();return {x:r.left-area.left+r.width/2,y:r.top-area.top+r.height/2};}
    const center=()=>point(field!.querySelector('.rune-top,.dealer-cards'),{x:origin().width*.5,y:origin().height*.3});
    function seat(id:string|null){
      if(id==='dealer')return point(field!.querySelector('.dealer-cards'),center());
      const hand=field!.querySelector<HTMLElement>('[data-hand-player-id]');
      if(hand&&hand.dataset.handPlayerId===id)return point(hand,{x:origin().width*.5,y:origin().height*.75});
      if(id===viewerId)return point(field!.querySelector('[data-testid="viewer-seat"]'),{x:origin().width*.5,y:origin().height*.8});
      return point(field!.querySelector(`[data-testid="player-seat"][data-player-id="${id}"]`),center());
    }
    function animate(node:HTMLElement,frames:Keyframe[],options:KeyframeAnimationOptions){
      element!.append(node);const a=node.animate(frames,{fill:'both',...options});animations.current.add(a);
      return a.finished.catch(()=>{}).finally(()=>{animations.current.delete(a);node.remove();});
    }
    function fly(event:PresentationEvent,from:Point,to:Point,delay=0){
      const node=document.createElement('div');node.className='table-flight rune-flight';node.dataset.flightKind=event.kind==='reveal'?'draw':event.kind;node.dataset.playerId=event.playerId??'';node.setAttribute('aria-hidden','true');
      const card=event.card;
      if(card&&'value'in card){node.classList.add('flight-face','rune-'+(card.color??'wild'));const value=document.createElement('b');value.textContent=card.value==='reverse'?'↶':card.value==='skip'?'⊘':card.value==='wild'?'✦':card.value==='draw-two'?'+2':card.value==='wild-four'?'+4':card.value;node.append(value);}
      else if(card){node.classList.add('flight-face','flight-standard');node.textContent=card.rank+({hearts:'♥',diamonds:'♦',clubs:'♣',spades:'♠'}[card.suit]);}
      else{node.classList.add('flight-back');node.textContent='✦';}
      if(card&&'value'in card&&card.color===null&&event.color){node.classList.add('wild-flight');node.style.setProperty('--chosen-rune-color',({ember:'#c84835',tide:'#248bb3',moss:'#42864e',amethyst:'#8857bd'} as Record<string,string>)[event.color]??'#bc8b5c');node.dataset.chosenColor=event.color;}
      const duration=(event.kind==='play'?950:event.kind==='deal'?440:620)*(queue.current.length>6?.7:1);
      return animate(node,[{transform:`translate(${from.x}px,${from.y}px) translate(-50%,-50%) rotate(-13deg) scale(.72)`,opacity:.5},{offset:.5,transform:`translate(${(from.x+to.x)/2}px,${(from.y+to.y)/2-38}px) translate(-50%,-50%) rotate(8deg) scale(1.05)`,opacity:1},{transform:`translate(${to.x}px,${to.y}px) translate(-50%,-50%) rotate(0deg) scale(${event.kind==='play'?1:.65})`,opacity:event.kind==='play'?1:0}],{duration,delay,easing:'cubic-bezier(.22,.65,.3,1)'});
    }
    function seal(event:PresentationEvent){
      const node=document.createElement('div');node.className='table-spell spell-'+event.kind;node.dataset.effect=event.kind;node.dataset.playerId=event.playerId??'';node.setAttribute('aria-hidden','true');
      const icon=document.createElement('b');icon.textContent=event.kind==='announce'?'ÚLTIMA CARTA!':event.kind==='gold'?(event.amount!>0?'+':'')+event.amount+' ◉':glyphs[event.kind as keyof typeof glyphs]??'✦';
      const label=document.createElement('span');label.textContent=event.label;node.append(icon,label);
      if(['win','blackjack','color','announce'].includes(event.kind))for(let i=0;i<6;i++){const spark=document.createElement('i');spark.className='spell-particle';spark.style.setProperty('--spark',String(i));spark.textContent='✧';node.append(spark);}
      const at=event.kind==='reverse'||event.kind==='color'?center():seat(event.playerId);node.style.left=(event.kind==='announce'?Math.max(Math.min(150,origin().width/2),Math.min(at.x,origin().width-150)):at.x)+'px';node.style.top=(event.kind==='announce'?Math.max(70,Math.min(at.y,origin().height-90)):at.y)+'px';if(event.color)node.dataset.color=event.color;
      return animate(node,reduced?[{opacity:1,transform:'translate(-50%,-50%)'},{opacity:1,transform:'translate(-50%,-50%)'}]:[{opacity:0,transform:'translate(-50%,-50%) scale(.6) rotate(-10deg)'},{offset:.22,opacity:1,transform:'translate(-50%,-50%) scale(1.08) rotate(0deg)'},{offset:.7,opacity:1,transform:'translate(-50%,-65%) scale(1)'},{opacity:0,transform:'translate(-50%,-95%) scale(1.1)'}],{duration:(event.kind==='announce'?2600:event.kind==='turn'?650:950)*(queue.current.length>6?.7:1),easing:'cubic-bezier(.2,.7,.25,1)'});
    }
    if(reduced||document.hidden){queue.current=[];running.current=false;element.dataset.phase='idle';if(!document.hidden){incoming.filter(e=>e.kind!=='shuffle').slice(0,4).forEach(cue);incoming.filter(e=>e.kind==='announce').forEach(e=>{void seal(e);});}return;}
    // A live turn is never queued behind decorative dealing or another player's long effect.
    for(const event of incoming.filter(e=>e.kind==='turn'||e.kind==='announce')){cue(event);void seal(event);}
    if(incoming.some(e=>!['deal','shuffle','turn'].includes(e.kind))&&['deal','shuffle'].includes(active.current?.kind??'')){
      queue.current=queue.current.filter(e=>!['deal','shuffle'].includes(e.kind));for(const a of animations.current)a.cancel();
    }
    queue.current.push(...incoming.filter(e=>e.kind!=='turn'&&e.kind!=='announce'));if(queue.current.length>24)queue.current=queue.current.slice(-12);
    if(running.current)return;running.current=true;const token=generation.current;
    const pump=async()=>{
      try{while(token===generation.current&&queue.current.length){
        const event=queue.current.shift()!;active.current=event;element.dataset.phase=event.kind;
        const deck=point(field!.querySelector('.rune-deck,.card-shoe'),{x:origin().width*.72,y:origin().height*.28});
        if(event.kind==='shuffle'){cue(event);
          const node=document.createElement('div');node.className='table-shuffle';node.setAttribute('aria-hidden','true');node.style.left=deck.x+'px';node.style.top=deck.y+'px';node.textContent='✦';
          await animate(node,[{transform:'rotate(-12deg) translateX(-8px)'},{transform:'rotate(12deg) translateX(8px)'},{transform:'rotate(-8deg) translateX(0)'}],{duration:280,iterations:2});
        }else if(event.kind==='deal'){
          cue(event);const targets=event.targets??[];const step=Math.min(90,1800/Math.max(1,targets.length));await Promise.all(targets.map((id,i)=>fly({...event,playerId:id},deck,seat(id),i*step)));
        }else if(event.kind==='draw'||event.kind==='play'||event.kind==='reveal'){
          const count=Math.min(event.count??1,8);await Promise.all(Array.from({length:count},(_,i)=>fly(event,event.kind==='play'?seat(event.playerId):deck,event.kind==='play'?center():seat(event.playerId),i*45)));if(token===generation.current)cue(event);
        }else{cue(event);await seal(event);}
      }}finally{if(token===generation.current){running.current=false;active.current=null;element.dataset.phase='idle';}}
    };
    void pump();
  },[room,viewerId,connected,reduced]);
  return <div className={`table-motion-layer rune-motion-layer ${reduced?'motion-reduced':''}`} data-testid="table-motion" data-phase="idle" aria-hidden="true" ref={root}/>;
}
