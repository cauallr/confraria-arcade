const combinations = [
  ['Royal flush','A♠ K♠ Q♠ J♠ 10♠','10 até ás, do mesmo naipe.'],
  ['Straight flush','9♥ 8♥ 7♥ 6♥ 5♥','Cinco em sequência e do mesmo naipe.'],
  ['Quadra','Q♠ Q♥ Q♣ Q♦ 6♣','Quatro cartas do mesmo valor.'],
  ['Full house','K♠ K♥ K♣ 4♠ 4♦','Uma trinca mais um par.'],
  ['Flush','A♦ J♦ 8♦ 5♦ 2♦','Cinco cartas do mesmo naipe.'],
  ['Sequência','9♣ 8♦ 7♥ 6♣ 5♠','Cinco valores consecutivos.'],
  ['Trinca','8♠ 8♥ 8♦ J♣ 3♠','Três cartas do mesmo valor.'],
  ['Dois pares','J♠ J♣ 4♥ 4♦ 9♣','Dois pares de valores diferentes.'],
  ['Um par','7♠ 7♣ K♦ 8♥ 2♣','Duas cartas do mesmo valor.'],
  ['Carta alta','A♣ J♦ 8♠ 5♣ 2♥','A carta mais alta quando não há outra combinação.'],
] as const;

export function PokerCombinations({onClose}:{onClose:()=>void}) {
  return <aside className="poker-combinations" aria-label="Combinações de Poker">
    <header><strong>Combinações</strong><button type="button" className="poker-soft" aria-label="Fechar combinações" onClick={onClose}>×</button></header>
    <ol>{combinations.map(([name,cards,description])=><li key={name}>
      <strong>{name}</strong><span className="poker-examples">{cards.split(' ').map(card=><i key={card} data-red={/[♥♦]/u.test(card)}>{card}</i>)}</span><small>{description}</small>
    </li>)}</ol>
  </aside>;
}
