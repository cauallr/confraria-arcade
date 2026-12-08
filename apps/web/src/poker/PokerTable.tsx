import { useEffect, useRef, useState } from 'react';
import type { PokerMove, PublicPoker, Room } from '@confrade/shared';
import { SoundButton } from '../audio/useSoundEffects.js';
import type { SoundModel } from '../audio/useSoundEffects.js';
import { InvitePanel } from '../rooms/InvitePanel.js';
import { ParticipantTools, RoomAdministration } from '../rooms/ParticipantTools.js';
import type { RoomLobbyProps } from '../rooms/types.js';
import { TableFlowStatus, TablePauseButton } from '../game/TableFlow.js';
import { PokerBalances } from './PokerBalances.js';
import { Modal } from '../ui/Modal.js';
import { PokerCard, PokerStage } from './PokerStage.js';
import { PokerClock, PokerControls } from './PokerControls.js';
import './poker.css';

type Panel = 'invite' | 'rules' | 'room' | 'end' | 'leave';
const streets = { preflop: 'Pré-flop', flop: 'Flop', turn: 'Turn', river: 'River' };
const sounds = { deal: 'poker-deal', fold: 'poker-fold', check: 'poker-check', call: 'poker-call', bet: 'poker-bet', raise: 'poker-bet', result: 'poker-win' } as const;

