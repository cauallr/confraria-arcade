export interface SeatPosition { x: number; y: number; side: 'left' | 'right'; compactY?:number }

// Seats follow the outer curve, leaving the felt clear for cards and dealer.
// Layout is local to the viewer; it never reorders authoritative turns.
export function getSeatPositions(count: number): SeatPosition[] {
  if (count < 0 || count > 10 || !Number.isInteger(count)) throw new Error('Invalid seat count');
  if(count<=4){
    const ring:SeatPosition[]=[{x:14,y:38,side:'left'},{x:86,y:38,side:'right'},{x:25,y:12,side:'left'},{x:75,y:12,side:'right'}];
    return ring.slice(0,count);
  }
  const left = Math.ceil(count / 2);
  const right = count - left;
  const positions: SeatPosition[] = [];
  for (const [side, size] of [['left', left], ['right', right]] as const) {
    for (let index = 0; index < size; index += 1) {
      const y = size === 1 ? 42 : 12 + index * 66 / (size - 1);
      const edge = 9 + 9 * ((y - 45) / 36) ** 2;
      positions.push({ x: side === 'left' ? edge : 100 - edge, y, side });
    }
  }
  return positions;
}
