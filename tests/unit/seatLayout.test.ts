import { describe, expect, it } from 'vitest';
import { getSeatPositions } from '../../apps/web/src/game/seatLayout.js';

describe('assentos fora do centro da mesa', () => {
  it.each([0,1,2,3,4,5,6,7,8,9,10])('acomoda %i jogadores sem centro ocupado', (count) => {
    const positions = getSeatPositions(count);
    expect(positions).toHaveLength(count);
    expect(new Set(positions.map(({ x,y }) => `${x}:${y}`)).size).toBe(count);
    for (const { x,y } of positions) { expect(x < 20 || x > 80 || y<=15).toBe(true); expect(y).toBeGreaterThanOrEqual(12); expect(y).toBeLessThanOrEqual(86); }
    for (const side of ['left','right']) {
      const seats = positions.filter((seat) => seat.side === side).sort((a,b)=>a.y-b.y);
      for (let index = 1; index < seats.length; index += 1) expect(seats[index]!.y - seats[index-1]!.y).toBeGreaterThanOrEqual(15);
    }
  });
  it.each([-1,11,1.5])('rejeita quantidade inválida %s', (count) => expect(() => getSeatPositions(count)).toThrow('Invalid seat count'));
});
