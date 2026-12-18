import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TABLE_SETTINGS,roomCommandSchema,armPathPoint, ARM_BEATS, ARM_BEAT_MS, ARM_DRAG_CHECKPOINTS, ARM_EVENTS, ARM_MASH_GOAL, ARM_PIN, ARM_SEQUENCE_LENGTH, roomSchema } from '@confrade/shared';
import type { ArcadeSeat, RoomCommand } from '@confrade/shared';
import { MemoryRoomRepository } from '../../apps/server/src/rooms/repository.js';
import { advanceArmDuel, createArmDuel, withdrawArmDuel } from '../../apps/server/src/rooms/arm-wrestling.js';
import { RoomService } from '../../apps/server/src/rooms/service.js';
import { MemorySessionStore } from '../../apps/server/src/sessions/store.js';

type Command = RoomCommand extends infer T ? T extends RoomCommand ? Omit<T, 'requestId'> : never : never;

function setup(gameId: 'horse-racing' | 'arm-wrestling' | 'pool') {
  let now = 0;
  const code = 'ABCDEFGH';
  const repository = new MemoryRoomRepository();
  const sessions = new MemorySessionStore();
  const service = new RoomService(repository, sessions, { codeGenerator: () => code, now: () => now });
  const host = sessions.connect(null, 'host').session;
  const guest = sessions.connect(null, 'guest').session;
  const act = (input: Command, actor = host, requestId = randomUUID()) =>
    service.execute(actor, actor.socketId, { ...input, requestId } as RoomCommand).response;
  const snap = () => roomSchema.parse(service.snapshot(code));
  const tick = () => {
    const deadline = service.deadline(code)!;
    now = deadline.at;
    expect(service.expire(code, deadline.key)).toBe(true);
  };
  act({ action: 'create', nickname: 'Mestre', gameId });
  act({ action: 'join', code, nickname: 'Visitante' }, guest);
  return { act, snap, tick, host, guest, room: repository.get(code)!, setTime: (time: number) => { now = time; },
    start: (playerIds: string[]) => act({ action: 'start-round', playerIds, expectedRoomRevision: snap().revision }) };
}