export default function PokerTable({ room, poker, rooms, connected, lanUrls, sound }: RoomLobbyProps & {
  room: Room; poker: PublicPoker; sound: SoundModel;
}) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [screenError, setScreenError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<{ handId: string; revision: number; phase: PublicPoker['phase'] } | null>(null);
  const play = sound.play;
  const host = rooms.participantId === room.hostId;
  const disabled = !connected || rooms.busy || rooms.replaced;
  const paused = room.flow?.pausedAt != null;
  const contender = poker.players.find(seat => seat.id === poker.actorId);
  const actingHand = rooms.pokerHands.find(hand => poker.actorId === hand.playerId);
  const hand = actingHand ?? rooms.pokerHands.find(candidate => candidate.playerId === selected)
    ?? rooms.pokerHands.find(candidate => candidate.playerId === rooms.participantId) ?? rooms.pokerHands[0];
  const holder = poker.players.find(seat => seat.id === hand?.playerId);
  const nameOf = (id: string) => poker.players.find(seat => seat.id === id)?.nickname ?? '';
  const result = poker.phase === 'result';
  const house = poker.settings.mode === 'house';
  const winnerNames = poker.winnerIds.map(nameOf).join(', ');
  const resultText = poker.endReason === 'manual' && poker.event.type === 'result' && !winnerNames ? 'Mesa encerrada'
    : winnerNames ? (house ? 'Vitória de ' : 'Pote para ') + winnerNames : house && poker.houseQualified !== null ? 'Mão da banca concluída' : 'Mão encerrada';
  const incoming = !!rooms.participantId && room.pokerIncoming?.includes(rooms.participantId);
  const queued = !!rooms.participantId && room.pokerQueue?.includes(rooms.participantId);
  const pending = room.members.filter(person => person.connected && person.request === 'pending');

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    function onFullscreen() { setFullscreen(Boolean(document.fullscreenElement)); }
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  useEffect(() => {
    if (!connected) { previous.current = null; return; }
    const prior = previous.current;
    previous.current = { handId: poker.handId, revision: poker.revision, phase: poker.phase };
    if (!prior || prior.handId !== poker.handId) {
      if (poker.phase === 'opening') play('poker-deal');
      return;
    }
    if (prior.revision === poker.revision) return;
    if (prior.phase === 'collecting' && poker.phase !== 'collecting') play('poker-pot');
    else if (poker.event.type !== 'result' && (prior.phase !== 'opening' || poker.event.type !== 'deal' || house)) play(sounds[poker.event.type]);
    if (poker.phase === 'result' && prior.phase !== 'result') play(poker.winnerIds.length ? 'poker-win' : 'poker-check', .14);
  }, [connected, poker.handId, poker.revision, poker.phase, poker.event.type, poker.winnerIds.length, house, play]);

  function move(action: PokerMove) {
    if (!actingHand?.actions || paused) return;
    void rooms.command({ action: 'poker-action', playerId: actingHand.playerId, handId: poker.handId, expectedRevision: poker.revision, move: action });
  }

  async function toggleFullscreen() {
    setScreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setScreenError(true); }
  }

  return <div className="poker-room" data-paused={paused}>
    <header className="poker-topbar">
      <div className="poker-brand"><span aria-hidden="true">♠</span><h1 ref={heading} tabIndex={-1}>Salão de Poker</h1></div>
      <div className="poker-top-actions">
        <button className="poker-soft poker-code" type="button" onClick={() => setPanel('invite')} aria-label={'Convidar para a sala ' + room.code}>{room.code}</button>
        <TablePauseButton room={room} rooms={rooms} disabled={disabled} className="poker-soft poker-icon poker-pause"/>
        <SoundButton sound={sound}/>
        {document.fullscreenEnabled && <button type="button" className="poker-soft poker-icon" aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} aria-pressed={fullscreen} onClick={() => { void toggleFullscreen(); }}>⛶</button>}
        <button className="poker-soft poker-icon" type="button" aria-label="Como jogar Poker" title="Como jogar" onClick={() => setPanel('rules')}>?</button>
        <button className="poker-soft" type="button" aria-label="Opções da sala" onClick={() => setPanel('room')}>Detalhes{host && pending.length > 0 && <small>{pending.length}</small>}</button>
      </div>
    </header>
    <main className="poker-main">
      <div className="poker-round-strip">
        <span>{house ? 'Casino Hold’em' : 'Texas Hold’em'}</span>
        <span>Mão {String(poker.number).padStart(2,'0')}{poker.settings.handLimit ? '/' + poker.settings.handLimit : ''} <i aria-hidden="true">◇</i> {streets[poker.street]}</span>
      </div>
      <PokerStage poker={poker} viewer={rooms.participantId}>
        <div className="poker-personal">
          {holder && hand ? <>
            <div className="poker-own-cards" aria-label={'Cartas de ' + holder.nickname} key={poker.handId + ':' + holder.id} data-folded={holder.folded}>
              {hand.cards.map((card, i) => <PokerCard card={card} key={card.rank + card.suit} order={i}/>)}
            </div>
            <div className="poker-personal-meta">
              {rooms.pokerHands.length > 1 && !actingHand ? <select aria-label="Consultar mão" value={holder.id} onChange={event => setSelected(event.target.value)}>
                {rooms.pokerHands.map(candidate => <option key={candidate.playerId} value={candidate.playerId}>{nameOf(candidate.playerId)}</option>)}
              </select> : <strong>{holder.nickname}</strong>}
              {result && hand.handName && <small>{hand.handName}</small>}
            </div>
          </> : <span className="poker-observer">{incoming ? 'Entra na próxima partida' : queued ? 'Aguardando vaga ou fichas' : 'Você está assistindo'}</span>}
        </div>
      </PokerStage>
      <section className="poker-dock" aria-label="Ações da mesa">
        <div className="poker-dock-status" role="status">
          <strong>{result ? resultText : paused ? 'Mesa pausada' : poker.phase === 'collecting' ? 'Recolhendo fichas' : actingHand?.actions ? 'Sua vez' : contender ? 'Vez de ' + contender.nickname : 'Dante está distribuindo'}</strong>
          {result && poker.endReason === 'limit' && <span>Limite de mãos atingido</span>}
          <TableFlowStatus room={room}/>
          {rooms.error && <span className="poker-error">{rooms.error}</span>}
          {!connected && <span className="poker-error">Reconectando à mesa…</span>}
          {screenError && <span className="poker-error">O navegador não liberou a tela cheia.</span>}
          {poker.phase === 'acting' && poker.deadline !== null && <PokerClock deadline={poker.deadline} serverTime={poker.serverTime} paused={paused}/>}
          {result && house && poker.houseQualified !== null && <span>{poker.houseQualified ? 'Banca qualificada' : 'Banca não qualificada · pagamento devolvido'}</span>}
        </div>
        <div className="poker-dock-actions">
          {actingHand?.actions && <PokerControls key={poker.handId + ':' + poker.revision} poker={poker} actions={actingHand.actions} disabled={disabled || paused} onMove={move}/>}
          {result && <div className="poker-moves">
            {holder && holder.hidden > 0 && <button className="poker-call" type="button" disabled={disabled} onClick={() => {
              void rooms.command({ action: 'poker-show', handId: poker.handId, playerId: holder.id });
            }}>Mostrar mão</button>}
            {host && <button className="poker-soft" type="button" disabled={disabled} onClick={() => { void rooms.command({ action: 'return-lobby' }); }}>Voltar ao lobby</button>}
          </div>}
        </div>
      </section>
    </main>

    {panel === 'invite' && <Modal title="Convidar para o Poker" onClose={() => setPanel(null)}><InvitePanel code={room.code} lanUrls={lanUrls}/></Modal>}
    {panel === 'rules' && <Modal title="Como jogar Poker" onClose={() => setPanel(null)}>
      <p>Monte a melhor combinação de cinco cartas usando suas duas cartas e as comunitárias da mesa.</p>
      {house ? <p>A entrada sai da sua pilha quando a mão começa. Depois do flop, escolha Fold ou Pagar duas vezes a entrada. A banca precisa de par de quatro ou melhor. Se não se qualificar, devolve o pagamento e paga a entrada. Empate devolve todos os PO colocados.</p>
        : <p>O blind pequeno e o grande são as duas apostas iniciais obrigatórias. Com blinds de 5 e 10 PO, dois assentos colocam esses valores antes do pré-flop. A posição passa de assento a cada mão. A mão anda em sentido horário por pré-flop, flop, turn e river. Quem vai de all-in disputa apenas os PO que conseguiu cobrir. Mãos empatadas dividem o pote.</p>}
      {house && <p>{poker.settings.payout === 'standard'
        ? 'A entrada paga 100:1 com royal flush, 20:1 com straight flush, 10:1 com quadra, 3:1 com full house, 2:1 com flush e 1:1 nas demais mãos vencedoras.'
        : 'A entrada vencedora paga 1:1. O pagamento para continuar também paga 1:1 quando você vence uma banca qualificada.'}</p>}
      <dl className="poker-guide">
        <div><dt>Fold</dt><dd>Desistir da mão.</dd></div>
        <div><dt>Pagar</dt><dd>{house ? 'Colocar duas vezes a entrada para disputar a mão da banca.' : 'Igualar o valor necessário para continuar.'}</dd></div>
        {!house && <><div><dt>Passar</dt><dd>Avançar sem colocar PO quando você não precisa cobrir uma aposta.</dd></div>
          <div><dt>Apostar / aumentar</dt><dd>Colocar PO ou subir o valor da aposta. O seletor mostra o mínimo legal.</dd></div></>}
      </dl>
      <p>O limite de mãos define a duração de cada partida. A próxima começa após sete segundos, com os saldos que restaram. Você escolhe se quer mostrar suas cartas no resultado.</p>
      <p>Da mais forte para a mais fraca, as mãos são straight flush (inclui royal flush), quadra, full house, flush, sequência, trinca, dois pares, par e carta alta.</p>
    </Modal>}
    {panel === 'room' && <Modal title="Opções da sala" onClose={() => setPanel(null)}>
      <div className="poker-room-settings">
        <label>Volume dos efeitos <input type="range" min="0" max="1" step=".05" value={sound.volume} onChange={event => sound.setVolume(Number(event.target.value))}/></label>
        {rooms.error && <p role="alert">{rooms.error}</p>}
        {host && <><ul className="lobby-player-list">{room.members.map(member => <li key={member.id} className="lobby-player">
          <strong>{member.nickname}</strong>
          {member.request === 'pending' && member.connected && <button className="secondary" disabled={disabled} onClick={() => {
            void rooms.command({ action: 'decide', targetId: member.id, approve: true });
          }} aria-label={'Aprovar ' + member.nickname}>Aprovar para a próxima</button>}
          {room.flow && member.connected && member.participation === 'approved' && !room.pokerParticipants?.includes(member.id) && !room.pokerQueue?.includes(member.id) &&
            <button className="secondary" disabled={disabled} onClick={() => { void rooms.command({ action: 'poker-seat-next', playerId: member.id }); }}>Colocar na próxima</button>}
          <ParticipantTools member={member} room={room} rooms={rooms} disabled={disabled}/>
        </li>)}</ul><RoomAdministration room={room} rooms={rooms} disabled={disabled}/></>}
        <PokerBalances room={room} poker={poker} rooms={rooms} disabled={disabled}/>
        {host && poker.phase === 'acting' && <button className="secondary" type="button" disabled={disabled || paused} onClick={() => {
          setPanel(null);
          void rooms.command({ action: 'skip-turn', roundId: poker.handId, expectedRevision: poker.revision });
        }}>Forçar turno</button>}
        {host ? <button className="secondary" disabled={disabled} onClick={() => setPanel('end')}>Encerrar mesa</button>
          : <button className="secondary" disabled={disabled} onClick={() => setPanel('leave')}>Sair da sala</button>}
      </div>
    </Modal>}
    {panel === 'end' && <Modal title="Encerrar mesa de Poker?" onClose={() => setPanel(null)}>
      <p>Os PO apostados em uma mão em andamento serão devolvidos.</p><button disabled={disabled} onClick={() => {
        void rooms.command({ action: 'end-match' }); setPanel(null);
      }}>Confirmar encerramento</button>
    </Modal>}
    {panel === 'leave' && <Modal title="Sair da sala?" onClose={() => setPanel(null)}>
      <p>Seu assento deixará de receber cartas nas próximas mãos.</p><button disabled={disabled} onClick={() => {
        void rooms.command({ action: 'leave' }); setPanel(null);
      }}>Confirmar saída</button>
    </Modal>}
  </div>;
}
