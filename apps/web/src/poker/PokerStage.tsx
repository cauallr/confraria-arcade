import type { CSSProperties, ReactNode } from 'react';
import type { Card, PokerSeat, PublicPoker } from '@confrade/shared';
import { TableIdentity } from '../game/TableSocial.js';
import dealerArt from '../assets/poker-dealer.webp';

const suits = { clubs: ['♣', 'paus'], diamonds: ['♦', 'ouros'], hearts: ['♥', 'copas'], spades: ['♠', 'espadas'] };
export const po = new Intl.NumberFormat('pt-BR');

export function PokerCard({ card, order = 0, small = false, highlighted=false }: { card?: Card | undefined; order?: number; small?: boolean;highlighted?:boolean }) {
  return <span className="poker-card" data-red={card?.suit === 'diamonds' || card?.suit === 'hearts'}
    data-hidden={!card} data-small={small} data-highlighted={highlighted} style={{ '--deal-order': order } as CSSProperties}
    role="img" aria-label={card ? 'Carta ' + card.rank + ' de ' + suits[card.suit][1] : 'Carta oculta'}>
    {card ? <><b>{card.rank}<small>{suits[card.suit][0]}</small></b><i aria-hidden="true">{suits[card.suit][0]}</i><b aria-hidden="true">{card.rank}</b></>
      : <i aria-hidden="true">✧</i>}
  </span>;
}

const values = [1000, 500, 100, 50, 25, 10, 5, 1];
export function Chip({ value }: { value: number }) {
  const color = value >= 500 ? 'violet' : value >= 100 ? 'gold' : value >= 25 ? 'jade' : value >= 5 ? 'wine' : 'ivory';
  return <span className="poker-chip" data-color={color} aria-hidden="true">{value}</span>;
}

function ChipStack({ value, size = 'table' }: { value: number; size?: 'table' | 'flight' }) {
  let remaining = value;
  const chips: number[] = [];
  for (const denomination of values) {
    const count = Math.min(4 - chips.length, Math.floor(remaining / denomination));
    chips.push(...Array<number>(count).fill(denomination));
    remaining %= denomination;
  }
  return <span className="poker-chip-stack" data-size={size} aria-hidden="true">{chips.map((chip, index) =>
    <span key={index} style={{ '--chip-order': index } as CSSProperties}><Chip value={chip}/></span>
  )}</span>;
}

const places = [
  [37, 89], [25, 78], [16, 74], [10, 52], [19, 32],
  [30, 24], [70, 24], [81, 32], [90, 52], [84, 74], [69, 82],
] as const;
const two = [[25, 78], [75, 78]] as const;

const moves = { deal: 'Distribuindo', fold: 'Fold', check: 'Passou', call: 'Pagou', bet: 'Apostou', raise: 'Aumentou', result: 'Resultado' };

