import { BINGO_LETTERS, bingoLetter, bingoLineTargets, bingoProgress, hasBingo } from '@confrade/shared';
import type { ReactNode } from 'react';
import type { BingoSettings, BingoTicket, PublicBingo } from '@confrade/shared';
import { bingoMarkKey } from '../useRooms.js';

type BingoHints = Pick<BingoSettings, 'hintCurrent' | 'hintMissed'>;

function markHints(ticket: BingoTicket, round: PublicBingo, called: ReadonlySet<number>) {
  let current = 0;
  let missed = 0;
  const latest = round.drawn.at(-1);
  if (round.phase === 'finished') return { current, missed };
  for (const ball of ticket.cells) {
    if (ball === null || !called.has(ball) || ticket.marked.includes(ball)) continue;
    if (ball === latest) current += Number(round.settings.hintCurrent);
    else missed += Number(round.settings.hintMissed);
  }
  return { current, missed };
}

export function BingoTicketGrid({ ticket, called, latest, pending, finishes, hints, onMark }: {
  ticket: BingoTicket;
  called?: ReadonlySet<number> | undefined;
  latest?: number | undefined;
  pending?: ReadonlySet<string> | undefined;
  finishes?: ReadonlySet<number> | undefined;
  hints?: BingoHints;
  onMark?: ((ball: number, marked: boolean) => void) | undefined;
}) {
  const marked = new Set(ticket.marked);
  return <div className="bingo-ticket" data-playable={Boolean(onMark)} aria-label={'Cartela ' + ticket.number}>
    <div className="bingo-ticket-heading" aria-hidden="true">{BINGO_LETTERS.map(letter => <span key={letter} data-ball={letter}>{letter}</span>)}</div>
    <div className="bingo-ticket-grid">
      {ticket.cells.map(ball => {
        if (ball === null) return <div key="free" className="bingo-cell bingo-free" aria-label="Centro livre, já marcado"><span aria-hidden="true">✦</span></div>;
        const label = bingoLetter(ball) + ' ' + ball;
        const isMarked = marked.has(ball);
        if (!onMark) return <span key={ball} className="bingo-cell" data-marked={isMarked} aria-label={label + (isMarked ? ', marcado' : '')}>{ball}</span>;
        const available = Boolean(called?.has(ball));
        const isLatest = ball === latest;
        const hint = available && !isMarked
          ? isLatest ? hints?.hintCurrent && 'current' : hints?.hintMissed && 'missed'
          : false;
        const completes = Boolean(hint && finishes?.has(ball));
        const waiting = pending?.has(bingoMarkKey(ticket.id, ball));
        return <button type="button" className="bingo-cell" key={ball} aria-label={label} aria-pressed={isMarked}
          aria-description={completes ? 'Completa o padrão da rodada' : hint === 'missed' ? 'Bola anterior por marcar' : undefined}
          data-marked={isMarked} data-called={available} data-hint={hint || undefined} data-finishes={completes}
          aria-busy={waiting || undefined} aria-disabled={!available || waiting} tabIndex={available ? 0 : -1}
          onClick={() => { if (available && !waiting) onMark(ball, !isMarked); }}><span>{ball}</span></button>;
      })}
    </div>
  </div>;
}

type BingoCardsProps = {
  tickets: BingoTicket[];
  ticket: BingoTicket;
  round: PublicBingo;
  heading: string;
  controller?: ReactNode;
  pending: ReadonlySet<string>;
  connected: boolean;
  disabled: boolean;
  pair: boolean;
  autoMark: boolean;
  onLayout: () => void;
  onSelect: (number: BingoTicket['number']) => void;
  onMark: (card: BingoTicket, ball: number, marked: boolean) => void;
  onClaim: (card: BingoTicket) => void;
};

