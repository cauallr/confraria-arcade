import { randomInt, randomUUID } from 'node:crypto';
import { shuffle } from '@confrade/game-core';
import { armPathPoint, ARM_BEATS, ARM_BEAT_MS, ARM_DRAG_CHECKPOINTS, ARM_EVENTS, ARM_MASH_GOAL, ARM_PIN, ARM_SEQUENCE_LENGTH, ARM_ZONE_MS } from '@confrade/shared';
import type { ArcadeSeat, ArmAttempt, ArmBracketMatch, ArmChallenge, ArmDrag, ArmMove, ArmPoint, PublicArmDuel } from '@confrade/shared';

type Events = ArmChallenge['kind'][];
type Attempt = ArmAttempt & { lastEvent: number; startedAt: number };
export interface ArmDuel extends Omit<PublicArmDuel, 'attempts'> {
  attempts: [Attempt, Attempt];
  schedule: [Events, Events];
}

function attempt(): Attempt {
  return { score: null, hits: 0, sequence: 0, traced: 0, dragging: false,
    position: null, heldAt: null, lastEvent: -1_000, startedAt: 0 };
}

function buildBracket(roster: ArcadeSeat[]) {
  const size = 2 ** Math.ceil(Math.log2(roster.length));
  let seeds = [1, 2];
  while (seeds.length < size) {
    const pairTotal = seeds.length * 2 + 1;
    seeds = seeds.flatMap(seed => [seed, pairTotal - seed]);
  }
  const bracket: ArmBracketMatch[] = [];
  for (let round = 1, total = size / 2; total >= 1; round++, total /= 2) {
    for (let position = 0; position < total; position++) {
      const seats = round === 1 ? seeds.slice(position * 2, position * 2 + 2).map(seed => roster[seed - 1]?.id ?? null) : [null, null];
      bracket.push({ round, seats: [seats[0]!, seats[1]!], state: 'waiting', winnerId: null });
    }
  }
  return bracket;
}

function closeSlot(bracket: ArmBracketMatch[], index: number, winner: string | null, state: 'done' | 'bye') {
  const match = bracket[index]!;
  match.state = state;
  match.winnerId = winner;
  const firstHere = bracket.findIndex(candidate => candidate.round === match.round);
  const firstNext = bracket.findIndex(candidate => candidate.round === match.round + 1);
  if (firstNext >= 0) {
    const offset = index - firstHere;
    bracket[firstNext + Math.floor(offset / 2)]!.seats[offset % 2] = winner;
  }
}

function nextMatch(duel: ArmDuel) {
  for (const [index, match] of duel.bracket.entries()) {
    if (match.state !== 'waiting') continue;
    const seats = match.seats.map(id => duel.roster.find(seat => seat.id === id && !seat.withdrawn));
    if (seats[0] && seats[1]) return { index, players: [seats[0], seats[1]] as [ArcadeSeat, ArcadeSeat] };
    closeSlot(duel.bracket, index, seats[0]?.id ?? seats[1]?.id ?? null, 'bye');
  }
  duel.championId = duel.bracket.at(-1)?.winnerId ?? null;
  return null;
}

function schedule(): ArmDuel['schedule'] {
  const first: Events = shuffle([...ARM_EVENTS], randomInt);
  const second: Events = [...first.slice(1), first[0]!];
  for (let attempt = 0; attempt < 14; attempt++) {
    const order = shuffle([...ARM_EVENTS], randomInt);
    if (order.every((event, index) => event !== first[index])) {
      second.splice(0, second.length, ...order);
      break;
    }
  }
  for (let tiebreak = 0; tiebreak < 2; tiebreak++) {
    const options = ARM_EVENTS.filter(kind => kind !== first.at(-1));
    first.push(options[randomInt(options.length)]!);
    const rivals = ARM_EVENTS.filter(kind => kind !== second.at(-1) && kind !== first.at(-1));
    second.push(rivals[randomInt(rivals.length)]!);
  }
  return [first, second];
}

function beginMatch(duel: ArmDuel, match: NonNullable<ReturnType<typeof nextMatch>>, now: number) {
  duel.id = randomUUID();
  duel.matchIndex = match.index;
  duel.players = match.players;
  duel.bracket[match.index]!.state = 'active';
  duel.phase = 'ready';
  duel.deadline = now + 2600;
  duel.beat = 0;
  duel.challenges = null;
  duel.attempts = [attempt(), attempt()];
  duel.schedule = schedule();
  duel.pressure = 0;
  duel.winnerId = null;
  duel.decidedByDraw = false;
}

