import type { Card } from '@confrade/shared';
import type { CSSProperties } from 'react';

const symbols = { clubs: '♣', diamonds: '♦', hearts: '♥', spades: '♠' };
const names = { clubs: 'paus', diamonds: 'ouros', hearts: 'copas', spades: 'espadas' };
export function PlayingCard({ card, index = 0 }: { card?: Card; index?: number }) {
  return <span className={`playing-card animated-card ${card?.suit ?? 'hidden-card'}`} data-revealed={!!card} style={{ '--card-index': index, '--deal-delay': `${Math.min(index, 4) * 65}ms` } as CSSProperties} role="img" aria-label={card ? `Carta ${card.rank} de ${names[card.suit]}` : 'Carta oculta'}><span className="card-flipper"><span className="card-face card-front">{card && <><span className="card-corner">{card.rank}<small>{symbols[card.suit]}</small></span><b className="card-pip" aria-hidden="true">{symbols[card.suit]}</b><span className="card-corner card-corner-bottom" aria-hidden="true">{card.rank}<small>{symbols[card.suit]}</small></span></>}</span><span className="card-face card-back" aria-hidden="true"><svg viewBox="0 0 70 100" fill="none"><path d="m35 20 20 12v30L35 77 15 62V32l20-12Zm0 0v30m20-18L35 50 15 32m20 18v27" stroke="currentColor" strokeWidth="2"/><path d="M9 9h52v82H9z" stroke="currentColor" strokeOpacity=".45"/><circle cx="35" cy="44" r="3" fill="currentColor"/></svg></span></span></span>;
}
