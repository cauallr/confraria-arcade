import { useEffect, useRef, useState } from 'react';
import { getCatalogGame } from '@confrade/shared';
import type { Room } from '@confrade/shared';
import { SoundButton } from '../audio/useSoundEffects.js';
import type { SoundModel } from '../audio/useSoundEffects.js';
import { TableDetails, TableMenuButton } from '../game/TableDetails.js';
import { TableFlowStatus, TablePauseButton } from '../game/TableFlow.js';
import type { RoomLobbyProps } from '../rooms/types.js';
import { Modal } from '../ui/Modal.js';
import { ArcadeRules } from './ArcadeRules.js';
import { ArmWrestling } from './ArmWrestling.js';
import { HorseRacing } from './HorseRacing.js';
import './arcade.css';

export default function ArcadeTable({ room, rooms, connected, lanUrls, sound }: RoomLobbyProps & { room: Room; sound: SoundModel }) {
  const [details, setDetails] = useState(false);
  const [rules, setRules] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [fullscreenError, setFullscreenError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const race = room.horseRace;
  const duel = room.armDuel;
  const round = race ?? duel;
  const game = race ? 'horse-racing' : 'arm-wrestling';
  const catalog = getCatalogGame(game);
  const disabled = !connected || rooms.busy || rooms.replaced;
  const inputDisabled = disabled || room.flow?.pausedAt != null;
  const host = rooms.participantId === room.hostId;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    function showFullscreen() { setFullscreen(Boolean(document.fullscreenElement)); }
    document.addEventListener('fullscreenchange', showFullscreen);
    return () => document.removeEventListener('fullscreenchange', showFullscreen);
  }, []);

  if (!round) return null;
  const finished = round.phase === 'finished' && (!duel || duel.deadline === null);
  const limit = Math.min(room.maxPlayers, catalog.maxPlayers);
  const players = (duel?.roster ?? round.players).filter(seat => !seat.withdrawn && seat.id !== duel?.botId && (
    room.npcs.some(npc => npc.id === seat.id) ||
    room.members.some(member => member.id === seat.id && member.connected && member.participation === 'approved')
  ));
  const next = [...new Set([...players.map(seat => seat.id), ...(room.seatIncoming ?? [])])].slice(0, limit);

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setFullscreenError(true); }
  }

  return <div className="arcade-room" data-game={game}>
    <header className="arcade-topbar">
      <div className="arcade-brand"><span aria-hidden="true">{race ? '♞' : '✦'}</span><h1 ref={heading} tabIndex={-1}>{catalog.title}</h1></div>
      <div className="arcade-tools">
        <SoundButton sound={sound}/>
        <button type="button" className="secondary arcade-rules-button" onClick={() => setRules(true)}>Regras</button>
        {document.fullscreenEnabled && <button type="button" className="secondary arcade-fullscreen" title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} aria-pressed={fullscreen} onClick={() => { void toggleFullscreen(); }}>⛶</button>}
        {(!duel || !finished) && <TablePauseButton room={room} rooms={rooms} disabled={disabled}/>}
        <TableMenuButton room={room} rooms={rooms} open={details} onToggle={() => setDetails(value => !value)}/>
      </div>
    </header>

    <main className="arcade-main">
      {race && <HorseRacing key={race.id} race={race} room={room} rooms={rooms} sound={sound} disabled={inputDisabled} connected={connected}
        historyOpen={historyOpen} onHistory={() => setHistoryOpen(open => !open)}/>}
      {duel && <ArmWrestling key={duel.id} duel={duel} room={room} rooms={rooms} sound={sound} disabled={inputDisabled} dialogOpen={rules || details}/>}
      {finished && <div className="arcade-next">
        <TableFlowStatus room={room}/>
        {host && <button type="button" className="secondary" disabled={inputDisabled || !next.length}
          onClick={() => { void rooms.command({ action: 'start-round', playerIds: next, expectedRoomRevision: room.revision }); }}>
          {race ? 'Nova corrida' : 'Novo torneio'}
        </button>}
      </div>}
      {rooms.error && !details && <p className="arcade-alert" role="alert">{rooms.error}</p>}
      {fullscreenError && <p className="arcade-alert" role="status">O navegador não liberou a tela cheia.</p>}
    </main>

    {rules && <Modal title={'Regras · ' + catalog.title} onClose={() => setRules(false)}><ArcadeRules game={game}/></Modal>}
    {details && <TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} lanUrls={lanUrls}
      onClose={() => setDetails(false)} rules={<ArcadeRules game={game}/>} playing={!finished}/>}
  </div>;
}
