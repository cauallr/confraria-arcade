import { randomInt, randomUUID } from 'node:crypto';
import { HORSE_BET_SECONDS, HORSE_FIELD, HORSE_RACE_SECONDS } from '@confrade/shared';
import type { ArcadeSeat, HorseResult, PublicHorseRace } from '@confrade/shared';

export interface HorseRace extends PublicHorseRace {
  finishOrder: number[];
  tick: number;
}

export function createHorseRace(players: ArcadeSeat[], number: number, now: number, history: HorseResult[] = []): HorseRace {
  return {
    id: randomUUID(), number, players, phase: 'betting', deadline: now + HORSE_BET_SECONDS * 1000,
    bets: [], order: [], history, finishOrder: [], progress: HORSE_FIELD.map(() => 0), tick: 0, cancelled: false,
  };
}

const weights = [44, 22, 15, 11, 8];
const multipliers = [2, 4, 6, 8, 12];

export function horsePayout(horse: number, amount: number) {
  return amount * multipliers[horse - 1]!;
}

function finishOrder() {
  const field = HORSE_FIELD.map(({ number }) => ({ number, chance: weights[number - 1]! }));
  const order: number[] = [];
  while (field.length) {
    let draw = randomInt(field.reduce((sum, horse) => sum + horse.chance, 0));
    const index = field.findIndex(horse => (draw -= horse.chance) < 0);
    order.push(field.splice(index, 1)[0]!.number);
  }
  return order;
}

export function startHorseRace(race: HorseRace, now: number) {
  race.phase = 'racing';
  race.finishOrder = finishOrder();
  race.deadline = now + 1000;
}

export function advanceHorseRace(race: HorseRace, now: number) {
  if (race.phase === 'betting') {
    startHorseRace(race, now);
    return;
  }
  if (race.phase !== 'racing') return;
  race.tick++;
  if (race.tick === HORSE_RACE_SECONDS) {
    race.phase = 'finished';
    race.deadline = null;
    race.order = [...race.finishOrder];
    race.history = [...race.history, { number: race.number, order: [...race.order] }].slice(-12);
    race.progress = HORSE_FIELD.map(horse => 100 - 3 * race.order.indexOf(horse.number));
    return;
  }
  const stepsLeft = HORSE_RACE_SECONDS - race.tick;
  race.progress = race.progress.map((position, index) => {
    const rank = race.finishOrder.indexOf(index + 1);
    const stride = Math.round((100 - 3 * rank - position) / (stepsLeft + 1));
    return Math.min(88 - stepsLeft, position + Math.max(3, stride + randomInt(-6, 7)));
  });
  race.deadline = now + 1000;
}

export function cancelHorseRace(race: HorseRace) {
  if (race.phase === 'finished') return;
  race.phase = 'finished';
  race.cancelled = true;
  race.deadline = null;
}

export function publicHorseRace(race: HorseRace): PublicHorseRace {
  const { id, number, phase, deadline, players, progress, bets, order, history, cancelled } = race;
  return { id, number, phase, deadline, players: players.map(seat => ({ ...seat })), progress: [...progress],
    bets: bets.map(bet => ({ ...bet })), order: [...order], history: history.map(entry => ({ ...entry, order: [...entry.order] })), cancelled };
}
