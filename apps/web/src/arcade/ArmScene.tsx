import {useEffect,useRef} from 'react';

export function ArmScene({force,active,paused}:{force:number;active:boolean;paused:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const tilt=useRef(0);
 useEffect(()=>{
  const c=canvas.current?.getContext('2d');if(!c)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let id=0,last=0,speed=0;
  function paint(t:number){
   if(!c)return;
   const dt=Math.min(.035,(t-last)/1000);
   last=t;
   speed+=(force-tilt.current)*dt*128-speed*dt*18;
   tilt.current=reduced?force:tilt.current+speed*dt;
   const effort=active&&!paused&&!reduced?Math.sin(t/131)*.042+Math.sin(t/23)*.014:0;
   const angle=tilt.current*1.28+effort;
   const x=360+114*Math.sin(angle),y=176-112*Math.cos(angle);
   c.setTransform(1.5,0,0,1.5,0,0);c.clearRect(0,0,720,210);
   const line=(points:number[],width:number,color:string)=>{
    c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i]!,points[i+1]!);
    c.stroke();
   };
   const oval=(x:number,y:number,w:number,h:number,color:string)=>{
    c.beginPath();c.fillStyle=color;c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
   };
   const light=c.createRadialGradient(360,85,20,360,85,330);
   light.addColorStop(0,'#ffbc6440');light.addColorStop(1,'#31162000');c.fillStyle=light;c.fillRect(0,0,720,210);
   line([83,199,637,199],22,'#522c20');line([83,189,637,189],7,'#a76b3a');
   for(const dir of [1,-1]){
    c.save();if(dir===-1){c.translate(720,0);c.scale(-1,1);}
    const push=dir*angle,loss=Math.max(0,-push),lean=push*23;
    const skin=dir===1?'#cf8050':'#ad6043',shade=dir===1?'#84412c':'#652f27';
    const cloth=dir===1?'#7642bd':'#e5b632',head=160+lean;
    const drop=loss*28+effort*50;
    line([91+lean,158,123+lean,109,177+lean,128],81,cloth);
    line([135+lean,118,head,75+drop],46,shade);
    c.save();c.translate(head,65+drop);c.rotate(.15+push*.19);
    oval(-6,-6,42,46,'#2a1b21');oval(4,1,32,39,skin);
    line([12,14,37,12],7,shade);
    line([-17,4,-7,30,24,39,33,27],16,'#38222a');
    line([-26,-8,-12,-32,19,-30,33,-21],18,'#33202a');
    line([-34,-15,34,-23],10,cloth);line([8,-5,29,0],6,'#341d21');
    line([13,4,24,5],loss>.6?2:4,'#fff0bf');line([14,24,27,22],4,'#ffdda2');
    if(active)oval(-10,7+10*Math.sin(t/310),2,5,'#acf5ff');
    c.restore();
    const wrist=dir===1?x:720-x;
    const elbow=310+push*7;
    line([160+lean,115,elbow,167],54,shade);
    line([160+lean,105,239+lean*.4,128,elbow,161],42,skin);
    oval(221+lean*.5,122,44,29+3*Math.abs(push),skin);
    line([139+lean,99,182+lean,116],66,cloth);
    line([182+lean,86,161+lean,143],9,'#e2af68');
    line([elbow,166,wrist,y],45,shade);
    line([elbow,160,wrist,y-3],34,skin);
    line([elbow*.65+wrist*.35-7,154+(y-160)*.35,elbow*.24+wrist*.76-6,151+(y-160)*.76],6,'#ffc28b88');
    line([elbow*.27+wrist*.73,160+(y-160)*.73,elbow*.18+wrist*.82,160+(y-160)*.82],42,cloth);
    c.restore();
   }
   c.save();c.translate(x,y);c.rotate(angle);
   oval(0,0,26,26,'#713024');
   for(let j=0;j<4;j++)line([-17,-14+j*9,12,-18+j*9],8,j%2?'#d78453':'#f1a36b');
   line([17,-10,6,4],12,'#af6240');c.restore();
   if(!paused&&!reduced&&(active||Math.abs(force-tilt.current)>.001||Math.abs(speed)>.01))id=requestAnimationFrame(paint);
  }
  id=requestAnimationFrame(paint);return ()=>cancelAnimationFrame(id);
 },[force,active,paused]);
 return <canvas aria-hidden="true" ref={canvas} width={1080} height={315} className="arm-scene"/>;
}
