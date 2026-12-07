export interface SeatPosition { x: number; y: number; side: 'left' | 'right'; compactY?:number }

// Rotate the authoritative roster around a stable local seat. Never sort by turn.
export function tableOrder<T extends {id:string}>(players:readonly T[],perspectiveId:string|null):T[] {
  const index=players.findIndex(p=>p.id===perspectiveId);
  return index<0?[...players]:[...players.slice(index),...players.slice(0,index)];
}

// Starting just clockwise of the local bottom seat: left bottom -> left top -> right bottom.
export function getSeatPositions(count: number): SeatPosition[] {
  if (count < 0 || count > 10 || !Number.isInteger(count)) throw new Error('Invalid seat count');
  if(count<=4){
    if(count===1)return [{x:50,y:12,side:'left'}];
    if(count===2)return [{x:14,y:38,side:'left'},{x:86,y:38,side:'right'}];
    if(count===3)return [{x:14,y:55,side:'left'},{x:50,y:12,side:'left'},{x:86,y:38,side:'right'}];
    return count===0?[]:[{x:14,y:38,side:'left'},{x:25,y:12,side:'left'},{x:75,y:12,side:'right'},{x:86,y:38,side:'right'}];
  }
  const left = Math.ceil(count / 2);
  const right = count - left;
  const positions: SeatPosition[] = [];
  for (const [side, size] of [['left', left], ['right', right]] as const) {
    for (let index = 0; index < size; index += 1) {
      const y = size === 1 ? 42 : side==='left'?78-index*66/(size-1):12+index*66/(size-1);
      const edge = 9 + 9 * ((y - 45) / 36) ** 2;
      positions.push({ x: side === 'left' ? edge : 100 - edge, y, side });
    }
  }
  return positions;
}
