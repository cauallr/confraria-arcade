import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { HORSE_FIELD } from '@confrade/shared';
import type { PublicHorseRace } from '@confrade/shared';
import { drawRaceHorse, raceSilks } from './drawRaceHorse.js';
import './horse-field.css';

const progressBlendMs = 960;
const firstCrossing = 390;
const crossingGap = 175;
const coastMs = 420;
const fieldEnd = firstCrossing + (HORSE_FIELD.length - 1) * crossingGap + coastMs;
const finishPosition = 113;
const interpolate = (left: number, right: number, fraction: number) =>
  left + (right - left) * Math.max(0, Math.min(1, fraction));

type RaceFieldProps = {
  race: PublicHorseRace;
  paused: boolean;
  chosen: number | undefined;
  revealed: boolean;
  onCrossing: () => void;
  onLeadChange: (number: number) => void;
};

export function HorseRaceField({ race, paused, chosen, revealed, onCrossing, onLeadChange }: RaceFieldProps) {
  const track = useRef<HTMLCanvasElement>(null);
  const wake = useRef<() => void>(() => {});
  const latest = useRef({ race, paused, onCrossing, onLeadChange });

  useEffect(() => {
    latest.current = { race, paused, onCrossing, onLeadChange };
    wake.current();
  }, [race, paused, onCrossing, onLeadChange]);

  useEffect(() => {
    const surface = track.current;
    const context = surface?.getContext('2d');
    if (!surface || !context) {
      wake.current = () => { if (latest.current.race.order.length) latest.current.onCrossing(); };
      wake.current();
      return;
    }
    const canvas = surface;
    const ctx = context;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous = 0;
    let strideTime = 0;
    let segmentTime = progressBlendMs;
    let finishTime = fieldEnd;
    let positions = [...latest.current.race.progress];
    let targets = positions;
    let origins = positions;
    let finishOrigins = positions;
    let hadResult = latest.current.race.order.length > 0;
    let announced = hadResult;
    let leaderIndex = -1;

    function draw(now: number) {
      frame = 0;
      const { race, paused, onCrossing, onLeadChange } = latest.current;
      const reduced = preference.matches;
      const delta = previous ? Math.min(now - previous, 45) : 0;
      previous = now;
      const running = race.phase === 'racing';
      const hasResult = race.order.length > 0;
      const cutoff = race.cancelled;
      if (hasResult && !hadResult) {
        finishOrigins = positions;
        finishTime = 0;
        hadResult = true;
      }
      if (running) {
        const next = race.progress.some(Boolean) ? race.progress : race.progress.map(() => 3);
        if (next.some((value, index) => value !== targets[index])) {
          origins = positions;
          targets = next;
          segmentTime = 0;
        }
        if (!paused) segmentTime += delta;
        positions = reduced ? next : origins.map((value, index) => interpolate(value, targets[index]!, segmentTime / progressBlendMs));
        const front = positions.indexOf(Math.max(...positions));
        if (race.progress.some(Boolean) && front !== leaderIndex && (leaderIndex < 0 || positions[front]! - positions[leaderIndex]! >= 1)) {
          leaderIndex = front;
          onLeadChange(HORSE_FIELD[front]!.number);
        }
      } else if (hasResult) {
        if (!paused) finishTime += delta;
        positions = HORSE_FIELD.map(({ number }, index) => {
          const place = race.order.indexOf(number);
          const crossAt = firstCrossing + place * crossingGap;
          const stopAt = finishPosition - place * 1.4;
          if (reduced) return stopAt;
          if (finishTime < crossAt) return interpolate(finishOrigins[index]!, 100, finishTime / crossAt);
          const coasting = Math.min(1, (finishTime - crossAt) / coastMs);
          return interpolate(100, stopAt, 1 - (1 - coasting) ** 2);
        });
        if (!announced && (reduced || finishTime >= firstCrossing)) {
          announced = true;
          onCrossing();
        }
      }
      const gallop = !reduced && (running || hasResult && finishTime < fieldEnd) && !cutoff;
      const idle = !reduced && race.phase === 'betting';
      if (!paused && (gallop || idle)) strideTime += delta;

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelRatio = Math.min(window.devicePixelRatio, 2);
      const pixelWidth = Math.round(width * pixelRatio);
      const pixelHeight = Math.round(height * pixelRatio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const laneHeight = height / HORSE_FIELD.length;
      const scale = Math.max(.15, Math.min(width / 874, laneHeight / 99, .58));
      for (const [index, horse] of HORSE_FIELD.entries()) {
        const place = race.order.indexOf(horse.number);
        const ready = !hasResult || finishTime < firstCrossing + place * crossingGap + coastMs * .8;
        const progress = positions[index] ?? 0;
        const nose = (progress <= 100 ? .151 + progress * .007 : .851 + (progress - 100) * .0065) * width;
        drawRaceHorse(ctx, nose, laneHeight * (index + .5) + 5 * scale, scale, index, strideTime, gallop && ready);
      }

      if (width && height && !paused && (gallop || idle)) frame = requestAnimationFrame(draw);
      else previous = 0;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    wake.current = schedule;
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    preference.addEventListener('change', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener('change', schedule);
      wake.current = () => {};
    };
  }, []);

  const stage = race.cancelled ? 'cancelled' : revealed ? 'finished' : race.phase === 'finished' ? 'finishing' : race.phase;
  const finalStretch = race.phase === 'racing' && Math.max(...race.progress) >= 71;

  return <div className="race-scene" data-stage={stage} data-paused={paused}>
    <div className="race-scene-view" aria-hidden="true">
      {(revealed || finalStretch) && <span>{revealed ? 'Bandeirada' : 'Reta final'}</span>}
      <div className="race-pennant"/>
    </div>
    <div className="race-scene-track" aria-hidden="true">
      <div className="race-lanes">
        {HORSE_FIELD.map((horse, index) => <div key={horse.number} className="race-scene-lane" data-picked={horse.number === chosen}
          data-winner={revealed && horse.number === race.order[0]} style={{ '--silk': raceSilks[index] } as CSSProperties}>
          <span>{horse.number}</span>
          {(revealed||race.phase==='racing')&&<b className="lane-place">{revealed?race.order.indexOf(horse.number)+1:1+race.progress.filter(v=>v>race.progress[index]!).length}º</b>}
        </div>)}
      </div>
      <span className="race-start-gate"/>
      <span className="race-finish-post"/>
      <canvas className="race-scene-canvas" ref={track}/>
    </div>
  </div>;
}