describe('minijogos da confraria', () => {
  it('soma apostas repetidas e paga apenas uma vez após a chegada', () => {
    const { act, snap, tick, host, guest, room, start } = setup('horse-racing');
    expect(start([host.id])).toMatchObject({ ok: true });
    const roundId = snap().horseRace!.id;
    const bet = { action: 'horse-bet', roundId, playerId: host.id, horse: 2, amount: 25 } as const;
    expect(act(bet, guest)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
    expect(act({ ...bet, amount: 201 })).toMatchObject({ ok: false, code: 'WAGER_FUNDS' });
    const retryId = randomUUID();
    expect(act(bet, host, retryId)).toMatchObject({ ok: true });
    expect(act(bet, host, retryId)).toMatchObject({ ok: true });
    expect(act(bet).ok).toBe(true);
    expect(act({...bet,horse:15}).ok).toBe(true);
    expect(snap().po?.[host.id]).toBe(125);
    tick(); // Largada automática.
    room.horseRace!.finishOrder = [2, 3, 5, 1, 4,6,7,8,9,10,11,12,13,14,15];
    expect(snap().horseRace).toMatchObject({ phase: 'racing', order: [] });
    expect(snap().horseRace).not.toHaveProperty('finishOrder');
    expect(act(bet)).toMatchObject({ ok: false, code: 'ROUND_NOT_PLAYING' });
    while (snap().horseRace?.phase === 'racing') tick();
    expect(snap().horseRace?.order).toEqual([2, 3, 5, 1, 4,6,7,8,9,10,11,12,13,14,15]);
    expect(snap().horseRace?.bets[0]?.returned).toBe(700);
    expect(snap().po?.[host.id]).toBe(825);
    tick(); // A próxima corrida abre com o mesmo saldo.
    expect(snap().horseRace).toMatchObject({ number: 2, phase: 'betting', bets: [], history: [{ number: 1, order: [2, 3, 5, 1, 4,6,7,8,9,10,11,12,13,14,15] }] });
    expect(snap().po?.[host.id]).toBe(825);
  });

  it('pausa a corrida e devolve o valor ao trocar de jogo com um bilhete ativo', () => {
    const { act, snap, room, host, start, setTime } = setup('horse-racing');
    start([host.id]);
    const race = snap().horseRace!;
    const bet = { action: 'horse-bet', roundId: race.id, playerId: host.id, horse: 1, amount: 10 } as const;
    act({ action: 'pause-table', paused: true });
    setTime(race.deadline! + 1000);
    expect(act(bet)).toMatchObject({ ok: false, code: 'TABLE_PAUSED' });
    act({ action: 'pause-table', paused: false });
    expect(room.horseRace?.deadline).toBe(race.deadline! * 2 + 1000);
    expect(act(bet)).toMatchObject({ ok: true });
    expect(act({ action: 'horse-start', roundId: race.id })).toMatchObject({ ok: true });
    expect(act({ action: 'switch-game', gameId: 'arm-wrestling', confirmEnd: true, expectedRoomRevision: snap().revision })).toMatchObject({ ok: true });
    expect(snap().horseRace).toBeUndefined();
    expect(snap().po?.[host.id]).toBe(200);
    expect(start([host.id])).toMatchObject({ ok: true });
    expect(snap().armDuel?.players[1].nickname).toBe('Brasa, o Ferreiro');
  });

  it('pontua os desafios sorteados em sequências diferentes e valida a identidade de quem joga', () => {
    const { act, snap, tick, host, guest, start, room, setTime } = setup('arm-wrestling');
    act({ action: 'decide', targetId: guest.id, approve: true });
    expect(start([host.id, guest.id, host.id])).toMatchObject({ ok: false, code: 'INVALID_ROSTER' });
    expect(start([host.id, guest.id])).toMatchObject({ ok: true });
    tick();
    const seen = new Set<string>();
    for (let beat = 1; beat <= ARM_BEATS; beat++) {
      const duel = snap().armDuel!;
      const test = duel.challenges![0];
      expect(test.kind).not.toBe(duel.challenges![1].kind);
      seen.add(test.kind);
      const begin = duel.deadline! - ARM_BEAT_MS;
      const command = { action: 'arm-input', roundId: duel.id, playerId: host.id, beat } as const;
      const send = (move: Extract<Command, { action: 'arm-input' }>['move'], elapsed: number) => {
        setTime(begin + elapsed);
        expect(act({ ...command, move })).toMatchObject({ ok: true });
      };
      expect(act({ ...command, move: { kind: 'tap' } }, guest)).toMatchObject({ ok: false, code: 'NOT_A_PLAYER' });
      expect(act({ ...command, beat: beat + 1, move: { kind: 'tap' } })).toMatchObject({ ok: false, code: 'STALE_STATE' });
      switch (test.kind) {
        case 'timing': send({ kind: 'tap' }, test.at); break;
        case 'target': send({ kind: 'tap' }, test.at + 240); break;
        case 'hold': send({ kind: 'press' }, 280); send({ kind: 'release' }, 280 + test.duration); break;
        case 'bar': send({ kind: 'move', position: { x: 35, y: 50 } }, 350); send({ kind: 'drop', position: { x: test.x, y: 50 } }, 620); break;
        case 'drag':
          send({ kind: 'drag-start', position: test.start }, 260);
          ARM_DRAG_CHECKPOINTS.forEach((fraction, index) => send({ kind: 'move', position: armPathPoint(test, fraction) }, 420 + index * 160));
          send({ kind: 'drop', position: test.end }, 930);
          expect(snap().armDuel?.attempts[0].traced).toBe(ARM_DRAG_CHECKPOINTS.length);
          break;
        case 'sequence':
          for (let index = 0; index < ARM_SEQUENCE_LENGTH; index++) send({ kind: 'pad', index }, 250 + index * 220);
          break;
        case 'mash':
          for (let hit = 0; hit < ARM_MASH_GOAL; hit++) send({ kind: 'tap' }, 200 + hit * 105);
          break;
      }
      expect(snap().armDuel?.attempts[0]).toMatchObject({ score: 3 });
      expect(snap().armDuel?.attempts[0]).not.toHaveProperty('lastEvent');
      expect(room.armDuel?.phase).toBe('duel');
      tick();
      tick();
    }
    expect(seen).toEqual(new Set(ARM_EVENTS));
    expect(snap().armDuel).toMatchObject({ phase: 'finished', winnerId: host.id, championId: host.id, pressure: ARM_PIN, deadline: null });
  });

  it('pune uma sequência fora de ordem e um arraste direto que corta a curva', () => {
    const { act, snap, tick, host, guest, start, room, setTime } = setup('arm-wrestling');
    act({ action: 'decide', targetId: guest.id, approve: true });
    start([host.id, guest.id]);
    tick();
    const duel = room.armDuel!;
    duel.challenges = [
      { kind: 'sequence', pads: [{ x: 20, y: 20 }, { x: 20, y: 80 }, { x: 80, y: 20 }, { x: 80, y: 80 }] },
      { kind: 'drag', start: { x: 18, y: 18 }, bend: { x: 5, y: 95 }, end: { x: 82, y: 82 } },
    ];
    const at = duel.deadline! - ARM_BEAT_MS;
    setTime(at + 250);
    expect(act({ action: 'arm-input', roundId: duel.id, playerId: host.id, beat: 1, move: { kind: 'pad', index: 1 } })).toMatchObject({ ok: true });
    expect(act({ action: 'arm-input', roundId: duel.id, playerId: guest.id, beat: 1, move: { kind: 'drag-start', position: { x: 18, y: 18 } } }, guest)).toMatchObject({ ok: true });
    setTime(at + 750);
    expect(act({ action: 'arm-input', roundId: duel.id, playerId: guest.id, beat: 1, move: { kind: 'drop', position: { x: 82, y: 82 } } }, guest)).toMatchObject({ ok: true });
    expect(snap().armDuel?.phase).toBe('feedback');
    expect(snap().armDuel?.attempts.map(attempt => attempt.score)).toEqual([0, 0]);
  });

  it('mantém uma chave de cinco participantes com avanços diretos até o campeão', () => {
    const players: ArcadeSeat[] = Array.from({ length: 5 }, (_, index) => ({
      id: randomUUID(), nickname: 'Jogador '+index, kind: 'human', withdrawn: false,
    }));
    const duel = createArmDuel(players, 1, 1000);
    const champions = new Set<string>();
    for (let match = 0; match < players.length - 1; match++) {
      if (match) advanceArmDuel(duel, duel.deadline!);
      expect(duel.phase).toBe('ready');
      const winner = duel.players[0];
      withdrawArmDuel(duel, duel.players[1].id, duel.deadline!);
      expect(duel.winnerId).toBe(winner.id);
      champions.add(winner.id);
    }
    expect(duel.bracket.filter(match => match.state === 'bye')).toHaveLength(3);
    expect(duel.bracket.filter(match => match.state === 'done')).toHaveLength(4);
    expect(duel.championId).toBe(duel.bracket.at(-1)?.winnerId);
    expect(champions.has(duel.championId!)).toBe(true);
    expect(duel.deadline).toBeNull();
  });
});

it('mantém o mesmo desafio para os dois até desempatar',()=>{
 const duel=createArmDuel(['Lia','Bia'].map(nickname=>({id:randomUUID(),nickname,kind:'human' as const,withdrawn:false})),1,0);
 duel.phase='feedback';duel.beat=7;duel.pressure=0;
 for(let i=0;i<4;i++){
  advanceArmDuel(duel,duel.deadline!);
  expect(duel.challenges?.[0]).toEqual(duel.challenges?.[1]);
  duel.attempts[0].score=i===3?3:1;duel.attempts[1].score=1;
  advanceArmDuel(duel,duel.deadline!);
 }
 advanceArmDuel(duel,duel.deadline!);
 expect(duel.championId).toBe(duel.players[0].id);
});

describe('Torneio de Sinuca',()=>{
 function cup(size:6|8|10|12){
  const ctx=setup('pool');
  const {act,host,snap}=ctx;
  expect(act({action:'configure-pool',size}).ok).toBe(true);
  const settings=structuredClone(DEFAULT_TABLE_SETTINGS);
  settings.order='manual';settings.bets.pool={enabled:true,amount:10};
  expect(act({action:'configure-shared-table',settings}).ok).toBe(true);
  for(let i=1;i<size;i++)expect(act({action:'add-npc',nickname:'Jogador '+i}).ok).toBe(true);
  const ids=[host.id,...snap().npcs.map(n=>n.id)];
  const command={action:'start-round',playerIds:ids,expectedRoomRevision:snap().revision} as const;
  roomCommandSchema.parse({...command,requestId:randomUUID()});
  expect(act(command).ok).toBe(true);
  return {...ctx,ids};
 }
 it('separa as três mesas e paga uma única entrada por participante',()=>{
  const {act,room,snap,tick,guest,ids}=cup(12);
  expect(snap().poolCup?.tables).toHaveLength(3);
  expect(snap().tablePot?.amount).toBe(120);
  const win=(index:number)=>{
   const a=room.poolCup!.tables[index]!;
   a.group=0;
   for(const b of a.balls)b.out=b.n!==0&&b.n!==8;
   Object.assign(a.balls[0]!,{x:400,y:180});
   Object.assign(a.balls[8]!,{x:400,y:75});
   const input={action:'arena',roundId:a.id,rev:a.rev,move:{type:'shoot',angle:-Math.PI/2,power:45,x:400,y:180}} as const;
   expect(act(input,guest).ok).toBe(false);
   expect(act(input).ok).toBe(true);
   expect(act(input).ok).toBe(false);
   expect(a.winners).toEqual([0,2]);
  };
  win(0);
  expect(snap().poolCup?.tables[1]?.rev).toBe(1);
  expect(snap().tablePot?.settled).toBe(false);
  win(1);win(2);tick();
  expect(snap().poolCup?.finalists).toEqual([0,2,4]);
  for(let i=0;i<3;i++){
   win(0);
   if(i===2)room.poolCup!.teams[0]!.fouls=1;
   tick();
  }
  const result=snap();
  expect(result.poolCup?.stage).toBe('finished');
  expect(result.tablePot?.winners).toEqual(ids.slice(4,6).concat(ids.slice(8,10)));
  expect(ids.reduce((sum,id)=>sum+result.po![id]!,0)).toBe(2400);
  expect(result.po![ids[4]!]).toBe(220);
 });
 it.each([6,8,10] as const)('reembolsa o torneio de %i ao encerrar',size=>{
  const {act,snap,ids}=cup(size);
  expect(snap().poolCup?.tables.length).toBe(size===6?1:2);
  expect(act({action:'end-match'}).ok).toBe(true);
  expect(snap().poolCup?.stage).toBe('cancelled');
  expect(ids.every(id=>snap().po?.[id]===200)).toBe(true);
 });
});

it('abre três duelos simultâneos com as cores definidas pelo anfitrião',()=>{
 const {act,host,snap}=setup('pool');
 expect(snap().poolSize).toBe(3);
 for(let i=1;i<=5;i++)expect(act({action:'add-npc',nickname:'NPC '+i}).ok).toBe(true);
 const ids=[host.id,...snap().npcs.map(npc=>npc.id)];
 const poolTables=Array.from({length:3},(_,index)=>({
  number:index+1,
  teams:[
   {ids:[ids[index*2]!],color:'violet'},
   {ids:[ids[index*2+1]!],color:'green'},
  ] as [{ids:string[];color:'violet'},{ids:string[];color:'green'}],
 }));
 expect(act({action:'start-round',playerIds:ids,poolTables,expectedRoomRevision:snap().revision}).ok).toBe(true);
 const cup=snap().poolCup!;
 expect(cup.tables.map(table=>table.players.length)).toEqual([2,2,2]);
 expect(cup.tableNumbers).toEqual([1,2,3]);
 expect(cup.teams[0]?.color).toBe('violet');
});
