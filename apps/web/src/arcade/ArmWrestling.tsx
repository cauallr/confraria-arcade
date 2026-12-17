import {DEFAULT_TABLE_PO} from '@confrade/shared';
import { ResultBanner } from '../game/ResultBanner.js';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ARM_BEATS, ARM_BEAT_MS, ARM_PIN } from '@confrade/shared';
import type { PublicArmDuel, Room } from '@confrade/shared';
import type { SoundModel } from '../audio/useSoundEffects.js';
import { TableIdentity } from '../game/TableSocial.js';
import type { RoomsModel } from '../rooms/types.js';
import { Modal } from '../ui/Modal.js';
import { controlsSeat, useArcadeCountdown } from './arcade-controls.js';
import { ArmChallenge } from './ArmChallenge.js';
import './arm-tournament.css';
import {ArmScene} from './ArmScene.js';

const judgeLabels = ['MISS', 'ÓTIMO', 'GREAT', 'PERFECT'];

type DuelProps = { duel: PublicArmDuel; room: Room; rooms: RoomsModel; disabled: boolean; dialogOpen: boolean; sound: SoundModel };

function stageName(duel: PublicArmDuel, round: number) {
  const last = duel.bracket.at(-1)?.round ?? 1;
  return last === round ? 'Final' : last === round + 1 ? 'Semifinais' : last === round + 2 ? 'Quartas de final' : 'Oitavas de final';
}

function ArmBracket({ duel }: { duel: PublicArmDuel }) {
  const rounds = [...new Set(duel.bracket.map(match => match.round))];
  const nick = (id: string | null) => duel.roster.find(seat => seat.id === id)?.nickname;
  return <div className="arm-bracket">
    {rounds.map(round => <section key={round}>
      <h3>{stageName(duel, round)}</h3>
      <ol>{duel.bracket.map((match, index) => match.round === round && <li key={index} data-state={match.state}>
        {match.seats.map((id, side) => <span key={side} data-advanced={!!id && id === match.winnerId}>
          {nick(id) ?? (match.state === 'bye' ? 'Vaga livre' : 'A definir')}
        </span>)}
        {match.state === 'active' && <small>Em duelo</small>}
        {match.state === 'bye' && match.winnerId && <small>Avanço direto</small>}
      </li>)}</ol>
    </section>)}
  </div>;
}

