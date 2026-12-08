import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { BINGO_PRIZE_LABELS as prizes, BINGO_PRIZES_BY_MODE } from '@confrade/shared';
import type { BingoClaim, BingoPrize, BingoTicket, PublicBingo, Room } from '@confrade/shared';
import type { SoundModel } from '../audio/useSoundEffects.js';
import { SoundButton } from '../audio/useSoundEffects.js';
import hall from '../assets/bingo-hall.webp';
import { PlayerAvatar } from '../profile/PlayerAvatar.js';
import { InvitePanel } from '../rooms/InvitePanel.js';
import { TableFlowStatus, TablePauseButton } from '../game/TableFlow.js';
import { ParticipantTools, RoomAdministration } from '../rooms/ParticipantTools.js';
import type { RoomLobbyProps } from '../rooms/types.js';
import { Modal } from '../ui/Modal.js';
import { BingoAudience } from './BingoAudience.js';
import { BingoBoard, BingoDraw, BingoRecent } from './BingoDraw.js';
import { BingoCards, BingoClaimButton, BingoTicketGrid } from './BingoCard.js';
import './bingo.css';

type BingoModal = 'invite' | 'rules' | 'room' | 'board' | 'prizes' | 'end' | 'leave' | 'player';
type CelebrationSize = 'final' | 'stage';

function claimLabel(round: PublicBingo, claim: BingoClaim) {
  const player = round.players.find(entry => entry.id === claim.playerId);
  if (!player) return '';
  return player.cardCount > 1 ? player.nickname + ' · cartela ' + claim.number : player.nickname;
}

function summarizeClaims(round: PublicBingo, claims: BingoClaim[]) {
  const visible = claims.slice(0, 3).map(claim => claimLabel(round, claim)).join(', ');
  return claims.length > 3 ? visible + ' e mais ' + (claims.length - 3) : visible;
}

function Celebration({ size }: { size: CelebrationSize }) {
  return <div className="bingo-confetti" aria-hidden="true">
    {Array.from({ length: size === 'final' ? 40 : 19 }, (_, index) => <i key={index} style={{
      '--x': (index * 37 % 101) + '%',
      '--shift': (index % 2 === 0 ? 1 : -1) * (28 + index * 17 % 100) + 'px',
      '--delay': (index * 13 % 29) * 24 + 'ms',
      '--spin': (index * 97 % 1080) + 'deg',
      '--fall': (index * 37 % 100) * 10 + 1300 + 'ms',
    } as CSSProperties} />)}
  </div>;
}

