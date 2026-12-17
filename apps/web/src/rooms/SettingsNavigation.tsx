import {useEffect,useRef,useState} from 'react';
import './settings-panel.css';

const sections = [
  ['lobby-select-game','Jogo'],
  ['lobby-game-rules','Regras'],
  ['lobby-seats','Mesa e apostas'],
  ['lobby-balances','Saldos'],
] as const;

export function SettingsNavigation({visible}:{visible:boolean}) {
  const nav=useRef<HTMLElement>(null);
  const [current,setCurrent]=useState(0);
  useEffect(()=>{
    if(!visible)return;
    let frame=0;
    function update(){
      frame=0;
      const line=(nav.current?.getBoundingClientRect().bottom??0)+30;
      let active=0;
      sections.forEach(([id],index)=>{
        const section=document.getElementById(id);
        if(section&&section.getBoundingClientRect().top<=line)active=index;
      });
      if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2)active=sections.length-1;
      setCurrent(active);
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(update);}
    schedule();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    const observer=new ResizeObserver(schedule);
    if(nav.current?.parentElement)observer.observe(nav.current.parentElement);
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
    };
  },[visible]);
  return <nav ref={nav} className="lobby-settings-nav" aria-label="Seções de Jogo e regras">
    {sections.map(([id,label],index)=><button key={id} type="button" aria-controls={id}
      aria-current={index===current?'location':undefined}
      onClick={()=>{
        const target=document.getElementById(id);
        target?.focus({preventScroll:true});
        target?.scrollIntoView({block:'start'});
      }}>
      <span aria-hidden="true">0{index+1}</span>{label}
    </button>)}
  </nav>;
}
