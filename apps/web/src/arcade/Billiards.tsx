import type {PoolAim} from '@confrade/shared';
import {useEffect,useMemo,useRef,useState} from 'react';
import {pockets,safeSpot,simulate} from '@confrade/shared';
import type {BoardProps} from './ArenaTable.js';

const colors=['#fffaf0','#efba22','#1663b1','#c53230','#713986','#ec7528','#037755','#902433','#15161b'];
export function Billiards({a,me,blocked,now,send,play,aim,publish,cueColor}:BoardProps&{aim:PoolAim|undefined;cueColor:string;publish:(value:PoolAim)=>void}){
 const [power,setPower]=useState(75);
 const [angle,setAngle]=useState(0);
 const [place,setPlace]=useState<{rev:number;x:number;y:number}|null>(null);
 const [positioning,setPositioning]=useState(false);
 const table=useRef<HTMLCanvasElement>(null);
 const shot=a.shot;
 const path=useMemo(()=>shot?simulate(shot.before,shot.angle,shot.power,true).frames:[],[shot]);
 const index=shot&&now<a.ready?Math.floor((now-shot.at-180)*.06):path.length;
 const stroke=!!shot&&index<0;
 const frame=path[Math.max(0,index)];
 const active=!blocked&&me===a.turn&&now>=a.ready;
 const remote=me!==a.turn&&aim?.id===a.id&&aim.rev===a.rev?aim:null;
 const white=remote??(place?.rev===a.rev?place:a.balls[0]!);
 const x=white.x,y=white.y;
 const lastPublished=useRef(0);
 useEffect(()=>{
  if(!active)return;
  const timer=window.setTimeout(()=>{
   lastPublished.current=performance.now();
   publish({id:a.id,rev:a.rev,angle,power,x,y});
  },Math.max(0,70-performance.now()+lastPublished.current));
  return ()=>window.clearTimeout(timer);
 },[active,a.id,a.rev,angle,power,x,y,publish]);
 const heard=useRef(-1);
 const sunk=useRef(0);
 useEffect(()=>{
  if(!frame){sunk.current=0;return;}
  const count=frame.balls.filter(b=>b.out&&!shot?.before[b.n]?.out).length;
  if(count>sunk.current)play('pool-pocket');
  sunk.current=count;
 },[frame,shot,play]);
 useEffect(()=>{
  if(frame?.hit&&heard.current!==index){play('pool-hit');heard.current=index;}
 },[index,frame,play]);
 useEffect(()=>{
  const c=table.current?.getContext('2d');if(!c)return;
  c.setTransform(1.5,0,0,1.5,30,30);
  const rail=c.createLinearGradient(0,-20,0,420);
  rail.addColorStop(0,'#d39e62');rail.addColorStop(.04,'#52283e');rail.addColorStop(.48,'#271d38');rail.addColorStop(.94,'#542c46');rail.addColorStop(1,'#bc804c');
  c.fillStyle=rail;c.fillRect(-20,-20,840,440);
  const felt=c.createRadialGradient(385,135,20,400,200,460);
  felt.addColorStop(0,'#278caa');felt.addColorStop(1,'#073551');
  c.fillStyle=felt;c.fillRect(0,0,800,400);
  c.strokeStyle='#042b49';c.lineWidth=8;c.strokeRect(0,0,800,400);
  function disk(x:number,y:number,r:number,color:string){
   c!.beginPath();c!.arc(x,y,r,0,Math.PI*2);c!.fillStyle=color;c!.fill();
  }
  for(let i=1;i<8;i++){disk(100*i,-11,2,'#ffdf9e');disk(100*i,411,2,'#ffdf9e');}
  for(let i=1;i<4;i++){disk(-11,100*i,2,'#ffdf9e');disk(811,100*i,2,'#ffdf9e');}
  for(const [u,v] of pockets){
   disk(u,v,20,'#e7b26c');disk(u,v,18,'#46293b');disk(u,v,16,'#060916');
   c.beginPath();c.arc(u,v,14,.25,Math.PI-.25);c.strokeStyle='#425064';c.lineWidth=2;c.stroke();
  }
  if(active||stroke||(!frame&&!a.finished&&now>=a.ready)){
   const cue=stroke?shot!.before[0]!:{x,y};
   c.save();c.translate(cue.x,cue.y);c.rotate(stroke?shot!.angle:active?angle:remote?.angle??Math.atan2(200-y,400-x));
   const dx=Math.cos(angle),dy=Math.sin(angle);
   let guide=850,hitX=0,hitY=0;
   if(active){
    for(const b of a.balls){
     if(!b.n||b.out)continue;
     const along=(b.x-x)*dx+(b.y-y)*dy;
     const normal=(b.x-x)*dy-(b.y-y)*dx;
     if(along>0&&Math.abs(normal)<22){ const contact=along-Math.sqrt(484-normal*normal); if(contact<guide){guide=contact;hitX=along;hitY=-normal;} }
    }
    guide=Math.min(guide,dx>0?(789-x)/dx:dx<0?(11-x)/dx:850,dy>0?(389-y)/dy:dy<0?(11-y)/dy:850);
    if(hitX&&Math.abs(Math.hypot(hitX-guide,hitY)-22)<.01){
     c.save();c.translate(hitX,hitY);c.rotate(Math.atan2(hitY,hitX-guide));
     c.strokeStyle='#ffe590';c.lineWidth=2;c.setLineDash([7,5]);c.beginPath();c.moveTo(12,0);c.lineTo(145,0);c.stroke();c.restore();
    }
    c.beginPath();c.arc(guide,0,11,0,Math.PI*2);c.lineWidth=1.7;c.strokeStyle='#fff9';c.stroke();
   }
   c.strokeStyle='#fff8';c.lineWidth=1.5;c.setLineDash([6,5]);c.beginPath();c.moveTo(13,0);c.lineTo(guide,0);if(active)c.stroke();
   c.setLineDash([]);c.translate(-14-(stroke?shot!.power*Math.min(1,-index/10):remote?.power??power)*.45,0);
   const cueFinish=c.createLinearGradient(0,-5,0,5);
   cueFinish.addColorStop(0,'#fff');
   cueFinish.addColorStop(.35,cueColor);
   cueFinish.addColorStop(1,cueColor);
   c.strokeStyle='#181d28';c.lineWidth=2;c.strokeRect(-290,-3,290,6);c.strokeRect(-290,-5,135,10);
   c.fillStyle=cueFinish;c.fillRect(-290,-3,290,6);c.fillRect(-290,-5,135,10);
   c.fillStyle='#e3faff';c.fillRect(-5,-3,5,6);c.restore();
  }
  for(const b of frame?.balls??a.balls){
   if(b.out)continue;
   const u=!b.n&&(active||remote)&&!frame?x:b.x,v=!b.n&&(active||remote)&&!frame?y:b.y;
   const color=colors[b.n>8?b.n-8:b.n]!;
   disk(u+1,v+3,11,'#00171188');disk(u,v,11,b.n>8?'#fff8e1':color);
   const [qx,qy,qz,qw]=b.spin??[0,0,0,1];
   c.save();c.clip();c.translate(u,v);
   if(b.n>8){
    // Slice the visible hemisphere along the rotated stripe's polar axis.
    const nx=2*(qx*qy-qw*qz),ny=1-2*(qx*qx+qz*qz),nz=2*(qy*qz+qw*qx);
    const planar=Math.hypot(nx,ny);
    c.save();c.rotate(Math.atan2(-nx,ny));c.fillStyle=color;
    for(let y=-11;y<11;y+=.5){
     const mid=y+.25,r=Math.sqrt(121-mid*mid);
     if(Math.abs(nz)<.001){
      if(Math.abs(planar*mid)<=5.5)c.fillRect(-r,y,2*r,.55);
      continue;
     }
     const a=(-5.5-planar*mid)/nz,b=(5.5-planar*mid)/nz;
     const lo=Math.max(0,Math.min(a,b)),hi=Math.min(r,Math.max(a,b));
     if(lo>=hi)continue;
     const outer=Math.sqrt(r*r-lo*lo),inner=Math.sqrt(Math.max(0,r*r-hi*hi));
     c.fillRect(-outer,y,outer-inner,.55);c.fillRect(inner,y,outer-inner,.55);
    }
    c.restore();
   }
   // The number (or chalk mark) follows the surface. The overhead light stays fixed.
   const mx=2*(qx*qz+qw*qy),my=2*(qy*qz-qw*qx),mz=1-2*(qx*qx+qy*qy);
   const side=mz<0?-1:1;
   c.translate(side*mx*9,side*my*9);c.rotate(Math.atan2(my,mx));
   c.scale(Math.max(.015,Math.abs(mz)),1);c.rotate(-Math.atan2(my,mx));
   if(b.n){
    disk(0,0,5.7,'#fff9e9');c.rotate(Math.atan2(2*(qx*qy+qw*qz),1-2*(qy*qy+qz*qz)));
    c.fillStyle='#17171b';c.font='bold 9px sans-serif';c.textAlign='center';c.fillText(String(b.n),0,3);
   }else disk(0,0,2,'#a34343');
   c.restore();
   const gloss=c.createRadialGradient(u-3,v-4,2,u,v,11);
   gloss.addColorStop(0,'#ffffff28');gloss.addColorStop(.55,'#00000000');gloss.addColorStop(1,'#12051488');
   c.fillStyle=gloss;c.beginPath();c.arc(u,v,11,0,Math.PI*2);c.fill();
   disk(u-4,v-6,2.6,'#fff9');
  }
  if(frame)for(const b of frame.balls)if(b.out&&!shot?.before[b.n]?.out){
   const prev=path[Math.max(0,index-10)]?.balls[b.n];
   if(prev&&!prev.out){
    const drop=path.slice(Math.max(0,index-10),index+1).filter(f=>f.balls[b.n]!.out).length/11;
    const pocket=pockets.find(([u,v])=>Math.hypot(b.x-u,b.y-v)<22);
    if(pocket)disk(b.x+(pocket[0]-b.x)*drop,b.y+(pocket[1]-b.y)*drop,11*(1-drop),colors[b.n>8?b.n-8:b.n]!);
   }
  }
 },[remote,a.finished,a.ready,now,a.balls,active,angle,power,frame,x,y,path,shot,index,stroke,cueColor]);
 const adjust=(step:number)=>setPower(v=>Math.max(1,Math.min(100,v+step)));
 return <div className="pool-stage">
 <canvas onWheel={e=>{if(active)adjust(-Math.sign(e.deltaY)*2);}} ref={table} width={1260} height={660} aria-label="Mesa de sinuca" onPointerMove={e=>{
  if(!active||positioning||e.buttons!==1)return;
  const r=e.currentTarget.getBoundingClientRect();
  setAngle(Math.atan2((e.clientY-r.top)*440/r.height-20-y,(e.clientX-r.left)*840/r.width-20-x));
 }} onPointerDown={e=>{
  if(!active)return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const rect=e.currentTarget.getBoundingClientRect();
  const u=(e.clientX-rect.left)*840/rect.width-20,v=(e.clientY-rect.top)*440/rect.height-20;
  if(positioning&&a.free){
   if(safeSpot(a.balls,u,v)){setPlace({rev:a.rev,x:u,y:v});setPositioning(false);}else play('invalid');
  }else setAngle(Math.atan2(v-y,u-x));
 }}/>
 {active&&<div className="arena-actions pool-controls">
  <div className="pool-aim">
  {a.free&&<button onClick={()=>setPositioning(!positioning)}>{positioning?'Toque no pano':'Mover branca'}</button>}
  <button aria-label="Girar à esquerda" onClick={()=>setAngle(Math.max(-6.28,angle-.008))}>↶</button>
  <button aria-label="Girar à direita" onClick={()=>setAngle(Math.min(6.28,angle+.008))}>↷</button>
  </div>
  <div className="pool-power"><button aria-label="Aumentar força" onClick={()=>adjust(5)}>+</button><label><b>{power}%</b><input aria-label="Força" type="range" min="1" max="100" value={power} onChange={e=>setPower(+e.target.value)}/></label><button aria-label="Diminuir força" onClick={()=>adjust(-5)}>−</button></div>
  <button className="pool-shoot" disabled={positioning} onClick={()=>{play('poker-bet');send({type:'shoot',angle,power,x,y});}}>Tacada</button>
 </div>}
 </div>;
}