export function PokerStage({ poker, viewer, children, highlighted=[], unit }: {
  poker: PublicPoker; viewer: string | null; children: ReactNode; highlighted?:Card[]; unit:string;
}) {
  const pivot = Math.max(0, poker.players.findIndex(seat => seat.id === viewer));
  const seats = [...poker.players.slice(pivot), ...poker.players.slice(0, pivot)];
  const position = (index: number) => seats.length === 2 ? two[index]! : places[Math.floor(index * places.length / seats.length)]!;
  const source = seats.findIndex(seat => seat.id === poker.event.playerId);
  const flight = source >= 0 && poker.phase === 'collecting' && poker.event.amount > 0;
  const pot = poker.pot - (flight ? poker.event.amount : 0);
  const acting = poker.phase === 'acting';
  const action=poker.lastAction;
  const house = poker.settings.mode === 'house';

  function seatBadges(seat: PokerSeat) {
    if (house) return '';
    return [
      seat.id === poker.buttonId ? 'D' : '',
      seat.id === poker.smallId ? 'SB' : '',
      seat.id === poker.bigId ? 'BB' : '',
    ].filter(Boolean).join(' · ');
  }

  return <section className="poker-stage" aria-label="Mesa de Poker" data-opening={poker.phase === 'opening'}>
    <div className="poker-spotlight" aria-hidden="true"/>
    <figure className="poker-dealer">
      <img src={dealerArt} alt="Dante, crupiê em estilo anime" width={900} height={675}/>
      <figcaption>Dante <small>Crupiê</small></figcaption>
    </figure>
    <div className="poker-felt" aria-hidden="true"><i>♠</i></div>
    <span className="poker-table-deck" aria-hidden="true">✧</span>
    <div className="poker-community">
      {house && <div className="poker-house-hand" aria-label="Cartas da banca">
        {[0, 1].map(index => <PokerCard key={poker.dealer[index] ? 'show' + index : 'back' + index} card={poker.dealer[index]} small order={index}/>)}
      </div>}
      <div className="poker-board" aria-label="Cartas comunitárias">
        {['Flop', 'Flop', 'Flop', 'Turn', 'River'].map((street, index) => <div className="poker-board-slot" key={index} aria-label={street + ' ' + (index + 1)}>
          {poker.board[index] ? <PokerCard card={poker.board[index]} order={index < 3 ? index : 0} highlighted={highlighted.some(card=>card.rank===poker.board[index]?.rank&&card.suit===poker.board[index]?.suit)}/> : <><span aria-hidden="true">♠</span><small>{index === 1 ? 'FLOP' : index > 2 ? street.toUpperCase() : ''}</small></>}
        </div>)}
      </div>
      <div className="poker-pot" data-paying={poker.phase === 'result'}>
        {pot > 0 && <ChipStack value={pot}/>}
        <span><small>{house ? 'EM JOGO' : 'POTE'}</small><strong>{po.format(pot)} <small>{unit}</small></strong></span>
      </div>
    </div>
    {flight && <span key={poker.handId + ':' + poker.revision} className="poker-chip-flight" style={{
      '--seat-x': (position(source)[0] + (position(source)[0] < 50 ? -3.5 : 3.5)) + '%',
      '--seat-y': (position(source)[1] * .78 + 60 * .22) + '%',
      '--compact-x': (50 + (source % 5 - (Math.min(5, seats.length - Math.floor(source / 5) * 5) - 1) / 2) * 18) + '%',
      '--compact-i': Math.floor(source / 5),
    } as CSSProperties}><ChipStack value={poker.event.amount} size="flight"/><b>{moves[poker.event.type]} {po.format(poker.event.amount)} {unit}</b></span>}
    {(poker.phase === 'opening' || poker.phase === 'result') && seats.map((seat, index) => {
      const [x, y] = position(index);
      const style = { '--seat-x': x + '%', '--seat-y': y + '%', '--seat-deal-delay': index * 39 + 'ms' } as CSSProperties;
      if (poker.phase === 'opening' && seat.hidden) {
        return <span className="poker-deal-flights" key={poker.handId + seat.id} style={style} aria-hidden="true"><i>✧</i><i>✧</i></span>;
      }
      if (poker.winnerIds.includes(seat.id)) {
        return <span className="poker-award-flight" key={seat.id} style={style} aria-hidden="true"><ChipStack value={seat.payout} size="flight"/></span>;
      }
      return null;
    })}
    {action&&(action.type==='bet'||action.type==='raise')&&<div key={action.id} className="poker-bet-callout" role="status">
      <strong>{action.type==='raise'?'Aposta aumentada':'Nova aposta'}</strong><span>{po.format(action.total)} {unit}</span>
    </div>}
    <ol className="poker-seats" aria-label="Ordem dos assentos">
      {seats.map((seat, index) => {
        const [x, y] = position(index);
        const isTurn = acting && seat.id === poker.actorId;
        const win = poker.winnerIds.includes(seat.id);
        const cue=action?.playerId===seat.id?action:null;
        const markers = seatBadges(seat);
        return <li key={seat.id} className="poker-seat" aria-current={isTurn ? 'step' : undefined}
          data-active={isTurn} data-folded={seat.folded} data-winner={win} data-viewer={seat.id === viewer} data-side={x > 50 ? 'right' : 'left'}
          style={{
            '--seat-x': x + '%', '--seat-y': y + '%', '--seat-deal-delay': index * 39 + 'ms',
            '--player-to-table-x': (50 - x) + 'cqw', '--player-to-table-y': (y - 61) + 'cqh',
          } as CSSProperties}>
          <div className="poker-seat-portrait"><TableIdentity id={seat.id} nickname={seat.nickname} index={index}/></div>
          <div className="poker-seat-plate">
            <strong>{seat.nickname}</strong><span>{po.format(seat.stack)} <small>{unit}</small></span>
            {markers && <sub aria-label={markers.replace('SB','blind pequeno').replace('BB','blind grande').replace(/^D/,'botão')}>{markers}</sub>}
          </div>
          {seat.id !== viewer && (seat.cards.length > 0 || !seat.folded && seat.hidden > 0) && <div className="poker-seat-cards">
            {seat.cards.length ? seat.cards.map((card, i) => <PokerCard key={card.rank + card.suit} card={card} small order={i}/>)
              : Array.from({ length: seat.hidden }, (_, i) => <PokerCard key={i} small order={i}/>)}
          </div>}
          {cue&&<div className="poker-action-cue" data-action={cue.type} key={cue.id}>
            <strong>{moves[cue.type]}{cue.amount>0?' '+po.format(cue.amount)+' '+unit:''}</strong>
            {cue.type==='check'&&<span className="poker-double-tap" aria-hidden="true">👊<i/><i/></span>}
          </div>}
          {poker.phase === 'result' && seat.outcome && <span className="poker-seat-move" data-win={win}>
            {win ? 'Recebeu ' + po.format(seat.payout) + ' ' + unit : seat.outcome === 'tie' ? 'Empate' : seat.folded ? 'Fold' : seat.outcome === 'refund' ? 'Devolvido' : seat.handName ?? 'Mão encerrada'}
          </span>}
        </li>;
      })}
    </ol>
    {children}
  </section>;
}
