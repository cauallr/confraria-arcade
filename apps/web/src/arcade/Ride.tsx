import {useEffect,useRef} from 'react';
import type {BoardProps} from './ArenaTable.js';
import {raceSilks} from './drawRaceHorse.js';

function drawRider(c:CanvasRenderingContext2D,x:number,y:number,size:number,index:number,t:number,running:boolean){
 const phase=t/65+index*2;
 const coat=['#99512e','#413e40','#88402c','#b0a49a','#593923'][index%5]!;
 const silk=raceSilks[index%5]!;
 const leg=running?Math.sin(phase):0;
 const bob=running?Math.cos(2*phase)*3:0;
 c.save();c.translate(x,y);c.scale(size,size);
 function oval(x:number,y:number,w:number,h:number,fill:string){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
 }
 c.lineCap='round';
 oval(0,38,32,6,'#44211262');
 for(const side of [-1,1]){
  const hoof=34+side*leg*10;
  c.beginPath();c.moveTo(side*13,bob);c.lineTo(side*18,19-side*leg*6);
  c.lineTo(side*14,hoof);c.strokeStyle='#492923';c.lineWidth=8;c.stroke();
  oval(side*14,hoof,5,4,'#291a19');
  if(running)for(let i=0;i<7;i++){
   const dust=(phase*.25+i/7)%1;
   oval(side*(16+14*dust),36-dust*16,2+5*dust,2+3*dust,'rgba(253,206,145,'+(.45-.44*dust)+')');
  }
 }
 c.translate(0,bob);
 oval(0,-6,25,26,'#38232a');oval(0,-8,24,23,coat);
 for(const side of [-1,1]){
  oval(side*12,-4,11,16,coat);oval(side*14,-9,6,7,'#ffd69630');
  oval(side*21,-18,5,14,'#f4dfb7');oval(side*24,-5,4,10,'#281a20');
 }
 c.beginPath();c.moveTo(0,-8);c.quadraticCurveTo(-10*leg,8,10*leg,27);c.lineWidth=9;c.strokeStyle='#281a20';c.stroke();
 oval(0,-23,19,9,'#33252b');oval(0,-35,18,14,silk);
 oval(0,-33,9,9,'#fff5db');c.fillStyle='#281616';c.textAlign='center';c.font='bold 12px sans-serif';c.fillText(String(index+1),0,-29);
 oval(0,-48,12,10,'#261d22');oval(0,-52,12,8,silk);oval(0,-59,4,3,'#fff2c8');
 c.restore();
}

