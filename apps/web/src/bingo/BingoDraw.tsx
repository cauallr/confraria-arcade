import { useEffect, useRef, useState } from 'react';
import { BINGO_BALL_COUNT, BINGO_LETTERS, bingoDrawSeconds, bingoLetter } from '@confrade/shared';
import type { PublicBingo } from '@confrade/shared';
import type { SoundModel } from '../audio/useSoundEffects.js';
import cage from '../assets/bingo-cage.webp';

export function BingoBall({ ball, large = false }: { ball?: number | undefined; large?: boolean }) {
  const letter = ball === undefined ? undefined : bingoLetter(ball);
  return <span className="bingo-ball" data-ball={letter} data-size={large ? 'large' : 'small'} aria-hidden="true">
    <span className="bingo-ball-face"><small>{letter ?? '✦'}</small><strong>{ball ?? '–'}</strong></span>
  </span>;
}

function useCountdown(deadline: number | null, serverTime: number) {
  const [sample, setSample] = useState<{ deadline: number; serverTime: number; left: number } | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    const initial = Math.max(0, deadline - serverTime);
    const start = performance.now();
    const timer = window.setInterval(() => {
      setSample({ deadline, serverTime, left: Math.max(0, initial - (performance.now() - start)) });
    }, 100);
    return () => window.clearInterval(timer);
  }, [deadline, serverTime]);
  if (deadline === null) return 0;
  return sample?.deadline === deadline && sample.serverTime === serverTime ? sample.left : Math.max(0, deadline - serverTime);
}

export function BingoDraw({ round, play, connected }: { round: PublicBingo; play: SoundModel['play']; connected: boolean }) {
  const last = round.drawn.at(-1);
  const remaining = useCountdown(round.deadline, round.serverTime);
  const seconds = Math.ceil(remaining / 1000);
  const exhausted = round.drawn.length === BINGO_BALL_COUNT;
  const fast = round.phase === 'drawing' && !exhausted && bingoDrawSeconds(round.settings, round.drawn.length) < round.settings.seconds;
  const rolling = connected && round.phase === 'drawing' && !exhausted && remaining > 0 && remaining < 1150;
  const lastRoll = useRef(-1);

  useEffect(() => {
    if (rolling && lastRoll.current !== round.drawn.length) {
      lastRoll.current = round.drawn.length;
      play('bingo-roll');
    }
  }, [rolling, round.drawn.length, play]);

  const label = round.phase === 'claiming' ? 'Conferindo pedidos' : exhausted ? 'Última chance' : last === undefined ? 'Primeira bola' : fast ? 'Ritmo acelerado' : 'Próxima bola';
  return <section className="bingo-stage" aria-label="Sorteio" data-phase={round.phase} data-rolling={rolling}>
    <div className="bingo-stage-halo" aria-hidden="true" />
    <div className="bingo-stage-plinth" aria-hidden="true" />
    <div className="bingo-stage-props">
      <img src={cage} alt="" className="bingo-cage" width="640" height="640" />
      {rolling&&<div className="cage-orbit" aria-hidden="true">{Array.from({length:9},(_,i)=><i key={i} style={{rotate:(i*40)+'deg'}}/>)}</div>}
      <div className="bingo-ball-pedestal">
        <div className="bingo-ball-drop" key={last ?? 'start'} data-new={last !== undefined}><BingoBall ball={last} large /></div>
        <span className="bingo-ball-base" aria-hidden="true" />
      </div>
    </div>
    <div className="bingo-stage-display">
      <p className="bingo-called" role="status">{last === undefined ? 'Aguardando sorteio' : <>Saiu <strong>{bingoLetter(last)}–{last}</strong></>}</p>
      <div className="bingo-draw-clock" data-phase={round.phase} data-fast={fast}>
        {round.deadline !== null ? <><span>{label}</span><span className="bingo-clock-number">{seconds}s</span></> :
          <span>{round.phase === 'paused' ? 'Sorteio pausado pelo anfitrião' : 'Sorteio encerrado'}</span>}
      </div>
    </div>
  </section>;
}

export function BingoRecent({ drawn }: { drawn: number[] }) {
  const recent = drawn.slice(-5).reverse();
  return <div className="bingo-recent" aria-label="Últimas bolas sorteadas">
    {recent.length ? recent.map(ball => <span key={ball} aria-label={bingoLetter(ball) + ' ' + ball} role="img"><BingoBall ball={ball} /></span>)
      : <span className="bingo-recent-empty">Aguardando a primeira bola</span>}
  </div>;
}

export function BingoBoard({ drawn }: { drawn: number[] }) {
  const called = new Set(drawn);
  const last = drawn.at(-1);
  return <div className="bingo-board">
    <p>{drawn.length} de {BINGO_BALL_COUNT} bolas sorteadas.</p>
    {drawn.length > 0 && <details className="draw-log">
      <summary>Ordem do sorteio · mais recentes primeiro</summary>
      <ol reversed>{drawn.slice().reverse().map(ball =>
        <li key={ball}>{bingoLetter(ball)}–{ball}</li>)}</ol>
    </details>}
    <div className="bingo-board-grid">
      {BINGO_LETTERS.map((letter, column) => <div key={letter} className="bingo-board-row" data-ball={letter}>
        <strong>{letter}</strong>
        {Array.from({ length: 15 }, (_, index) => {
          const ball = column * 15 + index + 1;
          return <span key={ball} data-called={called.has(ball)} data-latest={ball === last}
            aria-label={called.has(ball) ? ball + ' sorteado' : undefined}>{ball}</span>;
        })}
      </div>)}
    </div>
  </div>;
}
