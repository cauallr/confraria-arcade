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

export function bestPokerHand(cards: Card[]) {
  let best: {rank:PokerRank; cards:Card[]} | undefined;
  for (let a = 0; a < cards.length - 4; a++)
    for (let b = a + 1; b < cards.length - 3; b++)
      for (let c = b + 1; c < cards.length - 2; c++)
        for (let d = c + 1; d < cards.length - 1; d++)
          for (let e = d + 1; e < cards.length; e++) {
            const candidate = [cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!];
            const rank = five(candidate);
            if (!best || comparePoker(rank, best.rank) > 0) best = {rank,cards:candidate};
          }
  if (!best) throw new Error('Poker requires five cards to rank a hand');
  return best;
}

export function rankPoker(cards: Card[]) { return bestPokerHand(cards).rank; }

export function privatePokerCombination(cards:Card[], board:Card[]) {
  if (board.length===0&&cards.length===2) return cards[0]!.rank===cards[1]!.rank ? {name:'Um par',cards}
    : {name:'Carta alta',cards:[ranks.indexOf(cards[0]!.rank)>ranks.indexOf(cards[1]!.rank)?cards[0]!:cards[1]!]};
  if (cards.length+board.length<5) return undefined;
  const best=bestPokerHand([...cards,...board]);
  const need=[1,2,4,3,5,5,5,4,5][best.rank.category]!;
  const ordered=best.cards.map(card=>({card,rank:ranks.indexOf(card.rank)})).sort((a,b)=>{
    const weight=(value:number)=>best.cards.filter(c=>ranks.indexOf(c.rank)===value).length;
    return weight(b.rank)-weight(a.rank)||b.rank-a.rank;
  });
  return {name:best.rank.name,cards:ordered.slice(0,need).map(entry=>entry.card)};
}

export function anteMultiplier(rank: PokerRank) {
  if (rank.category === 8) return rank.tiebreak[0] === 14 ? 100 : 20;
  return ({ 7: 10, 6: 3, 5: 2 } as Record<number, number>)[rank.category] ?? 1;
}
