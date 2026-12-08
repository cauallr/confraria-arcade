import {RevealedResults} from './RevealedResults.js';
import {TableMotion} from './TableMotion.js';
import {HandRecap} from './HandRecap.js';
import {AnimatedValue} from './AnimatedValue.js';
import {HandCamera} from './HandCamera.js';
import {useHandPresentation} from './useHandPresentation.js';
import {PlayerAvatar} from '../profile/PlayerAvatar.js';
import { useEffect, useRef, useState } from 'react';
import type { Room,ControlledHand } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import {TableDetails} from './TableDetails.js';
import { InvitePanel } from '../rooms/InvitePanel.js';
import { Modal } from '../ui/Modal.js';
import {SoundButton} from '../audio/useSoundEffects.js';
import type {SoundModel} from '../audio/useSoundEffects.js';
import { PlayerSeat } from './PlayerSeat.js';
import { getSeatPositions,tableOrder } from './seatLayout.js';
import {twentyOneVictory,twentyOneVisibility} from './twentyOneRules.js';
import type { CSSProperties } from 'react';
import { PlayingCard } from './PlayingCard.js';
import { MatchScoreboard, MatchStatus, TurnClock } from './MatchPanels.js';


const resultText = { win: 'Vitória', loss: 'Derrota', push: 'Empate' };
export function BlackjackTable({ room, rooms, connected, lanUrls, sound }: { room: Room; rooms: RoomsModel; connected: boolean; lanUrls: string[]; sound: SoundModel }) {
  const [details, setDetails] = useState(false);
  const [invite, setInvite] = useState(false);
  const [close, setClose] = useState(false);
  const [ending,setEnding]=useState(false);
  const [selection,setSelection]=useState<{roundId:string;turnKey:string;playerId:string}|null>(null);

  const [fullscreen, setFullscreen] = useState(() => !!document.fullscreenElement);
  const [fullscreenError, setFullscreenError] = useState('');
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { function changed() { setFullscreen(!!document.fullscreenElement); } document.addEventListener('fullscreenchange', changed); return () => document.removeEventListener('fullscreenchange', changed); }, []);
  const round = room.round!;
  const host = room.hostId === rooms.participantId;
  const fallback=round.players.find(p=>p.id===rooms.participantId);
  const controlled:ControlledHand[]=rooms.controlledHands.length?rooms.controlledHands:rooms.hand&&fallback?[{playerId:fallback.id,nickname:fallback.nickname,kind:'human',hands:[{view:rooms.hand,status:fallback.status,result:fallback.result,stake:0,moves:[]}]}]:[];
  const turnKey=round.currentPlayerId+':'+(round.currentHandIndex??0)+':'+round.phase+':'+(round.turn??0);
  const eligible=round.players.filter(p=>p.status!=='withdrawn'&&(p.id===rooms.participantId||room.npcs.some(n=>n.id===p.id&&n.controllerId===rooms.participantId)));
  const manual=selection?.roundId===round.id&&selection.turnKey===turnKey&&eligible.some(p=>p.id===selection.playerId);
  const desiredId=manual?selection.playerId:eligible.find(p=>p.id===round.currentPlayerId)?.id??eligible.find(p=>p.id===rooms.participantId)?.id??eligible[0]?.id??null;
  const desiredIndex=round.currentPlayerId===desiredId?round.currentHandIndex??0:0;
  const presentation=useHandPresentation({scope:room.id+':'+round.id+':'+room.hostId,target:desiredId?desiredId+':'+desiredIndex:null,allowed:eligible.flatMap(p=>[p.id+':0',p.id+':1']),enabled:connected&&!rooms.replaced,automatic:!manual,keepCurrent:round.phase==='finished'});
  const actorId=presentation.displayed?.split(':')[0]??null;const handIndex=Number(presentation.displayed?.split(':')[1]??0);
  const chosen=controlled.find(p=>p.playerId===actorId);
  const nextActor=presentation.requested?.split(':')[0];
  const inspecting=actorId!==round.currentPlayerId;
  const previousId=presentation.outgoing?.split(':')[0];const previousIndex=Number(presentation.outgoing?.split(':')[1]??0);
  const previousPlayer=controlled.find(p=>p.playerId===previousId);const previousHand=previousPlayer?.hands[previousIndex];
  const activeHand=chosen?.hands[handIndex];
  const hand=activeHand?.view;
  const me = round.players.find((player) => player.id === actorId);
  const myTurn = connected && round.phase === 'playing' && round.currentPlayerId === actorId && (round.currentHandIndex??0)===handIndex && !!hand;
  const disabled = !connected || rooms.busy || rooms.replaced;
  const current = round.players.find((player) => player.id === round.currentPlayerId);
  const perspectiveId=eligible.find(p=>p.id===rooms.participantId)?.id??eligible[0]?.id??rooms.participantId;
  const perspectivePlayer=round.players.find(p=>p.id===perspectiveId);
  const ownSeatTurn=connected&&round.currentPlayerId===perspectiveId&&round.phase==='playing';
  const opponents = tableOrder(round.players,perspectiveId).filter((player) => player.id !== perspectiveId);
  const positions = getSeatPositions(opponents.length);
  const nextSeat=positions[opponents.findIndex(p=>p.id===nextActor)];const cameraDirection=nextSeat?.side==='left'?-1:nextSeat?.side==='right'?1:0;
  const nextPlayers = room.match?room.match.players.filter(p=>!p.withdrawn&&!p.eliminated&&(room.match!.config.scoring!=='gold'||p.gold>=room.match!.config.stake)).map(p=>p.id):round.players.filter((player) => room.members.some((member) => member.id === player.id && member.connected && member.participation === 'approved')).map((player) => player.id);
  const ownInitials = perspectivePlayer?.nickname.trim().split(/\s+/u).slice(0, 2).map((part) => Array.from(part)[0] ?? '').join('').toUpperCase();
  const pending = room.members.filter((member) => member.request === 'pending' && member.connected).length;
  const guidance = !myTurn&&controlled.some(p=>p.playerId===round.currentPlayerId) ? `Você está consultando outra mão. Selecione ${current?.nickname??'a mão da vez'} para jogar.` : myTurn ? 'Peça mais uma carta ou mantenha sua mão.' : me?.status === 'blackjack' ? 'Blackjack! Sua mão está fechada. Aguarde o resultado.' : me?.status === 'bust' ? 'Sua mão estourou. Aguarde o resultado da rodada.' : me?.status === 'stood' ? 'Você parou. Aguarde o resultado da rodada.' : me?.status === 'withdrawn' ? 'Você saiu desta rodada. Aguarde a próxima.' : !me ? 'Você está assistindo a esta rodada.' : 'Acompanhe a mesa. As ações ficam disponíveis na sua vez.';
  function move(action: 'hit' | 'stand'|'double'|'split') { if(!myTurn)return;void rooms.command({ action: 'game-action', move: action, ...(room.match&&actorId?{playerId:actorId}:{}), roundId: round.id, expectedRevision: round.revision }); }
  async function toggleFullscreen() {
    setFullscreenError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else throw new Error('Unavailable');
    } catch { setFullscreenError('A mesa já ocupa a página toda. Este navegador não permitiu ocultar suas barras.'); }
  }
  return <main ref={ref} className={`blackjack-screen tavern-game tavern-21 ${details ? 'details-open' : ''}`} data-testid="blackjack-screen" aria-label="Mesa de Blackjack">
    <header className="game-topbar"><div className="game-brand"><strong>CONFRARIA <span>21</span></strong><span>{room.match?.config.mode==='competitive'?'Entre jogadores':'Contra a banca'} · Rodada {round.number} · Sala {room.code}</span></div><div className="game-toolbar">{controlled.length>1&&<label className="hand-controller"><span>Controlar mão</span><select aria-label="Controlar mão" value={actorId??''} onChange={e=>setSelection({roundId:round.id,turnKey,playerId:e.target.value})}>{controlled.map(p=><option key={p.playerId} value={p.playerId}>{p.nickname}{p.kind==='npc'?' · personagem':' · você'}</option>)}</select></label>}<span className={connected ? 'online' : 'offline'} role="status">{connected ? 'Conectado' : 'Sem conexão'}</span><SoundButton sound={sound}/><button className="secondary" onClick={() => { void toggleFullscreen(); }}>{fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}</button><button className="secondary" aria-expanded={details} aria-label={details ? 'Fechar detalhes' : 'Detalhes'} onClick={() => setDetails((value) => !value)}>{details ? 'Fechar detalhes' : 'Detalhes'}{host && pending > 0 && <span className="request-count" aria-hidden="true">{pending}</span>}</button></div></header>
    <div className="game-body"><div className="game-playfield" data-result={round.phase==='finished'?(round.cancelled?'cancel':me?.result==='win'?'win':me?.result==='loss'?'loss':'watch'):undefined} data-density={opponents.length > 5 ? 'crowded' : 'normal'} data-hand-phase={presentation.phase} data-advanced={!!room.match}>
      <HandCamera phase={presentation.phase} direction={cameraDirection} serial={presentation.serial}><div className="arena-atmosphere" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => <i key={index} style={{ '--orb-index': index } as CSSProperties}/>)}</div>
      <div className="table-surface" data-testid="table-surface" aria-hidden="true"><div className="table-felt"><span className="felt-inner-line"/><span className="felt-constellation">✦</span></div></div>
      {room.match?.config.mode!=='competitive'&&<div className="dealer-area"><span className="dealer-crest" aria-hidden="true">♜</span><span className="game-eyebrow">{room.match?.config.dealer==='manual'?'BANCA DO ANFITRIÃO':'BANCA AUTOMÁTICA'}</span><div className="dealer-cards" key={round.id}>{[...round.dealer.cards,...Array.from({ length: round.dealer.hiddenCount }, () => undefined)].map((card, index) => <PlayingCard {...(card ? { card } : {})} index={index} key={index}/>)}</div><span className="dealer-total">{round.dealer.total === null ? 'Uma carta permanece oculta' : <>Banca: <AnimatedValue value={round.dealer.total}/>{round.dealer.blackjack?' · Blackjack':''}</>}</span></div>}
      <div className="card-shoe" aria-hidden="true"><i/><i/><i/><span>✦</span></div>
      <div key={`seats:${round.id}`} className="opponent-row" aria-label="Participantes da rodada">{opponents.map((player, index) => <PlayerSeat connected={room.members.find(m=>m.id===player.id)?.connected} absent={room.members.find(m=>m.id===player.id)?.absent} deadline={room.match?.turnDeadline??null} duration={room.match?.config.turnSeconds??0} avatarId={room.members.find(m=>m.id===player.id)?.avatarId} key={player.id} player={player} position={positions[index]!} index={index} active={round.currentPlayerId === player.id}/>)}</div>
      <div className="table-center-mark" aria-hidden="true"><span>CONFRARIA</span><strong>21</strong><small>{room.match?.config.mode==='competitive'?'ENTRE JOGADORES':'CONTRA A BANCA'}</small></div>
      </HandCamera><TableMotion room={room} viewerId={rooms.participantId} connected={connected} sound={sound}/><div className={`announcement-wrap ${round.phase === 'finished' ? `round-result result-${me?.result ?? 'watch'}` : ''}`} key={`${round.id}:${round.phase}:${round.currentPlayerId}`}><div className="turn-announcement" role="status" data-testid="turn-status">{round.phase === 'finished' ? round.cancelled ? 'Rodada cancelada' : me?.result ? resultText[me.result] : 'Rodada concluída' : round.stage==='dealer' ? 'Vez da banca' : myTurn ? 'Sua vez' : `Vez de ${current?.nickname ?? 'aguardar'}`}</div>{myTurn && <span className="turn-help">Escolha sua próxima jogada</span>}</div>
      <section data-hand-player-id={actorId??undefined} data-hand-phase={presentation.phase} key={`hand:${round.id}`} className="own-hand" aria-label="Sua mão" data-testid="own-hand">{hand?<><div className={'hand-focus-banner '+(myTurn?'playing-controlled-hand':'')} role="status" aria-live="polite" data-testid="blackjack-hand-banner"><strong>{myTurn?'Você joga como '+chosen?.nickname:inspecting?'Consultando a mão de '+chosen?.nickname:'Mão de '+chosen?.nickname}</strong><span>{chosen?.kind==='npc'?'PERSONAGEM':'VOCÊ'} · Mão {handIndex+1}{chosen&&chosen.hands.length>1?' de '+chosen.hands.length:''}</span><span>{chosen?.kind==='npc'?'Total de '+chosen.nickname:'Seu total'}: <AnimatedValue key={actorId+":"+handIndex} value={hand.total}/>{activeHand?.status==='bust'?' · Estourou':''}{hand.blackjack?' · BLACKJACK':hand.soft?' · Ás 1 ou 11':''}{room.match?.config.scoring==='gold'?' · '+(activeHand?.stake??0)+' gold':''}</span></div>{chosen&&chosen.hands.length>1?<div className="split-hands">{chosen.hands.map((h,index)=><div key={index} className={`split-hand ${index===handIndex?'current-split':''}`}><small>Mão {index+1} · <AnimatedValue value={h.view.total}/> · {h.status==='playing'?'em jogo':h.status==='bust'?'estourou':'fechada'}</small><div className="own-cards">{h.view.cards.map((c,i)=><PlayingCard key={i} card={c} index={i}/>)}</div></div>)}</div>:<div className="own-cards">{hand.cards.map((card,index)=><PlayingCard card={card} index={index} key={index}/>)}</div>}</>:<p>{me && me.status!=='withdrawn'&&connected?'Confirmando sua mão…':'Você está assistindo. Sua participação pode ser aprovada para a próxima partida.'}</p>}</section>
      {perspectivePlayer && <div className={`viewer-seat ${ownSeatTurn ? 'active-turn' : ''}`}  data-testid="viewer-seat"><span className="seat-monogram" aria-hidden="true">{room.members.find(p=>p.id===perspectiveId)?.avatarId?<PlayerAvatar nickname={perspectivePlayer.nickname} avatarId={room.members.find(p=>p.id===perspectiveId)?.avatarId}/>:ownInitials}</span><div><strong>{perspectivePlayer.nickname} <small>{perspectiveId===rooms.participantId?'VOCÊ':'PERSONAGEM'}</small></strong><span>{ownSeatTurn ? 'Jogando agora' : perspectivePlayer.result ? resultText[perspectivePlayer.result] : 'Seu lugar na mesa'}</span>{ownSeatTurn&&<TurnClock deadline={room.match?.turnDeadline??null} duration={room.match?.config.turnSeconds??0}/>}</div></div>}
      {round.phase === 'finished' && me?.result === 'win' && <div className="victory-sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} style={{ '--spark-index': index } as CSSProperties}/>)}</div>}
    {previousPlayer&&previousHand&&<HandRecap name={previousPlayer.nickname} label={'Mão '+(previousIndex+1)+' · '+previousHand.view.total+(previousHand.status==='bust'?' · Estourou':previousHand.status==='stood'?' · Parou':'')} onClose={presentation.continue}>{previousHand.view.cards.map((card,i)=><PlayingCard key={i} card={card} index={i}/>)}</HandRecap>}
    <div className="game-actionbar scene-actions" role="group" aria-label="Ações da mesa" data-testid="game-controls"><div className="action-message">{room.match&&<MatchStatus match={room.match}/>} {round.cancelled&&<p role="status">{round.cancelled}</p>}{rooms.error && <p role="alert">{rooms.error}</p>}{!connected && <p>Conexão perdida. As ações estão bloqueadas.</p>}{fullscreenError && <p role="status">{fullscreenError}</p>}{round.phase === 'playing' && !rooms.error && connected && <span>{guidance}</span>}</div><div className="main-game-actions">{round.phase==='finished'&&round.handsRevealed&&<RevealedResults key={round.id} round={round}/>} {round.phase === 'playing' && me?.status === 'playing' && <><button disabled={!myTurn || disabled} onClick={() => move('hit')}>Pedir carta</button><button className="secondary" disabled={!myTurn || disabled} onClick={() => move('stand')}>Parar</button>{room.match?.config.double&&<button disabled={!myTurn||disabled||!activeHand?.moves.includes('double')} onClick={()=>move('double')}>Dobrar</button>}{room.match?.config.split&&<button disabled={!myTurn||disabled||!activeHand?.moves.includes('split')} onClick={()=>move('split')}>Dividir par</button>}</>}{host&&round.stage==='dealer'&&round.phase==='playing'&&round.dealerActions?.map(action=><button key={action} disabled={disabled} onClick={()=>{void rooms.command({action:'dealer-action',move:action,roundId:round.id,expectedRevision:round.revision});}}>{action==='reveal'?'Revelar banca':action==='hit'?'Comprar para a banca':round.players.some(p=>p.status==='playing')?'Parar banca':'Finalizar banca'}</button>)}{round.phase === 'finished' && host && <>{(!room.match||room.match.phase==='active')&&<button disabled={disabled || nextPlayers.length === 0 || nextPlayers.length > room.maxPlayers} onClick={() => { void rooms.command({ action: 'start-round', playerIds: nextPlayers, expectedRoomRevision: room.revision }); }}>{room.match?'Próxima rodada':'Nova rodada'}</button>}<button className="secondary" disabled={disabled} onClick={() => { if(room.match?.phase==='active') setEnding(true);else void rooms.command({ action: 'return-lobby' }); }}>Voltar ao lobby</button></>}{round.phase === 'finished' && !host && <span>Aguarde o anfitrião iniciar outra rodada.</span>}</div></div>
    </div>
    {details&&<TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} onClose={()=>setDetails(false)} onInvite={()=>setInvite(true)} onEnd={()=>setEnding(true)} onCloseRoom={()=>setClose(true)} onForce={()=>{void rooms.command({action:'skip-turn',roundId:round.id,expectedRevision:round.revision});}} playing={round.phase==='playing'} forceLabel="Forçar parar a vez atual" scoreboard={room.match?<MatchScoreboard match={room.match}/>:null} rules={(room.match?twentyOneVictory(room.match.config)+' '+twentyOneVisibility(room.match.config):'Blackjack contra a banca; cartas escondidas.')+' Saída ou desconexão é desistência nesta rodada.'}/>}</div>

    <div className="game-rotation" role="status">Gire o aparelho para jogar na horizontal. Sua sala continua conectada.</div>
    {ending&&<Modal title="Encerrar esta partida?" onClose={()=>setEnding(false)}><p>A rodada incompleta será cancelada e seus valores devolvidos. O placar das rodadas concluídas permanece. A sala continua aberta.</p><button disabled={disabled} onClick={()=>{setEnding(false);void rooms.command({action:'end-match'});}}>Confirmar encerramento da partida</button></Modal>}
    {invite && <Modal title="Convide a confraria" onClose={() => setInvite(false)}><InvitePanel code={room.code} lanUrls={lanUrls}/></Modal>}
    {close && <Modal title="Encerrar esta sala?" onClose={() => setClose(false)}><p>Todos sairão da sala e a rodada será encerrada.</p><button disabled={disabled} onClick={() => { setClose(false); void rooms.command({ action: 'close' }); }}>Confirmar encerramento</button></Modal>}
  </main>;
}










