import { useState } from 'react';
import { DEFAULT_POKER_PO, minimumPokerStack, pokerChipsSchema } from '@confrade/shared';
import type { PublicPoker, Room } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import { po } from './PokerStage.js';

export function PokerBalances({ room, poker, rooms, disabled }: { room: Room; poker: PublicPoker; rooms: RoomsModel; disabled: boolean }) {
  const practice=room.tableSettings?.bets.poker.enabled===false;
  const unit=practice?'fichas':'PO';
  const host = practice && rooms.participantId === room.hostId;
  const players = new Map(poker.players.filter(seat => !seat.withdrawn).map(({id,nickname,stack}) => [id, {id,nickname,stack}]));
  const queue = room.pokerQueue ?? [];
  for (const id of [...new Set([...(room.pokerParticipants ?? []), ...queue])]) {
    const member = room.members.find(entry => entry.id === id) ?? room.npcs.find(entry => entry.id === id);
    if (member && !players.has(id)) players.set(id, {
      id, nickname: member.nickname, stack: practice?Math.max(DEFAULT_POKER_PO,minimumPokerStack(poker.settings)):room.pokerFunds?.[id] ?? DEFAULT_POKER_PO,
    });
  }
  const [selected, setSelected] = useState('');
  const [input, setInput] = useState('');
  const seat = players.get(selected) ?? players.values().next().value;
  const amount = pokerChipsSchema.safeParse(Number(input));
  const valid = amount.success && amount.data > 0;
  function adjust(sign: number) {
    if (!seat || !valid) return;
    void rooms.command({ action: 'poker-adjust', playerId: seat.id, delta: sign * amount.data });
    setInput('');
  }
  return <section className="poker-ledger" aria-label="Fichas da mesa">
    {host && seat && <details>
      <summary>Ajustar {unit}</summary>
      <p>As alterações nos assentos em jogo entram no saldo ao final da mão.</p>
      <div className="poker-ledger-fields">
        <label>Jogador<select value={seat.id} onChange={event => setSelected(event.target.value)}>
          {[...players.values()].map(seat => <option key={seat.id} value={seat.id}>{seat.nickname}</option>)}
        </select></label>
        <label>Quantidade de {unit}<input type="number" inputMode="numeric" step="1" min="1" max="1000000000"
          value={input} onChange={event => setInput(event.target.value)}/></label>
      </div>
      <div className="poker-moves">
        <button type="button" className="poker-call" disabled={disabled || !valid} onClick={() => adjust(1)}>Adicionar {unit}</button>
        <button type="button" className="poker-soft" disabled={disabled || !valid || amount.data > seat.stack + (room.pokerAdjustments?.[seat.id] ?? 0)} onClick={() => adjust(-1)}>Retirar {unit}</button>
      </div>
    </details>}
    <ol className="poker-room-balances" aria-label={unit+' por assento'}>{[...players.values()].map(seat => {
      const delta = room.pokerAdjustments?.[seat.id] ?? 0;
      return <li key={seat.id}><span>{seat.nickname}</span><strong>{po.format(seat.stack)} {unit}</strong>
        {queue.includes(seat.id) && <small>{room.pokerIncoming?.includes(seat.id) ? 'Entra na próxima partida' : 'Aguardando vaga ou fichas'}</small>}
        {delta !== 0 && <small>{delta > 0 ? '+' : '−'}{po.format(Math.abs(delta))} {unit} após a mão</small>}
      </li>;
    })}</ol>
  </section>;
}
