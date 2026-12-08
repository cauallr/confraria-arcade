import { useEffect, useState } from 'react';
import type { Room } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import './table-flow.css';

type FlowProps = { room: Room; rooms: RoomsModel; disabled: boolean };

export function TablePauseButton({ room, rooms, disabled, className = 'secondary' }: FlowProps & { className?: string }) {
  const flow = room.flow;
  if (!flow || room.hostId !== rooms.participantId || flow.waiting && flow.pausedAt === null) return null;
  const paused = flow.pausedAt !== null;
  const waiting = flow.nextAt !== null;
  const label = waiting ? (paused ? 'Retomar espera' : 'Pausar espera') : (paused ? 'Retomar partida' : 'Pausar partida');
  return <button type="button" className={className} disabled={disabled} aria-label={label} title={label}
    onClick={() => { void rooms.command({ action: 'pause-table', paused: !paused }); }}>
    <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span><span className="table-pause-label">{label}</span>
  </button>;
}

export function TableFlowStatus({ room }: { room: Room }) {
  const { nextAt = null, pausedAt = null, serverTime = 0, waiting } = room.flow ?? {};
  const start = nextAt === null ? 0 : Math.ceil(Math.max(0, nextAt - (pausedAt ?? serverTime)) / 1000);
  const [sample, setSample] = useState<{ at: number; seconds: number }>();
  useEffect(() => {
    if (nextAt === null || pausedAt !== null) return;
    const start = performance.now();
    const delay = nextAt - serverTime;
    const interval = window.setInterval(() => {
      setSample({ at: nextAt, seconds: Math.ceil(Math.max(0, delay - (performance.now() - start)) / 1000) });
    }, 100);
    return () => window.clearInterval(interval);
  }, [nextAt, serverTime, pausedAt]);
  if (nextAt !== null) {
    const seconds = pausedAt !== null ? start : sample?.at === nextAt ? sample.seconds : start;
    return <span className="table-flow-status" role="timer" aria-label="Tempo até a próxima partida">
      {pausedAt !== null ? 'Espera pausada' : 'Próxima em'} <strong>{seconds}s</strong>
    </span>;
  }
  if (pausedAt !== null) return <span className="table-flow-status" role="status">Partida pausada</span>;
  if (waiting) return <span className="table-flow-status" role="status">
    {room.poker ? 'Aguardando jogadores com PO' : 'Aguardando jogadores para reiniciar'}
  </span>;
  return null;
}