export function createArmDuel(players: ArcadeSeat[], number: number, now: number): ArmDuel {
  const bot: ArcadeSeat | null = players.length === 1
    ? { id: randomUUID(), nickname: 'Brasa, o Ferreiro', kind: 'npc', withdrawn: false } : null;
  const roster = bot ? [...players, bot] : players;
  const duel: ArmDuel = {
    id: randomUUID(), number, roster, players: [roster[0]!, roster[1]!], bracket: buildBracket(roster), matchIndex: 0,
    championId: null, botId: bot?.id ?? null, phase: 'ready', deadline: null, beat: 0, challenges: null,
    attempts: [attempt(), attempt()], schedule: [[], []], pressure: 0,
    winnerId: null, decidedByDraw: false, cancelled: false,
  };
  beginMatch(duel, nextMatch(duel)!, now);
  return duel;
}

function challenge(kind: ArmChallenge['kind']): ArmChallenge {
  switch (kind) {
    case 'timing': return { kind, at: randomInt(780, 1860) };
    case 'target': return { kind, at: randomInt(410, 1310), spot: { x: randomInt(12, 89), y: randomInt(13, 88) } };
    case 'hold': return { kind, duration: randomInt(850, 1201) };
    case 'bar': return { kind, x: randomInt(32, 86) };
    case 'mash': return { kind };
    case 'sequence':
      return { kind, pads: shuffle([
        { x: randomInt(15, 37), y: randomInt(17, 36) }, { x: randomInt(64, 85), y: randomInt(16, 39) },
        { x: randomInt(13, 36), y: randomInt(64, 84) }, { x: randomInt(65, 85), y: randomInt(62, 84) },
      ], randomInt) };
    case 'drag': {
      const flipX = randomInt(2) === 1;
      const flipY = randomInt(2) === 1;
      const orient = ({ x, y }: ArmPoint) => ({ x: flipX ? 100 - x : x, y: flipY ? 100 - y : y });
      return {
        kind, start: orient({ x: randomInt(13, 23), y: randomInt(14, 24) }),
        bend: orient(randomInt(2) === 0 ? { x: 5, y: 92 } : { x: 94, y: 8 }),
        end: orient({ x: randomInt(78, 88), y: randomInt(77, 88) }),
      };
    }
  }
}

function distance(a: ArmPoint, b: ArmPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function segmentDistance(point: ArmPoint, from: ArmPoint, to: ArmPoint) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const lengthSquared = x*x + y*y;
  if (!lengthSquared) return distance(point, from);
  const fraction = Math.max(0, Math.min(1, ((point.x - from.x)*x + (point.y - from.y)*y) / lengthSquared));
  return distance(point, { x: from.x + fraction*x, y: from.y + fraction*y });
}

function traceArm(test: ArmDrag, input: Attempt, move: ArmMove, elapsed: number) {
  if (move.kind === 'drag-start' && !input.dragging && distance(move.position, test.start) <= 10) {
    input.dragging = true;
    input.position = test.start;
    input.startedAt = elapsed;
    input.traced = 0;
    input.lastEvent = -1000;
    return true;
  }
  if (!input.dragging || !input.position) return false;
  if (move.kind === 'drag-cancel') {
    input.dragging = false;
    input.position = null;
    input.traced = 0;
    return true;
  }
  if (move.kind !== 'move' && move.kind !== 'drop') return false;
  if (move.kind === 'move' && elapsed - input.lastEvent < 65) return false;
  const from = input.position;
  for (const fraction of ARM_DRAG_CHECKPOINTS.slice(input.traced)) {
    if (segmentDistance(armPathPoint(test, fraction), from, move.position) > 11) break;
    input.traced++;
  }
  input.lastEvent = elapsed;
  input.position = move.position;
  if (move.kind === 'drop') {
    input.dragging = false;
    const near = distance(move.position, test.end);
    input.score = elapsed - input.startedAt < 175 || input.traced < 2 ? 0
      : input.traced === ARM_DRAG_CHECKPOINTS.length ? grade(near, 6, 10, 17) : near <= 12 ? 1 : 0;
  }
  return true;
}

function grade(error: number, perfect: number, great: number, good: number) {
  return error <= perfect ? 3 : error <= great ? 2 : error <= good ? 1 : 0;
}

