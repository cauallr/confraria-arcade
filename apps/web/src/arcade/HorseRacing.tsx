import { ResultBanner } from '../game/ResultBanner.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { horsePayout, DEFAULT_TABLE_PO, HORSE_FIELD, HORSE_MAX_STAKE, HORSE_MIN_STAKE, horseStakeSchema } from '@confrade/shared';
import type { PublicHorseRace, Room } from '@confrade/shared';
import type { SoundModel } from '../audio/useSoundEffects.js';
import { TableIdentity } from '../game/TableSocial.js';
import type { RoomsModel } from '../rooms/types.js';
import { controlsSeat, useArcadeCountdown } from './arcade-controls.js';
import { HorseRaceField } from './HorseRaceField.js';
import { raceSilks } from './drawRaceHorse.js';
import { VipCrowd } from './VipCrowd.js';
import './horse-vip.css';

const po = new Intl.NumberFormat('pt-BR');
const nameOf = (horse: number) => HORSE_FIELD[horse - 1]!.name;
type Draft = { horse: number | null; amount: string };
const initialDraft: Draft = { horse: null, amount: '10' };

export function HorseRacing({ race, room, rooms, sound, disabled, connected, historyOpen, onHistory }: {
  race: PublicHorseRace; room: Room; rooms: RoomsModel; sound: SoundModel; disabled: boolean; connected: boolean;
  historyOpen: boolean; onHistory: () => void;
}) {
  const [selected, setSelected] = useState<string>();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [ticketOpen, setTicketOpen] = useState(false);
  const [leading, setLeading] = useState<number>();
  const [crossed, setCrossed] = useState(race.phase === 'finished');
  const controllers = race.players.filter(seat => controlsSeat(room, rooms.participantId, seat));
  const player = controllers.find(seat => seat.id === selected) ?? controllers.find(seat => seat.id === rooms.participantId) ?? controllers[0];
  const draft = player ? drafts[player.id] ?? initialDraft : initialDraft;
  const bet = player && race.bets.find(ticket => ticket.playerId === player.id);
  const betting = race.phase === 'betting';
  const running = race.phase === 'racing';
  const finished = race.phase === 'finished' && (crossed || race.cancelled);
  const paused = !connected || room.flow?.pausedAt != null;
  const reveal = useCallback(() => setCrossed(true), []);
  const host = room.hostId === rooms.participantId;
  const seconds = Math.ceil(useArcadeCountdown(betting ? race.deadline : null, room.flow, 150) / 1000);
  const balance = player ? room.po?.[player.id] ?? DEFAULT_TABLE_PO : 0;
  const amount = horseStakeSchema.safeParse(draft.amount.trim() ? Number(draft.amount) : NaN);
  const chosen = draft.horse === null ? undefined : HORSE_FIELD[draft.horse - 1];
  const winner = finished ? race.order[0] : undefined;
  const locked = disabled || !betting || Boolean(bet) || seconds === 0;
  const started = useRef(running);
  const settled = useRef(finished);
  const play = sound.play;
  const history = race.history.filter(entry => finished || entry.number !== race.number).slice().reverse();

  useEffect(() => {
    if (!running || started.current) return;
    started.current = true;
    play('horse-gate');
  }, [running, play]);
  useEffect(() => {
    if (!running || paused || !sound.enabled) return;
    const timer = window.setInterval(() => play('horse-hooves'), 405);
    return () => window.clearInterval(timer);
  }, [running, paused, play, sound.enabled]);
  useEffect(() => {
    if (!finished || settled.current) return;
    settled.current = true;
    if(!race.cancelled)play('crowd');
    play(race.cancelled ? 'cancel' : (bet?.returned ?? 0) > 0 ? 'win' : 'finish');
  }, [finished, race.cancelled, bet?.returned, play]);

  function toggleHistory() {
    if (!historyOpen && matchMedia('(max-width: 639px)').matches) setTicketOpen(false);
    onHistory();
  }
  function toggleTicket() {
    if (!ticketOpen && historyOpen && matchMedia('(max-width: 639px)').matches) onHistory();
    setTicketOpen(open => !open);
  }

  function edit(change: Partial<Draft>) {
    if (player) setDrafts(current => ({ ...current, [player.id]: { ...(current[player.id] ?? initialDraft), ...change } }));
  }

  return <section className="race-vip" aria-label="Camarote do Hipódromo" data-excited={(running || !!winner) && !paused}>
    {winner && !race.cancelled && <ResultBanner key={race.id} names={[nameOf(winner)]} label="Hipódromo" summary={race.order.map((horse,i) => (i+1)+"º "+nameOf(horse)).join(" · ") + (bet ? " • Retorno "+po.format(bet.returned ?? 0)+" PO" : "")} />}
    <VipCrowd excited={running || !!winner} paused={paused}/>
    <HorseRaceField race={race} paused={paused} chosen={bet?.horse ?? chosen?.number}
      revealed={finished && !race.cancelled} onCrossing={reveal} onLeadChange={setLeading}/>

    <div className="vip-race-hud">
      <p>Corrida {race.number}{player && ' · Saldo '+po.format(balance)+' PO'}</p>
      <strong role={betting ? 'timer' : 'status'} aria-label={betting ? 'Tempo para apostar' : undefined}>
        {betting ? `Apostas · ${seconds}s` : winner ? `${nameOf(winner)} venceu a corrida!` : race.cancelled ? 'Corrida cancelada'
          : race.phase === 'finished' ? 'Na linha de chegada…' : leading ? `${nameOf(leading)} está na frente.` : 'Em corrida'}
      </strong>
      {host && betting && <button type="button" className="secondary" disabled={disabled || !seconds || !race.bets.length}
        onClick={() => { void rooms.command({ action: 'horse-start', roundId: race.id }); }}>Dar largada</button>}
    </div>

    <nav className="vip-history-tools" aria-label="Histórico do hipódromo">
      <button type="button" className="secondary" aria-expanded={historyOpen} aria-controls="vip-history" onClick={toggleHistory}>
        {historyOpen ? 'Fechar histórico' : 'Histórico'}
      </button>
    </nav>
    {historyOpen && <aside className="vip-drawer vip-history" id="vip-history" aria-label="Histórico das corridas">
      <h2>Histórico</h2>
      {history.length ? <ol>{history.map(entry => <li key={entry.number}>
        <strong>Corrida {entry.number}</strong>
        <ol aria-label={`Chegada da corrida ${entry.number}`}>{entry.order.map((horse, index) => <li key={horse}><span>{index + 1}º</span> {nameOf(horse)}</li>)}</ol>
      </li>)}</ol> : <p>As chegadas aparecem aqui depois da primeira corrida.</p>}
    </aside>}

    {player && <div className="vip-ticket-tools">
      <button type="button" className="secondary" aria-expanded={ticketOpen} aria-controls="vip-ticket" onClick={toggleTicket}>
        {ticketOpen ? 'Fechar bilhete' : betting && !bet ? 'Apostar' : 'Seu bilhete'}
      </button>
    </div>}
    {player && ticketOpen && <section className="vip-drawer vip-ticket" id="vip-ticket" aria-labelledby="race-ticket-heading">
      <header><h2 id="race-ticket-heading">Seu bilhete</h2><strong>{po.format(balance)} PO</strong></header>
      {controllers.length > 1 && <label>Controlar jogador<select value={player.id} onChange={event => setSelected(event.target.value)}>
        {controllers.map(seat => <option key={seat.id} value={seat.id}>{seat.nickname}</option>)}
      </select></label>}
      {bet ? <div className="race-receipt" role="status">
        <strong>{nameOf(bet.horse)}</strong><p>{po.format(bet.amount)} PO apostados</p>
        <p>{finished ? race.cancelled ? `${po.format(bet.returned ?? 0)} PO devolvidos`
          : bet.returned ? `Você recebeu ${po.format(bet.returned)} PO` : 'O seu cavalo ficou fora do primeiro lugar.'
          : 'Bilhete confirmado.'}</p>
      </div> : betting ? <form className="race-form" onSubmit={event => {
        event.preventDefault();
        if (locked || !chosen || !amount.success || amount.data > balance) return;
        void rooms.command({ action: 'horse-bet', roundId: race.id, playerId: player.id, horse: chosen.number, amount: amount.data })
          .then(ok => { if (ok) { play('poker-bet'); setTicketOpen(false); } });
      }}>
        <fieldset className="vip-horses"><legend>Cavalo</legend>
          {HORSE_FIELD.map((horse, index) => <label key={horse.number} style={{ '--silk': raceSilks[index] } as CSSProperties}>
            <input name="chosen-horse" type="radio" checked={draft.horse === horse.number} disabled={locked} onChange={() => edit({ horse: horse.number })}/>
            <span aria-hidden="true">{horse.number}</span>{horse.name}
          </label>)}
        </fieldset>
        <label>Valor em PO<input type="number" min={HORSE_MIN_STAKE} max={HORSE_MAX_STAKE} step={1} inputMode="numeric"
          value={draft.amount} onChange={event => edit({ amount: event.target.value })} disabled={locked}/></label>
        <div className="race-chips" role="group" aria-label="Valores rápidos">
          {[5, 10, 25, 50].map(value => <button type="button" className="secondary" key={value} disabled={locked || value > balance}
            aria-pressed={amount.success && amount.data === value} onClick={() => edit({ amount: String(value) })}>{value}</button>)}
        </div>
        {chosen && amount.success && <p>Retorno se vencer <strong>{po.format(horsePayout(chosen.number,amount.data))} PO</strong></p>}
        {amount.success && amount.data > balance && <p>Saldo insuficiente.</p>}
        <button type="submit" disabled={locked || !chosen || !amount.success || amount.data > balance}>Confirmar aposta</button>
      </form> : <p>Você está acompanhando esta corrida sem bilhete.</p>}
    </section>}
    {finished && bet && !ticketOpen && <p className="vip-ticket-result" role="status">{race.cancelled ? 'Aposta devolvida'
      : bet.returned ? `+${po.format(bet.returned)} PO` : `Bilhete de ${nameOf(bet.horse)} encerrado`}</p>}

    <section className="vip-seats" aria-label="Jogadores no camarote">
      <h2>Camarote VIP</h2>
      <ul>{race.players.map((seat, index) => <li key={seat.id} data-your-seat={seat.id === rooms.participantId}>
        <TableIdentity id={seat.id} nickname={seat.nickname} index={index}/>
        <span>{seat.nickname}</span>
      </li>)}</ul>
      {!player && <span className="vip-observer">Você está na arquibancada</span>}
    </section>
  </section>;
}
