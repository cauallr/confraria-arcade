import type { Card, PrivateHand } from '@confrade/shared';

export function createDeck(): Card[] {
  const suits = ['clubs', 'diamonds', 'hearts', 'spades'] as const;
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
  return suits.flatMap((suit) => ranks.map((rank) => ({ rank, suit })));
}
export function score(cards: readonly Card[]): PrivateHand {
  let total = 0; let aces = 0;
  for (const card of cards) {
    if (card.rank === 'A') { total += 11; aces += 1; }
    else total += ['J', 'Q', 'K'].includes(card.rank) ? 10 : Number(card.rank);
  }
  while (total > 21 && aces > 0) { total -= 10; aces -= 1; }
  return { cards: cards.map((card) => ({ ...card })), total, soft: aces > 0, blackjack: cards.length === 2 && total === 21 };
}

