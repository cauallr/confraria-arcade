import type { Card } from '@confrade/shared';

const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const names = ['Carta alta', 'Um par', 'Dois pares', 'Trinca', 'Sequência', 'Flush', 'Full house', 'Quadra', 'Straight flush'];

export interface PokerRank { category: number; tiebreak: number[]; name: string }

function five(cards: Card[]): PokerRank {
  const values = cards.map(card => ranks.indexOf(card.rank) + 2).sort((a, b) => b - a);
  const groups = [...new Set(values)].map(value => ({ value, size: values.filter(rank => rank === value).length }))
    .sort((a, b) => b.size - a.size || b.value - a.value);
  const flush = cards.every(card => card.suit === cards[0]!.suit);
  const straight = groups.length === 5
    ? values[0]! - values[4]! === 4 ? values[0]! : values.join(',') === '14,5,4,3,2' ? 5 : 0
    : 0;
  const category = straight && flush ? 8 : groups[0]!.size === 4 ? 7
    : groups[0]!.size === 3 && groups[1]!.size === 2 ? 6 : flush ? 5 : straight ? 4
      : groups[0]!.size === 3 ? 3 : groups[1]!.size === 2 ? 2 : groups[0]!.size === 2 ? 1 : 0;
  return {
    category, tiebreak: straight ? [straight] : groups.map(group => group.value),
    name: category === 8 && straight === 14 ? 'Royal flush' : names[category]!,
  };
}

export function comparePoker(a: PokerRank, b: PokerRank) {
  if (a.category !== b.category) return a.category - b.category;
  for (let index = 0; index < a.tiebreak.length; index++) {
    const difference = a.tiebreak[index]! - b.tiebreak[index]!;
    if (difference) return difference;
  }
  return 0;
}

export function rankPoker(cards: Card[]) {
  let best: PokerRank | undefined;
  for (let a = 0; a < cards.length - 4; a++)
    for (let b = a + 1; b < cards.length - 3; b++)
      for (let c = b + 1; c < cards.length - 2; c++)
        for (let d = c + 1; d < cards.length - 1; d++)
          for (let e = d + 1; e < cards.length; e++) {
            const rank = five([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!]);
            if (!best || comparePoker(rank, best) > 0) best = rank;
          }
  if (!best) throw new Error('Poker requires five cards to rank a hand');
  return best;
}

export function anteMultiplier(rank: PokerRank) {
  if (rank.category === 8) return rank.tiebreak[0] === 14 ? 100 : 20;
  return ({ 7: 10, 6: 3, 5: 2 } as Record<number, number>)[rank.category] ?? 1;
}
