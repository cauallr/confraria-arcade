import {useCallback,useEffect,useRef,useState} from 'react';
import type {Room} from '@confrade/shared';
import {SettingHelp} from '../ui/SettingHelp.js';
import {localTurnKey,soundEvents} from './soundEvents.js';
import type {SoundCue} from './soundEvents.js';

const key='confrade.effects.v1';
function saved() {
  try {const p=JSON.parse(localStorage.getItem(key)??'null') as {enabled?:unknown;volume?:unknown}|null;return {enabled:p?.enabled!==false,volume:typeof p?.volume==='number'&&Number.isFinite(p.volume)?Math.max(0,Math.min(1,p.volume)):.45};}
  catch{return {enabled:true,volume:.45};}
}
const notes:Record<SoundCue,number[]>={deal:[380,460,540],draw:[450],play:[600],stand:[220,300],pass:[280],announce:[660,880,1320],reverse:[700,420,700],skip:[720,360],penalty:[220,180],withdraw:[330,165],win:[523,659,784,1047],loss:[392,330,262],finish:[440,660],cancel:[240,160],turn:[784,1047,1397],double:[480,720],split:[540,810],invalid:[160,125],shuffle:[300,360,280],color:[520,780,1040],gold:[1200,1600],reveal:[360,540],
  'bingo-match':[715,955,1200], 'bingo-roll':[138,162,125,207,171], 'bingo-ball':[184,588,930], 'bingo-mark':[280,760], 'bingo-erase':[410,245],
  'bingo-paper':[270,390], 'bingo-claim':[440,659,880], 'bingo-line':[392,523,659,784], 'bingo-win':[392,523,659,784,1047,1319],
  'poker-deal':[225,320,418], 'poker-fold':[380,205], 'poker-check':[210,255], 'poker-call':[510,730,450], 'poker-bet':[1240,1790,1370,2160,1530], 'poker-win':[330,440,554,660,880,1108], 'poker-pot':[612,495,385],
  'arm-impact':[103,59],'pool-hit':[950,620],'pool-pocket':[350,135,88],crowd:[196,294,392],
  'horse-gate':[174,277,392,523], 'horse-hooves':[94,76,110],
};
const bingoProfiles: Partial<Record<SoundCue, { wave: OscillatorType; step: number; length: number; gain: number; noise?: [number, number] }>> = {
  'arm-impact':{wave:'triangle',step:.032,length:.21,gain:.42,noise:[.42,450]},
  'pool-hit':{wave:'sine',step:.006,length:.045,gain:.3,noise:[.2,2900]},
  'pool-pocket':{wave:'triangle',step:.043,length:.12,gain:.24,noise:[.23,680]},
  crowd:{wave:'sine',step:.12,length:.75,gain:.09,noise:[.41,1250]},
  turn: {wave:'triangle',step:.12,length:.29,gain:.65},
  'bingo-match': { wave:'sine',step:.065,length:.14,gain:.23 },
  'bingo-roll': { wave: 'triangle', step: .082, length: .065, gain: .16, noise: [.48, 1080] },
  'bingo-ball': { wave: 'triangle', step: .049, length: .19, gain: .23, noise: [.12, 860] },
  'bingo-mark': { wave: 'triangle', step: .019, length: .065, gain: .19, noise: [.075, 2300] },
  'bingo-erase': { wave: 'sine', step: .032, length: .06, gain: .14, noise: [.11, 2700] },
  'bingo-paper': { wave: 'sine', step: .026, length: .05, gain: .11, noise: [.16, 2070] },
  'bingo-claim': { wave: 'triangle', step: .087, length: .26, gain: .22 },
  'bingo-line': { wave: 'sine', step: .08, length: .23, gain: .25 },
  'bingo-win': { wave: 'triangle', step: .086, length: .35, gain: .24 },
  'poker-deal': { wave: 'sine', step: .054, length: .08, gain: .14, noise: [.22, 1850] },
  'poker-fold': { wave: 'sine', step: .055, length: .09, gain: .22, noise: [.13, 1100] },
  'poker-check': { wave: 'triangle', step: .08, length: .046, gain: .22 },
  'poker-call': { wave: 'triangle', step: .029, length: .09, gain: .23, noise: [.14, 2730] },
  'poker-bet': { wave: 'triangle', step: .031, length: .065, gain: .18, noise: [.45, 4250] },
  'poker-pot': { wave: 'triangle', step: .037, length: .085, gain: .16, noise: [.17, 2300] },
  'poker-win': { wave: 'sine', step: .088, length: .38, gain: .30 },
  'horse-gate': { wave: 'triangle', step: .064, length: .17, gain: .29, noise: [.18, 550] },
  'horse-hooves': { wave: 'sine', step: .078, length: .057, gain: .15, noise: [.16, 310] },
};
export function useSoundEffects(room:Room|null,viewerId:string|null,connected:boolean) {
  const [settings,setSettings]=useState(saved);const [audioReady,setAudioReady]=useState(false);const [unavailable,setUnavailable]=useState(false);
  const context=useRef<AudioContext|null>(null);const gain=useRef<GainNode|null>(null);const previous=useRef<Room|null>(null);
  const settingsRef=useRef(settings);
  useEffect(()=>{settingsRef.current=settings;if(gain.current) gain.current.gain.value=settings.enabled?settings.volume*.18:0;try{localStorage.setItem(key,JSON.stringify(settings));}catch{/* Current visit still works. */}},[settings]);
  useEffect(()=>{
    function unlock() {
      if(!settingsRef.current.enabled) return;
      try {
        if(!context.current) {context.current=new AudioContext();gain.current=context.current.createGain();gain.current.gain.value=settingsRef.current.volume*.18;gain.current.connect(context.current.destination);}
        if(context.current.state==='running') setAudioReady(true);
        else void context.current.resume().then(()=>setAudioReady(true)).catch(()=>setUnavailable(true));
      } catch {setUnavailable(true);}
    }
    window.addEventListener('pointerdown',unlock,true);window.addEventListener('keydown',unlock,true);
    return ()=>{window.removeEventListener('pointerdown',unlock,true);window.removeEventListener('keydown',unlock,true);const old=context.current;context.current=null;gain.current=null;if(old) void old.close().catch(()=>{});};
  },[]);
  const play=useCallback((cue:SoundCue,delay=0) => {
    const ctx=context.current;const output=gain.current;
    if(!ctx||!output||ctx.state!=='running'||!settingsRef.current.enabled||(document.hidden&&cue!=='turn')) return;
    const start=ctx.currentTime+delay;
    const profile = bingoProfiles[cue];
    // The Bingo drum uses a longer, pulsing layer of filtered mechanical noise.
    if (profile?.noise || ['draw','play','deal','split','double','withdraw','shuffle','reveal'].includes(cue)) {
      const [seconds, frequency] = profile?.noise ?? [.09, 1800];
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const pulse = cue === 'bingo-roll' ? .5 + .5 * Math.abs(Math.sin(i * 72 / ctx.sampleRate)) : 1;
        samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) * .35 * pulse;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      noise.connect(filter); filter.connect(output); noise.start(start);
    }
    for (const [i, frequency] of notes[cue].entries()) {
      const at = start + i * (profile?.step ?? .065);
      const duration = profile?.length ?? .14;
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      oscillator.type = profile?.wave ?? 'sine';
      oscillator.frequency.setValueAtTime(frequency, at);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * (cue === 'bingo-roll' || cue === 'bingo-ball' ? .61 : .8), at + (profile ? duration * .78 : .11));
      envelope.gain.setValueAtTime(.001, at);
      envelope.gain.exponentialRampToValueAtTime(profile?.gain ?? .3, at + .006);
      envelope.gain.exponentialRampToValueAtTime(.001, at + duration);
      oscillator.connect(envelope); envelope.connect(output); oscillator.start(at); oscillator.stop(at + duration + .01);
    }
  },[]);
  useEffect(()=>{const listener=(e:Event)=>{const cue=(e as CustomEvent<SoundCue>).detail;if(cue in notes) play(cue);};window.addEventListener('confrade:effect',listener);return()=>window.removeEventListener('confrade:effect',listener);},[play]);
  const turnKey=connected&&room?.flow?.pausedAt==null?localTurnKey(room,viewerId):null;
  const lastNotice=useRef<string|null>(null);
  useEffect(()=>{
    if(!turnKey||turnKey===lastNotice.current||!audioReady||!settings.enabled) return;
    lastNotice.current=turnKey;
    play('turn');
  },[turnKey,audioReady,settings.enabled,play]);
  useEffect(()=>{
    if(!connected){previous.current=null;return;}
    const before=previous.current;previous.current=room;
    if(room?.round||room?.discard||room?.bingo||room?.poker)return; // Match sounds are synchronized by TableMotion.
    soundEvents(before,room,viewerId).slice(0,8).forEach((cue,index)=>play(cue,index*.1));
  },[room,viewerId,play,connected]);
  return {enabled:settings.enabled,volume:settings.volume,unavailable,toggle:()=>setSettings(p=>({...p,enabled:!p.enabled})),setVolume:(volume:number)=>setSettings(p=>({...p,volume})),play};
}
export type SoundModel=ReturnType<typeof useSoundEffects>;
export function SoundButton({sound}:{sound:SoundModel}) {
  return <button className="secondary sound-toggle" aria-label={sound.enabled?'Silenciar efeitos sonoros':'Ativar efeitos sonoros'} aria-pressed={sound.enabled} onClick={sound.toggle}><span aria-hidden="true">{sound.enabled?'◖))':'◖×'}</span><span>Sons {sound.enabled?'ligados':'desligados'}</span></button>;
}
export function SoundSettings({sound}:{sound:SoundModel}) {
  return <section className="sound-settings" aria-label="Efeitos sonoros"><h3>Som da mesa</h3><SoundButton sound={sound}/><SettingHelp name="Volume dos efeitos" description="Controla os sons da mesa e o aviso de sua vez neste navegador."><label>Volume dos efeitos<input aria-label="Volume dos efeitos" type="range" min="0" max="1" step=".05" value={sound.volume} onChange={e=>sound.setVolume(Number(e.target.value))}/></label></SettingHelp><p>Cartas, ações e resultados. Sua escolha fica salva neste navegador.</p>{sound.unavailable&&<p role="status">O navegador não liberou o áudio. Toque novamente no controle de sons.</p>}</section>;
}
