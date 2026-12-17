import {DEFAULT_TABLE_PO} from '@confrade/shared';
import { ResultBanner } from '../game/ResultBanner.js';
import {RevealedResults} from './RevealedResults.js';
import {TableMotion} from './TableMotion.js';
import {AnimatedValue} from './AnimatedValue.js';
import {HandCamera} from './HandCamera.js';
import {useHandPresentation} from './useHandPresentation.js';
import {TableIdentity} from './TableSocial.js';
import {TableFlowStatus, TablePauseButton} from './TableFlow.js';
import { useEffect, useRef, useState } from 'react';
import type { Room,ControlledHand } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import {TableDetails,TableMenuButton} from './TableDetails.js';
import {SoundButton} from '../audio/useSoundEffects.js';
import type {SoundModel} from '../audio/useSoundEffects.js';
import { PlayerSeat } from './PlayerSeat.js';
import { getSeatPositions,tableOrder } from './seatLayout.js';
import {twentyOneVictory,twentyOneVisibility} from './twentyOneRules.js';
import type { CSSProperties } from 'react';
import { PlayingCard } from './PlayingCard.js';
import { MatchScoreboard, MatchStatus, ScoreDock, TurnClock } from './MatchPanels.js';


const resultText = { win: 'Vitória', loss: 'Derrota', push: 'Empate' };
export function BlackjackTable({ room, rooms, connected, lanUrls, sound }: { room: Room; rooms: RoomsModel; connected: boolean; lanUrls: string[]; sound: SoundModel }) {
  const [details, setDetails] = useState(false);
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
  const activeHand=chosen?.hands[handIndex];
  const hand=activeHand?.view;
  const wins = round.players.filter(p => p.result === 'win').map(p => p.nickname);
  const pushes = round.players.filter(p => p.result === 'push').map(p => p.nickname);
  const bankWon = room.match?.config.mode !== 'competitive' && round.players.some(p => p.result === 'loss');
  const me = round.players.find((player) => player.id === actorId);
  const paused = room.flow?.pausedAt != null;
  const planning=room.decisionAt!=null&&round.phase==='playing';
  const planned=actorId?rooms.intents?.[actorId]:undefined;
  const mayReveal=room.match?.config.bustVisibility==='optional'&&chosen?.hands.some(h=>h.status==='bust')&&me?.hands?.every(h=>!h.hiddenCount)!==true;
  const myTurn = !planning && !room.openingMoves && !paused && connected && round.phase === 'playing' && round.currentPlayerId === actorId && (round.currentHandIndex??0)===handIndex && !!hand;
  const disabled = !connected || rooms.busy || rooms.replaced;
  const current = round.players.find((player) => player.id === round.currentPlayerId);
  const perspectiveId=eligible.find(p=>p.id===rooms.participantId)?.id??eligible[0]?.id??rooms.participantId;
  const perspectivePlayer=round.players.find(p=>p.id===perspectiveId);
  const ownSeatTurn=!planning&&connected&&round.currentPlayerId===perspectiveId&&round.phase==='playing';
  const opponents = tableOrder(round.players,perspectiveId).filter((player) => player.id !== perspectiveId);
  const positions = getSeatPositions(opponents.length);
  const nextSeat=positions[opponents.findIndex(p=>p.id===nextActor)];const cameraDirection=nextSeat?.side==='left'?-1:nextSeat?.side==='right'?1:0;
  const nextPlayers = room.match?room.match.players.filter(p=>!p.withdrawn&&!p.eliminated&&(room.match!.config.scoring!=='gold'||p.gold>=room.match!.config.stake)).map(p=>p.id):round.players.filter((player) => room.members.some((member) => member.id === player.id && member.connected && member.participation === 'approved')).map((player) => player.id);
  const guidance = !myTurn&&controlled.some(p=>p.playerId===round.currentPlayerId) ? `Você está consultando outra mão. Selecione ${current?.nickname??'a mão da vez'} para jogar.` : myTurn && hand ? (hand.total===21?'Você chegou a 21. Pare para manter a mão.':hand.total+' na mão · faltam '+(21-hand.total)+' para 21. Peça ou pare.') : myTurn ? 'Peça mais uma carta ou mantenha sua mão.' : me?.status === 'blackjack' ? 'Blackjack! Sua mão está fechada. Aguarde o resultado.' : me?.status === 'bust' ? 'Sua mão estourou. Aguarde o resultado da rodada.' : me?.status === 'stood' ? 'Você parou. Aguarde o resultado da rodada.' : me?.status === 'withdrawn' ? 'Você saiu desta rodada. Aguarde a próxima.' : !me ? 'Você está assistindo a esta rodada.' : 'Acompanhe a mesa. As ações ficam disponíveis na sua vez.';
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
    {room.match?.phase === 'finished'
      ? <ResultBanner key={'final'+round.id} label="21 · Partida"
          names={room.match.players.filter(p => room.match?.winnerIds.includes(p.id)).map(p => p.nickname)}
          tie={room.match.winnerIds.length > 1}
          summary={room.match.config.scoring==='free'?'':room.match.players.map(p=>p.nickname+' '+(room.match?.config.scoring==='gold'?p.gold+' gold':p.points+' pts')).join(' · ')} />
      : round.phase === 'finished' && !round.cancelled &&
        <ResultBanner key={round.id} label="21 · Rodada"
          names={wins.length ? wins : pushes.length ? pushes : bankWon ? ['Banca'] : []}
          tie={!wins.length && pushes.length > 0} />}
    <header className="game-topbar"><div className="game-brand"><strong>CONFRARIA <span>21</span></strong><span>{room.match?.config.mode==='competitive'?'Entre jogadores':'Contra a banca'} · Rodada {round.number} · Sala {room.code}</span>{room.match&&<MatchStatus match={room.match}/>}</div><div className="game-toolbar">{controlled.length>1&&<label className="hand-controller"><span>Controlar mão</span><select aria-label="Controlar mão" value={actorId??''} onChange={e=>setSelection({roundId:round.id,turnKey,playerId:e.target.value})}>{controlled.map(p=><option key={p.playerId} value={p.playerId}>{p.nickname}{p.kind==='npc'?' · personagem':' · você'}</option>)}</select></label>}<span className={connected ? 'online' : 'offline'} role="status">{connected ? 'Conectado' : 'Sem conexão'}</span><TablePauseButton room={room} rooms={rooms} disabled={disabled}/><SoundButton sound={sound}/><button className="secondary" onClick={() => { void toggleFullscreen(); }}>{fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}</button><TableMenuButton room={room} rooms={rooms} open={details} onToggle={()=>setDetails(value=>!value)}/></div></header>
    <div className="game-body"><div className="game-playfield" data-result={round.phase==='finished'?(round.cancelled?'cancel':me?.result==='win'?'win':me?.result==='loss'?'loss':'watch'):undefined} data-density={opponents.length > 5 ? 'crowded' : 'normal'} data-hand-phase={presentation.phase} data-advanced={!!room.match}>
      <HandCamera phase={presentation.phase} direction={cameraDirection} serial={presentation.serial}><div className="arena-atmosphere" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => <i key={index} style={{ '--orb-index': index } as CSSProperties}/>)}</div>
      <div className="table-surface" data-testid="table-surface" aria-hidden="true"><div className="table-felt"><span className="felt-inner-line"/><span className="felt-constellation">✦</span></div></div>
      {room.match?.config.mode!=='competitive'&&<div className="dealer-area"><span className="dealer-crest" aria-hidden="true">♜</span><span className="game-eyebrow">{room.match?.config.dealer==='manual'?'BANCA DO ANFITRIÃO':'BANCA AUTOMÁTICA'}</span><div className="dealer-cards" key={round.id}>{[...round.dealer.cards,...Array.from({ length: round.dealer.hiddenCount }, () => undefined)].map((card, index) => <PlayingCard {...(card ? { card } : {})} index={index} key={index}/>)}</div><span className="dealer-total">{round.dealer.total === null ? 'Uma carta permanece oculta' : <>Banca: <AnimatedValue value={round.dealer.total}/>{round.dealer.blackjack?' · Blackjack':''}</>}</span></div>}
      <div className="card-shoe" aria-hidden="true"><i/><i/><i/><span>✦</span></div>
      <div key={`seats:${round.id}`} className="opponent-row" aria-label="Participantes da rodada">{opponents.map((player, index) => <PlayerSeat po={room.po?.[player.id]??DEFAULT_TABLE_PO} connected={room.members.find(m=>m.id===player.id)?.connected} absent={room.members.find(m=>m.id===player.id)?.absent} deadline={room.match?.turnDeadline??null} duration={room.match?.config.turnSeconds??0} frozenAt={room.flow?.pausedAt ?? null} key={player.id} player={player} position={positions[index]!} index={index} active={!planning&&round.currentPlayerId === player.id}/>)}</div>
      <div className="table-center-mark" aria-hidden="true"><span>CONFRARIA</span><strong>21</strong><small>{room.match?.config.mode==='competitive'?'ENTRE JOGADORES':'CONTRA A BANCA'}</small></div>
      </HandCamera><TableMotion room={room} viewerId={rooms.participantId} connected={connected} sound={sound}/><div className={`announcement-wrap ${round.phase === 'finished' ? `round-result result-${me?.result ?? 'watch'}` : ''}`} key={`${round.id}:${round.phase}:${round.currentPlayerId}`}><div className="turn-announcement" role="status" data-testid="turn-status">{round.phase === 'finished' ? round.cancelled ? 'Rodada cancelada' : me?.result ? resultText[me.result] : 'Rodada concluída' : planning ? 'Escolha inicial de todos' : room.openingMoves ? 'Jogada inicial de '+(current?.nickname??'cada jogador') : round.stage==='dealer' ? 'Vez da banca' : myTurn ? 'Sua vez' : `Vez de ${current?.nickname ?? 'aguardar'}`}</div>{planning&&<TurnClock deadline={room.decisionAt??null} duration={room.settings.decisionSeconds??0} frozenAt={room.flow?.pausedAt??null}/>}{myTurn && <span className="turn-help">Escolha sua próxima jogada</span>}</div>
      <section data-hand-player-id={actorId??undefined} data-hand-phase={presentation.phase} key={`hand:${round.id}`} className="own-hand" aria-label="Sua mão" data-testid="own-hand">{hand?<><div className={'hand-focus-banner '+(myTurn?'playing-controlled-hand':'')} role="status" aria-live="polite" data-testid="blackjack-hand-banner"><strong>{myTurn?'Você joga como '+chosen?.nickname:inspecting?'Consultando a mão de '+chosen?.nickname:'Mão de '+chosen?.nickname}</strong><span>{chosen?.kind==='npc'?'Personagem · ':''}Mão {handIndex+1}{chosen&&chosen.hands.length>1?' de '+chosen.hands.length:''}</span><span>{chosen?.kind==='npc'?'Total de '+chosen.nickname:'Seu total'}: <AnimatedValue key={actorId+":"+handIndex} value={hand.total}/>{activeHand?.status==='bust'?' · Estourou':''}{hand.blackjack?' · BLACKJACK':hand.soft?' · Ás 1 ou 11':''}{room.match?.config.scoring==='gold'?' · '+(activeHand?.stake??0)+' gold':''}</span></div><div className="hand-row">{perspectivePlayer && <div className={`viewer-seat hand-side-seat ${ownSeatTurn ? 'active-turn' : ''}`}  data-testid="viewer-seat"><span className="seat-monogram"><TableIdentity id={perspectivePlayer.id} nickname={perspectivePlayer.nickname}/></span><div><strong>{perspectivePlayer.nickname} · {room.po?.[perspectivePlayer.id]??DEFAULT_TABLE_PO} PO <small>{perspectiveId===rooms.participantId?(actorId===perspectiveId?'VOCÊ':''):'PERSONAGEM'}</small></strong><span>{ownSeatTurn ? 'Jogando agora' : perspectivePlayer.result ? resultText[perspectivePlayer.result] : 'Seu lugar na mesa'}</span>{ownSeatTurn&&<TurnClock deadline={room.match?.turnDeadline??null} duration={room.match?.config.turnSeconds??0} frozenAt={room.flow?.pausedAt ?? null}/>}</div></div>}{chosen&&chosen.hands.length>1?<div className="split-hands">{chosen.hands.map((h,index)=><div key={index} className={`split-hand ${index===handIndex?'current-split':''}`}><small>Mão {index+1} · <AnimatedValue value={h.view.total}/> · {h.status==='playing'?'em jogo':h.status==='bust'?'estourou':'fechada'}</small><div className="own-cards">{h.view.cards.map((c,i)=><PlayingCard key={i} card={c} index={i}/>)}</div></div>)}</div>:<div className="own-cards">{hand.cards.map((card,index)=><PlayingCard card={card} index={index} key={index}/>)}</div>}</div></>:<p>{me && me.status!=='withdrawn'&&connected?'Confirmando sua mão…':'Você está assistindo. Sua participação pode ser aprovada para a próxima partida.'}</p>}</section>
      {round.phase === 'finished' && me?.result === 'win' && <div className="victory-sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} style={{ '--spark-index': index } as CSSProperties}/>)}</div>}
    <div className="game-actionbar scene-actions" role="group" aria-label="Ações da mesa" data-testid="game-controls"><div className="action-message"><TableFlowStatus room={room}/>{round.cancelled&&<p role="status">{round.cancelled}</p>}{rooms.error && <p role="alert">{rooms.error}</p>}{!connected && <p>Conexão perdida. As ações estão bloqueadas.</p>}{fullscreenError && <p role="status">{fullscreenError}</p>}{round.phase === 'playing' && !paused && !rooms.error && connected && <span>{guidance}</span>}</div><div className="main-game-actions">{round.phase==='finished'&&round.handsRevealed&&<RevealedResults key={round.id} round={round}/>} {planning&&chosen&&actorId&&<div className="table-initial-choices" role="group" aria-label="Escolha inicial"><button aria-pressed={planned==='hit'} disabled={disabled||paused||hand?.total===21} onClick={()=>{void rooms.command({action:'game-intent',playerId:actorId,roundId:round.id,move:'hit'});}}>Pedir carta</button><button className="secondary" aria-pressed={planned==='stand'} disabled={disabled||paused} onClick={()=>{void rooms.command({action:'game-intent',playerId:actorId,roundId:round.id,move:'stand'});}}>Parar</button></div>}{mayReveal&&actorId&&<button className="secondary" disabled={disabled} onClick={()=>{void rooms.command({action:'game-show',playerId:actorId,roundId:round.id});}}>Mostrar minha mão</button>}{!planning&&round.phase === 'playing' && me?.status === 'playing' && <><button disabled={!myTurn || disabled || room.match?.config.manualTwentyOne===true&&!activeHand?.moves.includes('hit')} onClick={() => move('hit')}>Pedir carta</button><button className="secondary" disabled={!myTurn || disabled} onClick={() => move('stand')}>Parar</button>{room.match?.config.double&&<button disabled={!myTurn||disabled||!activeHand?.moves.includes('double')} onClick={()=>move('double')}>Dobrar</button>}{room.match?.config.split&&<button disabled={!myTurn||disabled||!activeHand?.moves.includes('split')} onClick={()=>move('split')}>Dividir par</button>}</>}{host&&round.stage==='dealer'&&round.phase==='playing'&&round.dealerActions?.map(action=><button key={action} disabled={disabled || paused} onClick={()=>{void rooms.command({action:'dealer-action',move:action,roundId:round.id,expectedRevision:round.revision});}}>{action==='reveal'?'Revelar banca':action==='hit'?'Comprar para a banca':round.players.some(p=>p.status==='playing')?'Parar banca':'Finalizar banca'}</button>)}{round.phase === 'finished' && host && <>{(!room.match||room.match.phase==='active')&&<button disabled={disabled || paused || nextPlayers.length === 0 || nextPlayers.length > room.maxPlayers} onClick={() => { void rooms.command({ action: 'start-round', playerIds: nextPlayers, expectedRoomRevision: room.revision }); }}>{room.match?'Próxima rodada':'Nova rodada'}</button>}</>}</div></div>
    </div>
    {details&&<TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} lanUrls={lanUrls} onClose={()=>setDetails(false)}
      playing={round.phase==='playing'} force={{label:'Forçar parar a vez atual',disabled:planning||!!room.openingMoves,run:()=>{void rooms.command({action:'skip-turn',roundId:round.id,expectedRevision:round.revision});}}}
      rules={room.match?twentyOneVictory(room.match.config)+' '+twentyOneVisibility(room.match.config):'Blackjack contra a banca com cartas escondidas.'}/>}</div>
    {room.match&&room.match.config.scoring!=='free'&&<ScoreDock><MatchScoreboard match={room.match}/></ScoreDock>}

    <div className="game-rotation" role="status">Gire o aparelho para jogar na horizontal. Sua sala continua conectada.</div>
  </main>;
}

