import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { ARM_BEAT_MS, ARM_MASH_GOAL, ARM_SEQUENCE_LENGTH, ARM_ZONE_MS } from '@confrade/shared';
import type { ArmAttempt, ArmChallenge as Challenge, ArmMove, ArmPoint } from '@confrade/shared';
import { ArmDragRoute } from './ArmDragRoute.js';

const challengeTitles = {
  timing: 'Acerte a barra', hold: 'Segure e solte', target: 'Toque no alvo',
  bar: 'Alinhe a barra', drag: 'Siga a trajetória', mash: 'Aperte sem parar', sequence: 'Toque na ordem',
};
const labels = {
  timing: 'Aperte quando o marcador passar pela faixa luminosa.',
  hold: 'Segure o botão e solte quando o anel fechar.',
  target: 'Encontre e toque no botão assim que ele aparecer.',
  bar: 'Arraste a barra até a marca e solte.',
  drag: 'Segure a peça, atravesse a curva e solte no outro lado.',
  mash: 'Aperte várias vezes antes que o tempo acabe.',
  sequence: 'Toque nos botões de 1 a 4, na ordem.',
};
const clamp = (value: number) => Math.min(100, Math.max(0, value));
const pointStyle = (point: ArmPoint): CSSProperties => ({ left: point.x+'%', top: point.y+'%' });

