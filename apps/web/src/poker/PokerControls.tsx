import { useEffect, useState } from 'react';
import type { PokerActions, PokerMove, PublicPoker } from '@confrade/shared';
import { Chip, po } from './PokerStage.js';

export function PokerClock({ deadline, serverTime, paused = false }: { deadline: number; serverTime: number; paused?: boolean }) {
  const [sample, setSample] = useState<{ deadline: number; seconds: number }>();
  useEffect(() => {
    if (paused) return;
    const start = performance.now();
    const delay = Math.max(0, deadline - serverTime);
    const timer = window.setInterval(() => setSample({
      deadline, seconds: Math.ceil(Math.max(0, delay - (performance.now() - start)) / 1000),
    }), 120);
    return () => window.clearInterval(timer);
  }, [deadline, serverTime, paused]);
  return <span className="poker-clock">{!paused && sample?.deadline === deadline ? sample.seconds : Math.max(0, Math.ceil((deadline - serverTime) / 1000))}s</span>;
}

function Wager({ wager, unit, disabled, onCommit, onClose }: {
  wager: NonNullable<PokerActions['wager']>; unit:string; disabled: boolean; onCommit: (amount: number) => void; onClose: () => void;
}) {
  const [value, setValue] = useState(String(wager.min));
  const amount = Number(value);
  const valid = Number.isInteger(amount) && amount >= wager.min && amount <= wager.max;
  return <form className="poker-wager" onSubmit={event => { event.preventDefault(); if (valid && !disabled) onCommit(amount); }}>
    <label>Total nesta etapa <span><input type="number" inputMode="numeric" value={value} min={wager.min} max={wager.max} onChange={event => setValue(event.target.value)}/> {unit}</span></label>
    <div className="poker-chip-buttons">{[1, 5, 25, 100].map(chip =>
      <button type="button" key={chip} aria-label={'Adicionar ' + chip + ' ' + unit} disabled={disabled || amount >= wager.max}
        onClick={() => setValue(String(Math.min(wager.max, Math.max(wager.min, amount + chip))))}><Chip value={chip}/></button>
    )}<button className="poker-soft" type="button" disabled={disabled} onClick={() => setValue(String(wager.max))}>All-in</button></div>
    <div className="poker-wager-confirm"><button className="poker-soft" type="button" onClick={onClose}>Voltar</button>
      <button className="poker-gold" type="submit" disabled={!valid || disabled}>{wager.raise ? 'Aumentar para' : 'Apostar'} {po.format(valid ? amount : wager.min)} {unit}</button>
    </div>
  </form>;
}

export function PokerControls({ poker, actions, unit, disabled, onMove }: {
  poker: PublicPoker; actions: PokerActions; unit:string; disabled: boolean; onMove: (move: PokerMove) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing && actions.wager) return <Wager wager={actions.wager} unit={unit} disabled={disabled} onClose={() => setEditing(false)}
    onCommit={total => onMove({ type: 'bet', total })}/>;
  return <div className="poker-moves" role="group" aria-label="Ações de Poker">
    <button className="poker-fold" type="button" disabled={disabled} title="Desistir desta mão" onClick={() => onMove({ type: 'fold' })}><i aria-hidden="true">×</i> Fold</button>
    {actions.check && <button className="poker-soft" type="button" title="Continuar sem pôr fichas" disabled={disabled}
      onClick={() => onMove({ type: 'check' })}><i aria-hidden="true">↦</i> Passar</button>}
    {actions.call > 0 && <button className="poker-call" type="button" disabled={disabled} title={poker.settings.mode === 'house' ? 'Pagar duas vezes a entrada' : 'Igualar a aposta'}
      onClick={() => onMove({ type: 'call' })}><span className="poker-chip" data-color="jade" aria-hidden="true">◈</span> Pagar {po.format(actions.call)} {unit}</button>}
    {actions.wager && <button className="poker-gold" type="button" disabled={disabled} onClick={() => setEditing(true)}>
      <i aria-hidden="true">＋</i>{actions.wager.raise ? 'Aumentar' : 'Apostar'}</button>}
  </div>;
}