export default function BingoTable({ room, round, rooms, connected, lanUrls, sound }: RoomLobbyProps & { room: Room; round: PublicBingo; sound: SoundModel }) {
  const [modal, setModal] = useState<BingoModal | null>(null);
  const [inspected, setInspected] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ playerId: string; number: BingoTicket['number'] } | null>(null);
  const [sideBySide, setSideBySide] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [fullscreenError, setFullscreenError] = useState(false);
  const [celebration, setCelebration] = useState<CelebrationSize | null>(null);
  const before = useRef<{ drawCount: number; claiming: boolean; line: boolean; full: boolean } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { play, setVolume, volume, unavailable } = sound;
  const host = room.hostId === rooms.participantId;
  const controllers = round.players.filter(entry => !entry.withdrawn && (entry.kind === 'npc' ? host : entry.id === rooms.participantId));
  const player = controllers.find(entry => entry.id === selection?.playerId)
    ?? controllers.find(entry => entry.id === rooms.participantId) ?? controllers[0];
  const tickets = rooms.bingoTickets?.filter(card => card.playerId === player?.id) ?? [];
  const ticket = tickets.find(card => selection?.playerId === card.playerId && card.number === selection.number) ?? tickets[0];
  const pair = sideBySide && tickets.length > 1;
  const disabled = !connected || rooms.busy || rooms.replaced;
  const line = round.winners.line.length > 0;
  const full = round.winners.full.length > 0;
  const claiming = round.phase === 'claiming';
  const finished = round.phase === 'finished';
  const pending = room.members.filter(member => member.connected && member.request === 'pending').length;
  const member = room.members.find(entry => entry.id === inspected);
  const inspectedPlayer = round.players.find(entry => entry.id === inspected);
  const inspectedIsControlled = controllers.some(entry => entry.id === inspected);
  const visibleTickets = (inspectedIsControlled ? rooms.bingoTickets : round.publicTickets)?.filter(card => card.playerId === inspected);
  const totalCards = round.players.reduce((total, entry) => total + entry.cardCount, 0);
  const won = round.finish === 'won';
  const finalClaims = round.winners[round.prize];
  const myWin = won && finalClaims.some(claim => claim.playerId === rooms.participantId);
  const prizesInPlay: readonly BingoPrize[] = BINGO_PRIZES_BY_MODE[round.settings.mode];
  const canPause = host && (round.phase === 'drawing' || round.phase === 'paused');

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    function updateFullscreen() { setFullscreen(Boolean(document.fullscreenElement)); }
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);
  useEffect(() => {
    if (!connected) {
      before.current = null;
      return;
    }
    const snapshot = { drawCount: round.drawn.length, claiming, line, full };
    const previous = before.current;
    before.current = snapshot;
    if (!previous) return;
    if (snapshot.drawCount > previous.drawCount) play('bingo-ball');
    if (claiming && !previous.claiming) play('bingo-claim');
    if (line && !previous.line || full && !previous.full) {
      play(won ? 'bingo-win' : 'bingo-line');
      const timer = window.setTimeout(() => setCelebration(won ? 'final' : 'stage'), 0);
      return () => window.clearTimeout(timer);
    }
  }, [round.drawn.length, claiming, line, full, won, play, connected]);
  useEffect(() => {
    if (!celebration) return;
    const timeout = window.setTimeout(() => setCelebration(null), 3100);
    return () => window.clearTimeout(timeout);
  }, [celebration]);

  function open(next: BingoModal) {
    play('bingo-paper');
    setModal(next);
  }
  function selectPlayer(playerId: string, number: BingoTicket['number'] = 1) {
    play('bingo-paper');
    setSelection({ playerId, number });
  }
  function claim(card: BingoTicket) {
    void rooms.command({ action: 'bingo-claim', roundId: round.id, prize: round.prize, ticketId: card.id, playerId: card.playerId });
  }
  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setFullscreenError(true); }
  }
  function replay() {
    const players = round.players.filter(entry => !entry.withdrawn && (entry.kind === 'npc'
      ? room.npcs.some(npc => npc.id === entry.id)
      : room.members.some(candidate => candidate.id === entry.id && candidate.connected && candidate.participation === 'approved')));
    if (!players.length) {
      void rooms.command({ action: 'return-lobby' });
      return;
    }
    void rooms.command({ action: 'start-round', playerIds: players.map(entry => entry.id), expectedRoomRevision: room.revision });
  }

  return <div className="bingo-room">
    <div className="bingo-environment" aria-hidden="true" style={{ backgroundImage: 'url(' + hall + ')' }} />
    {celebration && <Celebration key={celebration} size={celebration} />}
    <header className="bingo-topbar">
      <div className="bingo-brand"><span aria-hidden="true">✦</span><h1 ref={heading} tabIndex={-1}>Salão de Bingo</h1></div>
      <div className="bingo-top-actions">
        <button className="bingo-room-code" type="button" onClick={() => open('invite')} aria-label={'Convidar para a sala ' + room.code}><small>Sala</small> {room.code}</button>
        <SoundButton sound={sound} />
        {document.fullscreenEnabled && <button className="bingo-secondary bingo-icon" type="button" aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          aria-pressed={fullscreen} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => { void toggleFullscreen(); }}>
          <span className="bingo-fullscreen-icon" aria-hidden="true" />
        </button>}
        <button className="bingo-secondary bingo-icon" type="button" aria-label="Como jogar" title="Como jogar" onClick={() => open('rules')}>?</button>
        <button className="bingo-secondary bingo-room-menu" type="button" aria-label="Opções da sala"
          aria-describedby={host && pending > 0 ? 'bingo-room-requests' : undefined} onClick={() => open('room')}>
          Sala{host && pending > 0 && <strong id="bingo-room-requests" aria-label={pending === 1 ? '1 pedido' : pending + ' pedidos'}>{pending}</strong>}
        </button>
      </div>
    </header>
    <main className="bingo-main">
      <div className="bingo-hall">
        <div className="bingo-hall-heading">
          <p className="bingo-round-label">Rodada {String(round.number).padStart(2, '0')}<span aria-hidden="true">◆</span>{prizes[round.prize]}</p>
          {canPause && <button type="button" className="bingo-secondary bingo-pause" disabled={disabled} onClick={() => {
            const move = round.phase === 'paused' ? 'resume' : 'pause';
            play(move === 'pause' ? 'bingo-paper' : 'bingo-roll');
            void rooms.command({ action: 'bingo-control', roundId: round.id, move });
          }}>{round.phase === 'paused' ? 'Retomar sorteio' : 'Pausar sorteio'}</button>}
        </div>
        <BingoDraw round={round} play={play} connected={connected} />
        <BingoAudience room={room} round={round} viewer={rooms.participantId} onInspect={id => { setInspected(id); open('player'); }} />
      </div>

      {(!connected || fullscreenError || (rooms.error && !modal)) && <p className="bingo-notice" role="status">
        {!connected ? 'Conexão perdida. Aguarde a reconexão para jogar.' : fullscreenError ? 'O navegador não liberou a tela cheia.' : rooms.error}
      </p>}
      {claiming && <p className="bingo-hall-callout" role="status">Bingo! {summarizeClaims(round, round.claimants)}</p>}
      {finished && <section className="bingo-result" aria-labelledby="bingo-result-title">
        <div role="status">
          <h2 id="bingo-result-title">{myWin ? 'Bingo! Você ganhou!' : won ? prizes[round.prize] + '!' : 'Fim da rodada'}</h2>
          <TableFlowStatus room={room}/><p>{won ? summarizeClaims(round, finalClaims) : round.finish === 'exhausted' ? 'As bolas acabaram.' : 'Sorteio encerrado.'}</p>
        </div>
        {host && <div className="bingo-result-actions">
          <button className="bingo-secondary" disabled={disabled} onClick={() => { void rooms.command({ action: 'return-lobby' }); }}>Voltar ao lobby</button>
          <TablePauseButton room={room} rooms={rooms} disabled={disabled} className="bingo-secondary"/>
          <button className="bingo-primary" disabled={disabled || room.flow?.pausedAt != null} onClick={replay}>Nova rodada</button>
        </div>}
      </section>}

      <div className="bingo-console" data-pair={pair}>
        <section className="bingo-console-info" aria-labelledby="bingo-history-title">
          <h2 id="bingo-history-title">Últimas bolas <small>{round.drawn.length}/75</small></h2>
          <BingoRecent drawn={round.drawn} />
          <div className="bingo-console-actions">
            <button className="bingo-secondary" onClick={() => open('board')}>Painel de bolas</button>
            <button className="bingo-secondary" onClick={() => open('prizes')}>Prêmios</button>
          </div>
        </section>
        {player && ticket ? <>
          <BingoCards tickets={tickets} ticket={ticket} round={round} pending={rooms.pendingBingoMarks}
            heading={player.kind === 'npc' ? 'Cartelas de ' + player.nickname : tickets.length > 1 ? 'Suas cartelas' : 'Sua cartela'}
            controller={controllers.length > 1 ? <select className="bingo-controller" aria-label="Controlar jogador"
              value={player.id} onChange={event => selectPlayer(event.target.value)}>
              {controllers.map(actor => <option key={actor.id} value={actor.id}>{actor.kind === 'npc' ? 'NPC · ' : 'Você · '}{actor.nickname}</option>)}
            </select> : undefined}
            connected={connected} disabled={disabled} pair={pair} autoMark={player.autoMark}
            onLayout={() => { play('bingo-paper'); setSideBySide(value => !value); }}
            onSelect={number => { if (number !== ticket.number) selectPlayer(player.id, number); }}
            onMark={(card, ball, marked) => {
              if (card.id !== ticket.id) setSelection({ playerId: card.playerId, number: card.number });
              play(marked ? 'bingo-mark' : 'bingo-erase');
              void rooms.command({ action: 'bingo-mark', roundId: round.id, ticketId: card.id, playerId: card.playerId, ball, marked });
            }} onClaim={claim} />
          <BingoClaimButton ticket={ticket} round={round} disabled={disabled} autoMark={player.autoMark} onClaim={() => claim(ticket)} />
        </> : <section className="bingo-observer" aria-label="Sua participação">
          <h2>{player ? 'Sua cartela' : 'Você está na torcida'}</h2>
          <p>{player ? 'Sincronizando suas cartelas…' : 'Acompanhe o sorteio e veja quem está no salão.'}</p>
        </section>}
      </div>
    </main>

    {modal === 'invite' && <Modal title="Convide a confraria" onClose={() => setModal(null)}><InvitePanel code={room.code} lanUrls={lanUrls} /></Modal>}
    {modal === 'board' && <Modal title="Painel de bolas" onClose={() => setModal(null)}><BingoBoard drawn={round.drawn} /></Modal>}
    {modal === 'prizes' && <Modal title="Prêmios da rodada" onClose={() => setModal(null)}>
      <div className="bingo-prize-list">{prizesInPlay.map(prize => <section key={prize}>
        <h3>{prizes[prize]}</h3>
        {round.winners[prize].length > 0 ? <ul>{round.winners[prize].map(claim => <li key={claim.ticketId}>{claimLabel(round, claim)}</li>)}</ul>
          : <p>{!finished && round.prize === prize ? 'Em disputa' : !finished ? 'Próxima disputa' : 'Sem pedidos confirmados'}</p>}
      </section>)}</div>
    </Modal>}
    {modal === 'player' && inspectedPlayer && <Modal title={inspectedPlayer.nickname} onClose={() => setModal(null)}>
      <div className="bingo-player-sheet">
        <PlayerAvatar nickname={inspectedPlayer.nickname} avatarId={member?.avatarId ?? null} />
        <p>{inspectedPlayer.withdrawn ? 'Saiu da rodada' : inspectedPlayer.kind === 'npc' ? 'NPC de teste' : member?.connected ? 'No salão' : 'Ausente'} · {inspectedPlayer.cardCount} {inspectedPlayer.cardCount === 1 ? 'cartela' : 'cartelas'}</p>
        {inspectedPlayer.kind === 'npc' && inspectedIsControlled && <button className="bingo-secondary" onClick={() => {
          selectPlayer(inspectedPlayer.id);
          setModal(null);
        }}>Controlar NPC</button>}
      </div>
      {visibleTickets ? <div className="bingo-visitor-cards">{visibleTickets.map(card => <section key={card.id}>
        <h3>Cartela {card.number}</h3><BingoTicketGrid ticket={card} />
      </section>)}</div> : <p className="modal-copy">As cartelas desta rodada são privadas.</p>}
    </Modal>}
    {modal === 'rules' && <Modal title="Como jogar Bingo" onClose={() => setModal(null)}>
      <ol className="bingo-rules-copy">
        <li>Marque à mão os números sorteados em cada cartela. O centro livre já conta como marcado.</li>
        {prizesInPlay.includes('line') && <li>Para a quina, complete {
          round.settings.linePattern === 'horizontal' ? 'uma linha horizontal' : 'uma linha, coluna ou diagonal'
        } e peça Bingo.</li>}
        {prizesInPlay.includes('full') && <li>Para a cartela cheia, marque as 24 casas numeradas e peça Bingo.</li>}
      </ol>
      <p className="modal-copy">A conferência dura seis segundos. Nesse tempo, outras cartelas com o mesmo padrão também podem pedir Bingo.</p>
    </Modal>}
    {modal === 'room' && <Modal title="Opções da sala" onClose={() => setModal(null)}>
      <div className="bingo-modal-tools">
        <p>{totalCards} {totalCards === 1 ? 'cartela em jogo' : 'cartelas em jogo'} · {round.settings.visibility === 'public' ? 'Cartelas abertas' : 'Cartelas privadas'}</p>
        <label>Volume dos efeitos<input type="range" min="0" max="1" step=".05" value={volume} onChange={event => setVolume(Number(event.target.value))} /></label>
        {unavailable && <p role="status">O navegador ainda não liberou o áudio. Toque no botão de sons para tentar novamente.</p>}
        {host && <><ul className="lobby-player-list">{room.members.map(candidate => <li className="lobby-player" key={candidate.id}>
          <PlayerAvatar nickname={candidate.nickname} avatarId={candidate.avatarId} /><strong>{candidate.nickname}</strong>
          {candidate.request === 'pending' && candidate.connected && <>
            <button className="secondary" disabled={disabled} aria-label={'Aprovar ' + candidate.nickname} onClick={() => { void rooms.command({ action: 'decide', targetId: candidate.id, approve: true }); }}>Aprovar</button>
            <button className="secondary" disabled={disabled} aria-label={'Rejeitar ' + candidate.nickname} onClick={() => { void rooms.command({ action: 'decide', targetId: candidate.id, approve: false }); }}>Rejeitar</button>
          </>}
          <ParticipantTools member={candidate} room={room} rooms={rooms} disabled={disabled} />
        </li>)}</ul><RoomAdministration room={room} rooms={rooms} disabled={disabled} /></>}
        {host ? !finished && <button className="secondary" disabled={disabled || claiming} onClick={() => setModal('end')}>Encerrar rodada</button>
          : <button className="secondary" disabled={disabled} onClick={() => setModal('leave')}>Sair da sala</button>}
        {rooms.error && <p className="bingo-notice" role="alert">{rooms.error}</p>}
      </div>
    </Modal>}
    {modal === 'end' && <Modal title="Encerrar a rodada?" onClose={() => setModal(null)}>
      <p className="modal-copy">O sorteio será encerrado para toda a sala.</p>
      <button disabled={disabled || claiming} onClick={() => { setModal(null); void rooms.command({ action: 'end-match' }); }}>Confirmar encerramento</button>
    </Modal>}
    {modal === 'leave' && <Modal title="Sair da sala?" onClose={() => setModal(null)}>
      <p className="modal-copy">Sua participação nesta rodada será encerrada.</p>
      <button disabled={disabled} onClick={() => { setModal(null); void rooms.command({ action: 'leave' }); }}>Confirmar saída</button>
    </Modal>}
  </div>;
}