export function Ride({a,now,me,send,blocked,play}:BoardProps){
 const canvas=useRef<HTMLCanvasElement>(null);
 const taps=useRef(0),last=useRef(-100),seq=useRef(0);
 const elapsed=now-a.start;
 const running=elapsed>=0&&elapsed<15000&&!a.finished;
 const can=running&&!blocked;
 const lane=Math.max(0,me);
 const score=a.scores[lane]!;
 function tap(){
  const t=performance.now();
  if(can&&t-last.current>=94){last.current=t;taps.current=Math.min(4,taps.current+1);}
 }
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.code==='Space'&&can){e.preventDefault();if(!e.repeat)tap();}
  }
  window.addEventListener('keydown',key);
  return ()=>window.removeEventListener('keydown',key);
 });
 useEffect(()=>{
  if(taps.current&&(!running||performance.now()-seq.current>=240)){
   const count=taps.current;taps.current=0;seq.current=performance.now();
   send({type:'tap',seq:Math.max(1,Math.floor(now)),count});
  }
 });
 useEffect(()=>{
  if(!running||blocked)return;
  play('horse-gate');
  const id=setInterval(()=>play('horse-hooves'),410);
  return ()=>clearInterval(id);
 },[running,blocked,play]);
 const progress=useRef<number[]>([]);
 useEffect(()=>{
  const c=canvas.current?.getContext('2d');if(!c)return;
  const t=Math.max(0,Math.min(elapsed,15000));
  const sky=c.createLinearGradient(0,0,0,160);
  sky.addColorStop(0,'#455783');sky.addColorStop(1,'#ffcc89');c.fillStyle=sky;c.fillRect(0,0,960,420);
  c.fillStyle='#ffe19d';c.beginPath();c.arc(710,85,38,0,Math.PI*2);c.fill();
  c.fillStyle='#36483a';
  for(let i=0;i<100;i++){
   const x=i*10,h=116+15*Math.sin(i*.18)+8*Math.cos(i*2);
   c.fillStyle=i%2?'#3b503a':'#324635';c.beginPath();c.moveTo(x,h-18);
   c.lineTo(x+20,155);c.lineTo(x-20,155);c.fill();
  }
  c.fillStyle='#78703a';c.fillRect(0,148,960,280);
  const earth=c.createLinearGradient(0,148,0,420);earth.addColorStop(0,'#d99b68');earth.addColorStop(1,'#89482c');c.fillStyle=earth;c.beginPath();c.moveTo(408,148);c.lineTo(552,148);c.lineTo(1150,420);c.lineTo(-190,420);c.fill();
  a.scores.forEach((v,i)=>{progress.current[i]=(progress.current[i]??v)*.8+v*.2;});
  const distance=t/3500+progress.current[lane]!*.11;
  for(let i=0;i<12;i++){
   const p=((i+distance)%12/12)**2;
   for(const dir of [-1,1]){
    c.fillStyle='#ffdda1';c.fillRect(480+dir*(72+580*p),144+215*p,3+8*p,7+54*p);
   }
   c.fillStyle='#e9bc6c65';c.fillRect(320+(i*67)%320,148+p*265,5+12*p,2);
  }
  for(const side of [-1,1]){
   c.strokeStyle='#e6c99d';c.lineWidth=4;c.beginPath();c.moveTo(480+side*72,146);c.lineTo(480+side*652,361);c.stroke();
  }
  const line=148+Math.max(0,(t-12000)/3000)**3*282;
  for(let i=0;i<32;i++){
   c.fillStyle=i%2?'#fff':'#241c22';const w=4.5+(line-148)/8;c.fillRect(480+(i-16)*w,line,w+.5,w*.52);
  }
  a.players.forEach((p,i)=>{
   if(i===lane)return;
   const diff=progress.current[i]!-progress.current[lane]!;
   const size=Math.max(.42,Math.min(2,1.25-diff*.055));
   const offset=(i-lane+a.players.length)%a.players.length;
   const x=480+(offset%2?1:-1)*(68+size*42+Math.floor((offset-1)/2)*73);
   const y=Math.min(445,177+size*76+Math.max(0,-diff-7)*6);
   drawRider(c,x,y,size,i,t,running);
   c.fillStyle='#18121c';c.font='bold 18px sans-serif';c.textAlign='center';
   c.lineWidth=4;c.strokeStyle='#ffebbf';c.strokeText(p.nickname,x,y-size*71,128);
   c.fillText(p.nickname,x,y-size*71,128);
  });
  c.save();c.translate(480,319+Math.sin(distance*12)*7);
  c.fillStyle='#65331f';c.fill(new Path2D('M-99 140 L-42 19 L-50 -69 Q-30 -63 -21 -35 Q0 -43 21 -35 Q30 -63 50 -69 L42 19 L99 140 Z'));
  c.fillStyle='#301e20';c.fill(new Path2D('M-17 -37 Q19 -54 25 -19 L9 12 Q52 49 20 132 L-40 132 Q-10 79 -26 32 Z'));
  c.strokeStyle='#d2a458';c.lineWidth=6;c.stroke(new Path2D('M-41 13 Q0 31 41 13 M-40 14 L-145 113 M40 14 L145 113'));
  c.restore();
 },[elapsed,lane,a,running]);
 return <><canvas width="960" height="420" ref={canvas} aria-label="Pista em primeira pessoa"/>
 <div className="arena-actions"><strong>{elapsed<0?'Largada em '+Math.ceil(-elapsed/1000):Math.max(0,15-elapsed/1000).toFixed(1)+' s'}</strong>
 <progress value={Math.max(0,elapsed)} max="15000"/>
 {me>=0&&<button disabled={!can} onPointerDown={tap} onClick={e=>{if(!e.detail)tap();}}>Galopar · {score}</button>}</div></>;
}