export function BingoCards({ tickets, ticket, round, heading, controller, pending, connected, disabled, pair, autoMark, onLayout, onSelect, onMark, onClaim }: BingoCardsProps) {
  const called = new Set(round.drawn);
  const latest = round.drawn.at(-1);
  const firstOfPair = Math.floor((ticket.number - 1) / 2) * 2;
  const visible = pair ? tickets.slice(firstOfPair, firstOfPair + 2) : [ticket];
  const canClaim = round.phase === 'drawing' || round.phase === 'claiming';
  return <section className="bingo-card-bank" aria-labelledby="bingo-card-title">
    <div className="bingo-bank-heading">
      <div className="bingo-bank-identity">
        <h2 id="bingo-card-title" className={controller ? 'bingo-visually-hidden' : undefined}>{heading}</h2>
        {controller}
        {latest !== undefined && <span className="bingo-local-call" data-ball={bingoLetter(latest)} title="Última bola sorteada" aria-label={'Última bola ' + bingoLetter(latest) + ' ' + latest}>{bingoLetter(latest)}{latest}</span>}
      </div>
      {tickets.length > 1 && <div className="bingo-bank-navigation">
        <div className="bingo-ticket-tabs" aria-label="Escolher cartela">
          {tickets.map(card => {
            const { current, missed } = markHints(card, round, called);
            const count = current + missed;
            const eligible = hasBingo(card.cells, new Set(card.marked), round.prize, round.settings.linePattern);
            return <button key={card.id} type="button" aria-pressed={card.id === ticket.id}
              aria-label={'Cartela ' + card.number + (eligible ? ', padrão completo' : '')}
              data-eligible={eligible} onClick={() => onSelect(card.number)}>
              <span>{card.number}</span>{count > 0 && <small data-missed={missed > 0} aria-label={count + ' por marcar'}>{count}</small>}
            </button>;
          })}
        </div>
        <button type="button" className="bingo-secondary bingo-layout-toggle" aria-pressed={pair} onClick={onLayout}>
          <span className="bingo-layout-icon" aria-hidden="true" /> Lado a lado
        </button>
      </div>}
    </div>
    <div className="bingo-card-pair">
      {visible.map(card => {
        const primary = card.id === ticket.id;
        const submitted = round.claimants.some(claim => claim.ticketId === card.id);
        const editable = connected && !autoMark && round.phase !== 'finished' && !submitted;
        const marked = new Set(card.marked);
        const ready = canClaim && !submitted && hasBingo(card.cells, marked, round.prize, round.settings.linePattern);
        const finishes = round.prize === 'line' ? bingoLineTargets(card.cells, marked, round.settings.linePattern) : new Set<number>();
        if (round.prize === 'full' && marked.size === 23) {
          const remaining = card.cells.find(ball => ball !== null && !marked.has(ball));
          if (remaining) finishes.add(remaining);
        }
        return <div key={card.id} className="bingo-card-slot" data-primary={primary}>
          {pair && <div className="bingo-slot-bar">
            <strong>Cartela {card.number}</strong>
            {!primary && ready && <button className="bingo-primary" type="button" disabled={disabled}
              aria-label={'Pedir Bingo na cartela ' + card.number} onClick={() => onClaim(card)}>Pedir Bingo</button>}
          </div>}
          <BingoTicketGrid ticket={card} called={called} latest={latest} pending={pending}
            finishes={finishes} hints={round.settings} onMark={editable ? (ball, value) => onMark(card, ball, value) : undefined} />
        </div>;
      })}
    </div>
  </section>;
}

export function BingoClaimButton({ ticket, round, disabled, autoMark, onClaim }: {
  ticket: BingoTicket;
  round: PublicBingo;
  disabled: boolean;
  autoMark: boolean;
  onClaim: () => void;
}) {
  const progress = bingoProgress(ticket.cells, new Set(ticket.marked), round.prize, round.settings.linePattern);
  const target = round.prize === 'line' ? 5 : 24;
  const submitted = round.claimants.some(claim => claim.ticketId === ticket.id);
  const ready = progress === target && !submitted && (round.phase === 'drawing' || round.phase === 'claiming');
  const { current, missed } = markHints(ticket, round, new Set(round.drawn));
  const alerts = [
    current ? 'Bola atual por marcar' : '',
    missed ? missed + (missed === 1 ? ' bola anterior por marcar' : ' bolas anteriores por marcar') : '',
  ].filter(Boolean).join(' · ');
  return <div className="bingo-claim-panel">
    <div className="bingo-card-progress"><span>{round.prize === 'line' ? 'Melhor linha' : 'Cartela cheia'}</span><strong>{progress} / {target}</strong></div>
    <progress className="bingo-progress" max={target} value={progress} aria-label={round.prize === 'line' ? 'Melhor linha' : 'Cartela cheia'} />
    {round.phase !== 'finished' && <><button className="bingo-primary bingo-claim" type="button" disabled={disabled || !ready} onClick={onClaim}>
      <span aria-hidden="true">{submitted ? '✓' : '✦'}</span>{submitted ? 'Cartela em conferência' : 'Pedir Bingo!'}
    </button>
    <p className={alerts && !submitted && !ready && !autoMark ? 'bingo-mark-alert' : undefined} role="status">{
      submitted ? 'Seu pedido foi recebido.' : ready ? 'Padrão completo.' : autoMark ? 'NPC com marcação automática.' : alerts || 'Toque em um número sorteado.'
    }</p></>}
  </div>;
}