export function inputArm(duel: ArmDuel, index: 0 | 1, move: ArmMove, now: number) {
  if (duel.phase !== 'duel' || duel.deadline === null || now >= duel.deadline) return false;
  const test = duel.challenges![index];
  const input = duel.attempts[index];
  if (input.score !== null) return false;
  const elapsed = now - (duel.deadline - ARM_BEAT_MS);
  if (elapsed < 0) return false;
  switch (test.kind) {
    case 'timing':
      if (move.kind !== 'tap') return false;
      input.score = grade(Math.abs(test.at - elapsed), ARM_ZONE_MS * .5, ARM_ZONE_MS, ARM_ZONE_MS * 1.65);
      return true;
    case 'target':
      if (move.kind !== 'tap') return false;
      input.score = elapsed < test.at ? 0 : grade(elapsed - test.at, 420, 850, 1450);
      return true;
    case 'hold':
      if (move.kind === 'press' && input.heldAt === null) {
        input.heldAt = elapsed;
        return true;
      }
      if (move.kind !== 'release' || input.heldAt === null) return false;
      input.score = grade(Math.abs(elapsed - input.heldAt - test.duration), 135, 260, 420);
      return true;
    case 'bar':
      if (move.kind !== 'move' && move.kind !== 'drop') return false;
      if (move.kind === 'move' && elapsed - input.lastEvent < 120) return false;
      input.lastEvent = elapsed;
      input.position = { x: move.position.x, y: 50 };
      if (move.kind === 'drop') input.score = grade(Math.abs(move.position.x - test.x), 4.5, 10, 19);
      return true;
    case 'drag':
      return traceArm(test, input, move, elapsed);
    case 'sequence':
      if (move.kind !== 'pad') return false;
      if (move.index !== input.sequence) input.score = 0;
      else if (++input.sequence === ARM_SEQUENCE_LENGTH) input.score = grade(elapsed, 1480, 2320, ARM_BEAT_MS);
      return true;
    case 'mash':
      if (move.kind !== 'tap' || elapsed - input.lastEvent < 42) return false;
      input.lastEvent = elapsed;
      input.hits++;
      if (input.hits === ARM_MASH_GOAL) input.score = 3;
      return true;
  }
}

function finishDuel(duel: ArmDuel, winnerId: string | null, now: number) {
  closeSlot(duel.bracket, duel.matchIndex, winnerId, 'done');
  duel.phase = 'finished';
  duel.winnerId = winnerId;
  duel.deadline = nextMatch(duel) ? now + 4600 : null;
}

function startBeat(duel: ArmDuel, now: number) {
  const beat = duel.beat++;
  duel.phase = 'duel';
  duel.deadline = now + ARM_BEAT_MS;
  duel.challenges = [challenge(duel.schedule[0][beat]!), challenge(duel.schedule[1][beat]!)];
  duel.attempts = [attempt(), attempt()];
}

export function advanceArmDuel(duel: ArmDuel, now: number) {
  if (duel.phase === 'finished') {
    const next = duel.deadline === null ? null : nextMatch(duel);
    if (next) beginMatch(duel, next, now);
    else duel.deadline = null;
    return;
  }
  if (duel.phase === 'duel') {
    for (const [index, state] of duel.attempts.entries()) {
      if (duel.players[index]!.id === duel.botId) state.score = randomInt(1, 4);
      if (state.score === null) {
        const kind = duel.challenges![index]!.kind;
        state.score = kind === 'mash' ? (state.hits >= 12 ? 2 : state.hits >= 7 ? 1 : 0)
          : kind === 'sequence' && state.sequence >= 2 ? 1 : 0;
      }
    }
    duel.pressure = Math.max(-ARM_PIN, Math.min(ARM_PIN, duel.pressure + duel.attempts[0].score! - duel.attempts[1].score!));
    duel.phase = 'feedback';
    duel.deadline = now + 740;
    return;
  }
  if (duel.beat >= ARM_BEATS && (duel.pressure !== 0 || duel.beat === ARM_BEATS + 2)) {
    duel.decidedByDraw = duel.pressure === 0;
    const side = duel.pressure === 0 ? randomInt(2) as 0 | 1 : duel.pressure > 0 ? 0 : 1;
    finishDuel(duel, duel.players[side].id, now);
  } else {
    startBeat(duel, now);
  }
}

export function withdrawArmDuel(duel: ArmDuel, id: string, now: number) {
  const seat = duel.roster.find(player => player.id === id);
  if (!seat || seat.withdrawn) return;
  seat.withdrawn = true;
  if (duel.phase !== 'finished' && duel.players.includes(seat)) {
    finishDuel(duel, duel.players.find(player => !player.withdrawn)?.id ?? null, now);
  }
}

export function cancelArmDuel(duel: ArmDuel) {
  if (duel.phase === 'finished' && duel.deadline === null) return;
  duel.phase = 'finished';
  duel.deadline = null;
  duel.cancelled = true;
}

export function publicArmDuel(duel: ArmDuel): PublicArmDuel {
  const { schedule: _schedule, attempts, ...state } = duel;
  void _schedule;
  const views = attempts.map(({ lastEvent, startedAt, ...view }) => {
    void lastEvent;
    void startedAt;
    return view;
  });
  return { ...structuredClone(state), attempts: [views[0]!, views[1]!] };
}
