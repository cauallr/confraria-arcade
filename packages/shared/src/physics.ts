import type { Ball } from './arena.js';
export const pockets=[[0,0],[400,0],[800,0],[0,400],[400,400],[800,400]] as const;
export function rack():Ball[]{
 const balls=[{n:0,x:190,y:200,out:false}];
 const order=[1,10,2,3,8,11,12,5,13,6,7,14,4,15,9];
 for(let row=0;row<5;row++) for(let j=0;j<=row;j++)
   balls.push({n:order.shift()!,x:560+row*19.2,y:200+(j-row/2)*22.1,out:false});
 return balls.sort((a,b)=>a.n-b.n);
}
export function safeSpot(balls:Ball[],x:number,y:number){
 return x>=12&&x<=788&&y>=12&&y<=388&&balls.every(b=>!b.n||b.out||Math.hypot(b.x-x,b.y-y)>22)
 && pockets.every(([a,b])=>Math.hypot(a-x,b-y)>21);
}
// Fixed 240 Hz steps. Rendering samples the very same trajectory as settlement.
export function simulate(before:Ball[],angle:number,power:number,record=false){
 const balls=before.map(b=>({...b,vx:b.n?0:Math.cos(angle)*power*0.047,vy:b.n?0:Math.sin(angle)*power*0.047}));
 let first=-1,rail=false,t=0;
 const sunk:number[]=[], frames:{balls:Ball[];hit:boolean}[]=[];
 let hit=false;
 for(;t<2200;t++){
  for(const b of balls){
   if(b.out)continue;
   b.x+=b.vx;b.y+=b.vy;
   if(pockets.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<21)){
    b.out=true;sunk.push(b.n);continue;
   }
   if(b.x<11||b.x>789||b.y<11||b.y>389){
    if(first>=0)rail=true;
    if(b.x<11||b.x>789){b.vx*=-.84;b.x=Math.max(11,Math.min(789,b.x));}
    if(b.y<11||b.y>389){b.vy*=-.84;b.y=Math.max(11,Math.min(389,b.y));}
   }
   const speed=Math.hypot(b.vx,b.vy);
   const drag=speed?Math.max(0,1-(.002 + .002*Math.min(1,speed/.65))/speed):0;
   b.vx*=drag;b.vy*=drag;
  }
  for(let i=0;i<balls.length;i++){
   const a=balls[i]!;
   if(a.out)continue;
   for(let j=i+1;j<balls.length;j++){
    const b=balls[j]!;
    if(b.out)continue;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d>=22||!d)continue;
    const x=dx/d,y=dy/d,k=(22-d)/2;
    a.x-=k*x;a.y-=k*y;b.x+=k*x;b.y+=k*y;
    const impulse=((a.vx-b.vx)*x+(a.vy-b.vy)*y)*.975;
    if(impulse<=0)continue;
    if(!a.n&&first<0)first=b.n;
    a.vx-=impulse*x;a.vy-=impulse*y;b.vx+=impulse*x;b.vy+=impulse*y;
    if(impulse>.25)hit=true;
   }
  }
  if(record&&t%4===0){frames.push({balls:balls.map(({x,y,n,out})=>({x,y,n,out})),hit});hit=false;}
  if(!balls.some(b=>!b.out&&(b.vx||b.vy)))break;
 }
 return {balls:balls.map(({x,y,n,out})=>({x,y,n,out})),first,rail,sunk,frames,duration:Math.ceil(t*1000/240)};
}
