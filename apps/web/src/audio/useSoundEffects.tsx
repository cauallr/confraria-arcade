import {useCallback,useEffect,useRef,useState} from 'react';
import type {Room} from '@confrade/shared';
import {soundEvents} from './soundEvents.js';
import type {SoundCue} from './soundEvents.js';

const key='confrade.effects.v1';
function saved() {
  try {const p=JSON.parse(localStorage.getItem(key)??'null') as {enabled?:unknown;volume?:unknown}|null;return {enabled:p?.enabled!==false,volume:typeof p?.volume==='number'&&Number.isFinite(p.volume)?Math.max(0,Math.min(1,p.volume)):.45};}
  catch{return {enabled:true,volume:.45};}
}
const notes:Record<SoundCue,number[]>={deal:[380,460,540],draw:[450],play:[600],stand:[220,300],pass:[280],announce:[660,880,1320],reverse:[700,420,700],skip:[720,360],penalty:[220,180],withdraw:[330,165],win:[523,659,784,1047],loss:[392,330,262],finish:[440,660],cancel:[240,160],turn:[660,880],double:[480,720],split:[540,810],invalid:[160,125],shuffle:[300,360,280],color:[520,780,1040],gold:[1200,1600],reveal:[360,540]};
export function useSoundEffects(room:Room|null,viewerId:string|null,connected:boolean) {
  const [settings,setSettings]=useState(saved);const [unavailable,setUnavailable]=useState(false);
  const context=useRef<AudioContext|null>(null);const gain=useRef<GainNode|null>(null);const previous=useRef<Room|null>(null);
  const settingsRef=useRef(settings);
  useEffect(()=>{settingsRef.current=settings;if(gain.current) gain.current.gain.value=settings.enabled?settings.volume*.18:0;try{localStorage.setItem(key,JSON.stringify(settings));}catch{/* Current visit still works. */}},[settings]);
  useEffect(()=>{
    function unlock() {
      if(!settingsRef.current.enabled) return;
      try {
        if(!context.current) {context.current=new AudioContext();gain.current=context.current.createGain();gain.current.gain.value=settingsRef.current.volume*.18;gain.current.connect(context.current.destination);}
        if(context.current.state==='suspended') void context.current.resume().catch(()=>setUnavailable(true));
      } catch {setUnavailable(true);}
    }
    window.addEventListener('pointerdown',unlock,true);window.addEventListener('keydown',unlock,true);
    return ()=>{window.removeEventListener('pointerdown',unlock,true);window.removeEventListener('keydown',unlock,true);const old=context.current;context.current=null;gain.current=null;if(old) void old.close().catch(()=>{});};
  },[]);
  const play=useCallback((cue:SoundCue,delay=0) => {
    const ctx=context.current;const output=gain.current;
    if(!ctx||!output||ctx.state!=='running'||!settingsRef.current.enabled||document.hidden) return;
    const start=ctx.currentTime+delay;
    // Short synthesized foley: filtered paper noise plus a distinct restrained cue.
    if(['draw','play','deal','split','double','withdraw','shuffle','reveal'].includes(cue)) {
      const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.09),ctx.sampleRate);const samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1)*(1-i/samples.length)*.35;
      const noise=ctx.createBufferSource();noise.buffer=buffer;const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=1800;noise.connect(filter);filter.connect(output);noise.start(start);noise.stop(start+.1);
    }
    for(const [i,frequency] of notes[cue].entries()) {
      const at=start+i*.065;const oscillator=ctx.createOscillator();const envelope=ctx.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,at);oscillator.frequency.exponentialRampToValueAtTime(frequency*.8,at+.11);
      envelope.gain.setValueAtTime(.001,at);envelope.gain.exponentialRampToValueAtTime(.3,at+.006);envelope.gain.exponentialRampToValueAtTime(.001,at+.14);
      oscillator.connect(envelope);envelope.connect(output);oscillator.start(at);oscillator.stop(at+.15);
    }
  },[]);
  useEffect(()=>{const listener=(e:Event)=>{const cue=(e as CustomEvent<SoundCue>).detail;if(cue in notes) play(cue);};window.addEventListener('confrade:effect',listener);return()=>window.removeEventListener('confrade:effect',listener);},[play]);
  useEffect(()=>{
    if(!connected){previous.current=null;return;}
    const before=previous.current;previous.current=room;
    if(room?.round||room?.discard)return; // Match sounds are synchronized by TableMotion.
    soundEvents(before,room,viewerId).slice(0,8).forEach((cue,index)=>play(cue,index*.1));
  },[room,viewerId,play,connected]);
  return {enabled:settings.enabled,volume:settings.volume,unavailable,toggle:()=>setSettings(p=>({...p,enabled:!p.enabled})),setVolume:(volume:number)=>setSettings(p=>({...p,volume})),play};
}
export type SoundModel=ReturnType<typeof useSoundEffects>;
export function SoundButton({sound}:{sound:SoundModel}) {
  return <button className="secondary sound-toggle" aria-label={sound.enabled?'Silenciar efeitos sonoros':'Ativar efeitos sonoros'} aria-pressed={sound.enabled} onClick={sound.toggle}><span aria-hidden="true">{sound.enabled?'◖))':'◖×'}</span><span>Sons {sound.enabled?'ligados':'desligados'}</span></button>;
}
export function SoundSettings({sound}:{sound:SoundModel}) {
  return <section className="sound-settings" aria-label="Efeitos sonoros"><h3>Som da mesa</h3><SoundButton sound={sound}/><label>Volume dos efeitos<input aria-label="Volume dos efeitos" type="range" min="0" max="1" step=".05" value={sound.volume} onChange={e=>sound.setVolume(Number(e.target.value))}/></label><p>Cartas, ações e resultados. Sua escolha fica salva neste navegador.</p>{sound.unavailable&&<p role="status">O navegador não liberou o áudio. Toque novamente no controle de sons.</p>}</section>;
}
