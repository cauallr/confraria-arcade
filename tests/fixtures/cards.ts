import { createDeck } from '@confrade/game-21';
import type { Card } from '@confrade/shared';
export function orderedDeck(ranks: Card['rank'][]): Card[] {
  const remaining = createDeck();
  const prefix = ranks.map((rank) => {
    const index = remaining.findIndex((card) => card.rank === rank);
    if (index < 0) throw new Error('Fixture uses unavailable rank');
    return remaining.splice(index, 1)[0]!;
  });
  return [...prefix, ...remaining];
}