export function ArmChallenge({ test, attempt, elapsed, armed, observe, shortcuts, send }: {
  test: Challenge; attempt: ArmAttempt; elapsed: number; armed: boolean; observe: boolean; shortcuts: boolean;
  send: (move: ArmMove) => void;
}) {
  const [local, setLocal] = useState<ArmPoint>();
  const [pendingHold, setPendingHold] = useState<number>();
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ id: number; offset: ArmPoint } | undefined>(undefined);
  const arena = useRef<HTMLDivElement>(null);
  const recent = useRef(-Infinity);
  const action = useRef<HTMLButtonElement>(null);
  const canPlay = armed && !observe && attempt.score === null;
  const cursor = local ?? attempt.position ?? (test.kind === 'drag' ? test.start : { x: 15, y: 50 });
  const heldAt = attempt.heldAt ?? pendingHold;
  const held = test.kind === 'hold' && heldAt !== undefined ? Math.min(1, Math.max(0, (elapsed - heldAt) / test.duration)) : 0;
  const targetReady = test.kind === 'target' && elapsed >= test.at;
  const inside = test.kind === 'timing' && Math.abs(elapsed - test.at) <= ARM_ZONE_MS;

  useEffect(() => {
    if (!canPlay || !shortcuts || (test.kind !== 'timing' && test.kind !== 'mash')) return;
    const perform = (event: globalThis.KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || document.querySelector('dialog[open], [role="dialog"]')) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target !== action.current && target?.closest('button, input, select, textarea, summary, a, [contenteditable]')) return;
      event.preventDefault();
      action.current?.click();
    };
    window.addEventListener('keydown', perform);
    return () => window.removeEventListener('keydown', perform);
  }, [canPlay, shortcuts, test.kind]);

  function tap() {
    if (!canPlay || performance.now() - recent.current < 56) return;
    recent.current = performance.now();
    send({ kind: 'tap' });
  }
  function hold() {
    if (!canPlay || heldAt !== undefined) return;
    setPendingHold(elapsed);
    send({ kind: 'press' });
  }
  function release() {
    if (canPlay && heldAt !== undefined) send({ kind: 'release' });
  }
  function move(point: ArmPoint, finish = false) {
    if (!canPlay) return;
    setLocal(point);
    const interval = test.kind === 'drag' ? 88 : 180;
    if (finish || performance.now() - recent.current >= interval) {
      recent.current = performance.now();
      send({ kind: finish ? 'drop' : 'move', position: point });
    }
  }
  function pointerPosition(event: PointerEvent<HTMLButtonElement>) {
    const bounds = arena.current?.getBoundingClientRect();
    if (!bounds?.height || !bounds.width) return null;
    return { x: 100 * (event.clientX - bounds.left) / bounds.width, y:100 * (event.clientY - bounds.top) / bounds.height };
  }
  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!canPlay || test.kind !== 'drag' || dragging) return;
    const position = pointerPosition(event);
    if (!position) return;
    gesture.current = { id: event.pointerId, offset: { x: position.x - cursor.x, y: position.y - cursor.y } };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    send({ kind: 'drag-start', position: cursor });
  }
  function drag(event: PointerEvent<HTMLButtonElement>, finish = false) {
    const active = gesture.current;
    if (event.pointerId !== active?.id) return;
    const position = pointerPosition(event);
    if (position) move({ x: clamp(position.x - active.offset.x), y: clamp(position.y - active.offset.y) }, finish);
    if (finish) {
      gesture.current = undefined;
      setDragging(false);
    }
  }
  function cancelDrag() {
    if (!gesture.current) return;
    gesture.current = undefined;
    setDragging(false);
    setLocal(undefined);
    if (canPlay) send({ kind: 'drag-cancel' });
  }
  function moveByKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!canPlay || gesture.current) return;
    if (event.key === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (event.repeat) return;
      if (dragging) move(cursor, true);
      else send({ kind: 'drag-start', position: cursor });
      setDragging(!dragging);
      return;
    }
    const step = event.shiftKey ? 9 : 4;
    const directions: Record<string, ArmPoint> = {
      ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step },
    };
    const direction = directions[event.key];
    if (dragging && direction) {
      event.preventDefault();
      move({ x: clamp(cursor.x + direction.x), y: clamp(cursor.y + direction.y) });
    }
  }

  return <div className="arm-challenge" data-kind={test.kind} data-grade={attempt.score ?? undefined}>
    <div className="arm-challenge-copy">
      <h3>{challengeTitles[test.kind]}</h3>
      <p>{labels[test.kind]}</p>
    </div>
    <div className="arm-challenge-field">
      {test.kind === 'timing' && <div className="arm-timing-game" data-hit-window={inside}>
        <div className="arm-reaction-rail" aria-hidden="true">
          <span className="arm-reaction-zone" style={{ left: (test.at - ARM_ZONE_MS) / ARM_BEAT_MS * 100+'%', width: ARM_ZONE_MS * 200 / ARM_BEAT_MS+'%' }}/>
          <span className="arm-reaction-needle" style={{ left: Math.min(100, elapsed / ARM_BEAT_MS * 100)+'%' }}/>
        </div>
        <button type="button" ref={action} disabled={!canPlay} onClick={tap}>Fazer força</button>
      </div>}
      {test.kind === 'hold' && <div className="arm-hold" style={{ '--held': held*100+'%' } as CSSProperties}>
        <button type="button" disabled={!canPlay} data-held={heldAt !== undefined} onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          hold();
        }} onPointerUp={release} onPointerCancel={release} onKeyDown={event => {
          if (event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) hold(); }
        }} onKeyUp={event => {
          if (event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); release(); }
        }}>{held >= 1 ? 'Solte!' : 'Segure'}</button>
      </div>}
      {test.kind === 'target' && <div className="arm-target-board">
        {targetReady ? <button type="button" className="arm-target" style={pointStyle(test.spot)} aria-label="Pegar alvo" disabled={!canPlay} onClick={tap}>◎</button>
          : <span>Aguarde o alvo…</span>}
      </div>}
      {test.kind === 'sequence' && <div className="arm-target-board arm-sequence-board" aria-label="Botões numerados">
        {test.pads.map((point, index) => <button key={index} className="arm-sequence-pad" type="button" style={pointStyle(point)}
          aria-label={`Botão ${index + 1}`} data-hit={attempt.sequence > index} disabled={!canPlay || attempt.sequence > index}
          onClick={() => send({ kind: 'pad', index })}>{index + 1}</button>)}
        <span className="arm-sequence-count">{attempt.sequence}/{ARM_SEQUENCE_LENGTH}</span>
      </div>}
      {test.kind === 'bar' && <div className="arm-bar">
        <span aria-hidden="true" style={{left:test.x+'%'}}/>
        <input type="range" min={0} max={100} aria-label="Arrastar a barra" value={cursor.x} disabled={!canPlay}
          onChange={event => move({ x: Number(event.target.value), y: 50 })}
          onPointerUp={event => move({ x: Number(event.currentTarget.value), y: 50 }, true)}
          onKeyDown={event => { if (event.key === 'Enter') move(cursor, true); }}/>
        {canPlay && <small>Teclado: setas e Enter.</small>}
      </div>}
      {test.kind === 'drag' && <div ref={arena} className="arm-target-board arm-drag-board">
        <ArmDragRoute test={test} traced={attempt.traced}/>
        <span aria-hidden="true" className="arm-drop-zone" style={pointStyle(test.end)}>FIM</span>
        <button className="arm-drag-piece" aria-label="Arrastar peça" aria-pressed={dragging || attempt.dragging}
          style={pointStyle(cursor)} type="button" disabled={!canPlay} onPointerDown={startDrag}
          onPointerMove={event => drag(event)} onPointerUp={event => drag(event, true)} onPointerCancel={cancelDrag}
          onKeyDown={moveByKey}>◆</button>
      </div>}
      {test.kind === 'mash' && <div className="arm-mash" style={{ '--mash': attempt.hits / ARM_MASH_GOAL * 100+'%' } as CSSProperties}>
        <button type="button" ref={action} disabled={!canPlay} aria-label="Apertar rápido" onClick={tap}>
          <span aria-hidden="true">●</span><strong>{attempt.hits}/{ARM_MASH_GOAL}</strong>
        </button>
      </div>}
    </div>
  </div>;
}