export function ArmWrestling({ duel, room, rooms, disabled, dialogOpen, sound }: DuelProps) {
  const [bracket, setBracket] = useState(false);
  const left = useArcadeCountdown(duel.deadline, room.flow, 32);
  const controllers = duel.players.filter(seat => controlsSeat(room, rooms.participantId, seat, duel.botId));
  const active = duel.phase === 'duel' && left > 0;
  const feedback = duel.phase === 'feedback';
  const finished = duel.phase === 'finished';
  const waitingNext = finished && duel.deadline !== null;
  const ready = duel.phase === 'ready';
  const time = feedback || finished ? ARM_BEAT_MS : Math.min(ARM_BEAT_MS, Math.max(0, ARM_BEAT_MS - left));
  const leader = duel.players[duel.pressure > 0 ? 0 : 1];
  const winner = duel.players.find(seat => seat.id === duel.winnerId);
  const champion = duel.roster.find(seat => seat.id === duel.championId);
  const current = duel.bracket[duel.matchIndex];
  const showBoth = controllers.length !== 1 || finished;
  const previousPhase = useRef(duel.phase);
  const play = sound.play;
  const ownGrade = Math.max(-1, ...duel.players.map((seat, index) => controlsSeat(room, rooms.participantId, seat, duel.botId)
    ? duel.attempts[index]?.score ?? -1 : -1));

  useEffect(() => {
    if (previousPhase.current === duel.phase) return;
    previousPhase.current = duel.phase;
    if (duel.phase === 'duel') play(duel.beat === 1 ? 'announce' : 'draw');
    if (duel.phase==='feedback')play('arm-impact');
    if (duel.phase === 'feedback' && ownGrade >= 0) play(ownGrade >= 2 ? 'play' : ownGrade === 0 ? 'invalid' : 'stand');
    if (duel.phase === 'finished') play(duel.cancelled ? 'cancel' : duel.championId ? 'win' : 'finish');
  }, [duel.phase, duel.beat, duel.cancelled, duel.championId, ownGrade, play]);
  return <section className="arm-tournament" data-phase={duel.phase} data-view={showBoth ? 'both' : 'player'}
    aria-label="Arena de queda de braço">
    {finished && champion && !duel.cancelled && <ResultBanner key={duel.id} names={[champion.nickname]} label="Campeão do torneio" />}
    <header className="arm-tournament-head">
      <div><p>Torneio {duel.number} · {duel.roster.length} duelistas</p>
        <h2>{current ? stageName(duel, current.round) : 'Mesa do Ferreiro'}</h2></div>
      <button type="button" className="secondary" onClick={() => setBracket(true)}>Chave do torneio</button>
    </header>

    <ArmScene active={active} paused={room.flow?.pausedAt!=null} force={winner&&finished?(winner.id===duel.players[0].id?1:-1):duel.pressure/ARM_PIN}/>
    <div className="arm-tournament-pressure">
      <strong>{duel.pressure ? `${leader.nickname} lidera por ${Math.abs(duel.pressure)}` : 'Forças equilibradas'}</strong>
      <div className="arm-balance" data-leading={Math.sign(duel.pressure)} role="meter" aria-label="Pressão do duelo" aria-valuemin={-ARM_PIN} aria-valuemax={ARM_PIN}
        aria-valuenow={duel.pressure}><span style={{ '--pointer': `${50 + 46 * duel.pressure / ARM_PIN}%` } as CSSProperties}/></div>
    </div>

    <div className="arm-event-status" role={active ? undefined : 'status'}>
      {ready ? `Preparem-se · ${Math.ceil(left / 1000)}` : !finished
        ? (duel.beat > ARM_BEATS ? 'Desempate' : `Desafio ${duel.beat} de ${ARM_BEATS}`)
        : duel.cancelled ? 'Torneio encerrado' : waitingNext && winner ? `${winner.nickname} avança · Próximo duelo em ${Math.ceil(left / 1000)}s`
        : champion ? `${champion.nickname} venceu o torneio!` : 'Torneio concluído'}
    </div>
    {duel.decidedByDraw && finished && <p className="arm-draw-note">Confronto decidido por sorteio após dois desempates.</p>}
    <div className="arm-tournament-fields">
      {duel.players.map((seat, index) => {
        const owns = controllers.some(controlled => controlled.id === seat.id);
        const test = duel.challenges?.[index];
        return <article key={seat.id} className="arm-duelist" data-own={owns} aria-label={`Campo de ${seat.nickname}`}>
          <header><TableIdentity id={seat.id} nickname={seat.nickname} index={index} interactive={seat.id !== duel.botId}/><div>
            <h3>{seat.nickname}</h3>{seat.id!==duel.botId&&<small>{room.po?.[seat.id]??DEFAULT_TABLE_PO} PO · </small>}<small>{seat.withdrawn ? 'Desistiu' : owns ? 'Sob seu controle' : seat.id === duel.botId ? 'Ferreiro' : 'Duelista'}</small>
          </div></header>
          {test && !finished ? <ArmChallenge key={duel.beat} test={test} attempt={duel.attempts[index]!} elapsed={time}
            armed={active && !disabled && !dialogOpen && !bracket} observe={!owns} shortcuts={controllers.length === 1}
            send={move => { void rooms.command({ action: 'arm-input', roundId: duel.id, beat: duel.beat, playerId: seat.id, move }); }}/>
            : <div className="arm-duelist-wait">{finished ? seat.id === duel.winnerId ? 'Venceu o duelo' : seat.withdrawn ? 'Desistência' : 'Fim do duelo' : 'Aguardando o primeiro desafio'}</div>}
          {test && !finished && <div className="arm-beat-clock" aria-hidden="true">
            <span style={{ width: Math.max(0, 100 - time / ARM_BEAT_MS * 100)+'%' }}/></div>}
        </article>;
      })}
    </div>
    {!finished && <div className="arm-verdicts" data-view={showBoth ? 'both' : 'player'}>
      {duel.players.map((seat, side) => {
        if (!showBoth && !controllers.some(player => player.id === seat.id)) return null;
        const score = duel.attempts[side]?.score;
        return <div className="arm-verdict-slot" key={seat.id}>
          {score !== null && score !== undefined && <div key={duel.beat} className="arm-verdict" data-score={score} role="status">
            <strong>{judgeLabels[score]}</strong>
            {showBoth && <span>{seat.nickname}</span>}
          </div>}
        </div>;
      })}
    </div>}
    {bracket && <Modal title="Chave do torneio" onClose={() => setBracket(false)}><ArmBracket duel={duel}/></Modal>}
  </section>;
}
