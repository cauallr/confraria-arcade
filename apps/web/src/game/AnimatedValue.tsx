import {useEffect,useRef,useState} from 'react';
/** The authoritative value is always readable; only the delta is decorative. */
export function AnimatedValue({value}:{value:number}){
  const previous=useRef(value);const [delta,setDelta]=useState(0);
  useEffect(()=>{const change=value-previous.current;previous.current=value;if(!change)return;const frame=requestAnimationFrame(()=>setDelta(change));const timer=setTimeout(()=>setDelta(0),1100);return()=>{cancelAnimationFrame(frame);clearTimeout(timer);};},[value]);
  return <span className="animated-value"><b key={value}>{value}</b>{delta!==0&&<i key={'delta:'+value} aria-hidden="true">{delta>0?'+':''}{delta}</i>}</span>;
}
