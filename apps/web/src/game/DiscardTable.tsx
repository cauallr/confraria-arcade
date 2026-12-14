import { ResultBanner } from '../game/ResultBanner.js';
import {TableIdentity} from './TableSocial.js';
import {TableFlowStatus, TablePauseButton} from './TableFlow.js';
import {useEffect,useRef,useState} from 'react';
import {DEFAULT_TABLE_PO,isRuneDraw,RUNE_COLORS,RUNE_COLOR_NAMES,runeComboKind} from '@confrade/shared';
import type {CSSProperties} from 'react';
import {TableMotion} from './TableMotion.js';
import {useCardLayout} from './useCardLayout.js';
import {AnimatedValue} from './AnimatedValue.js';
import {HandCamera} from './HandCamera.js';
import {useHandPresentation} from './useHandPresentation.js';
import {runeController,controlledTurnLabel} from './runeController.js';
import type {HandSelection} from './runeController.js';
import {RuneMasterHands} from './RuneMasterHands.js';
import type {DiscardMove,Room,RuneColor} from '@confrade/shared';
import type {RoomsModel} from '../rooms/types.js';
import type {SoundModel} from '../audio/useSoundEffects.js';
import {SoundButton} from '../audio/useSoundEffects.js';
import {TableDetails,TableMenuButton} from './TableDetails.js';
import {Modal} from '../ui/Modal.js';
import {TableSeat} from './TableSeat.js';
import {getSeatPositions,tableOrder} from './seatLayout.js';
import {selectedWild,invalidRuneReason} from './wildChoice.js';
import type {WildChoice} from './wildChoice.js';
import {RuneCardFace,runeLabel} from './RuneCard.js';
import {ScoreDock,TurnClock} from './MatchPanels.js';

export function DiscardTable({room,rooms,connected,lanUrls,sound}:{room:Room;rooms:RoomsModel;connected:boolean;lanUrls:string[];sound:SoundModel}) {
  const ref=useRef<HTMLElement>(null);
  const [feedback,setFeedback]=useState<{text:string;id:number}|null>(null);
  useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(null),2200);return()=>clearTimeout(timer);},[feedback]);
  const [details,setDetails]=useState(false);
  const [selection,setSelection]=useState<HandSelection|null>(null);const [showHands,setShowHands]=useState(true);const [wild,setWild]=useState<WildChoice|null>(null);
  const [fullscreen,setFullscreen]=useState(()=>!!document.fullscreenElement);const [fullscreenError,setFullscreenError]=useState('');
  useEffect(()=>{const changed=()=>setFullscreen(!!document.fullscreenElement);document.addEventListener('fullscreenchange',changed);return ()=>document.removeEventListener('fullscreenchange',changed);},[]);
  const state=room.discard!;const round=state.round;const host=room.hostId===rooms.participantId;
  const hands=rooms.discardHands;const control=runeController(room,rooms.participantId,hands,selection);const {perspectiveId}=control;
  const manual=selection?.roundId===round.id&&selection.turn===round.turn;
  const allowed=round.players.filter(p=>!p.withdrawn&&(p.id===rooms.participantId||room.npcs.some(n=>n.id===p.id&&n.controllerId===rooms.participantId))).map(p=>p.id);
  const presentation=useHandPresentation({scope:room.id+':'+round.id+':'+room.hostId,target:control.actorId,allowed,enabled:connected&&!rooms.replaced,automatic:!manual,keepCurrent:round.phase==='finished'});
  const actorId=presentation.displayed;const hand=hands.find(h=>h.playerId===actorId);const inspecting=control.inspecting;
  useCardLayout(ref,round.id+':'+actorId,round.revision,connected);

  const current=round.players.find(p=>p.id===round.currentPlayerId);const showMasterHands=host&&room.npcs.length>0&&showHands;
  function selectHand(playerId:string){setWild(null);setSelection({roundId:round.id,turn:round.turn,playerId});}
  const ownSeatTurn=connected&&round.phase==='playing'&&round.currentPlayerId===perspectiveId;
  const showPO=room.tableSettings?.bets.discard.enabled===true;
  const playerPO=(id:string)=>showPO?(room.po?.[id]??room.pokerFunds?.[id]??DEFAULT_TABLE_PO):undefined;
  const perspectiveNpc=room.npcs.some(p=>p.id===perspectiveId);
  const paused=room.flow?.pausedAt != null;
  const myTurn=!paused&&connected&&round.phase==='playing'&&round.currentPlayerId===actorId&&!!hand;
  const disabled=!connected||rooms.busy||rooms.replaced;const actionDisabled=disabled||paused;
  const [arranging,setArranging]=useState(false);
  const [sourceCard,setSourceCard]=useState<string|null>(null);
  const [orders,setOrders]=useState<Record<string,string[]>>({});
  const [combo,setCombo]=useState<{key:string;ids:string[]}|null>(null);
  const comboKey=[round.id,round.turn,actorId].join(':');
  const comboIds=combo?.key===comboKey?combo.ids:null;
  const comboCards=comboIds?.flatMap(id=>hand?.cards.find(card=>card.id===id)??[]);
  const comboKind=runeComboKind(comboCards??[],state.config.fast);
  const comboCanAnnounce=!!comboKind&&hand?.cards.length===(comboIds?.length??0)+1&&!current?.announced;
  const order=new Map((actorId?orders[actorId]:undefined)?.map((id,index)=>[id,index] as const));
  const orderedCards=[...(hand?.cards??[])].sort((a,b)=>(order.get(a.id)??1000)-(order.get(b.id)??1000));
  function rearrange(source:string,target:string) {
    if(!actorId||source===target)return;
    const cards=orderedCards.map(card=>card.id);const from=cards.indexOf(source),to=cards.indexOf(target);
    if(from<0||to<0)return;
    cards.splice(from,1);cards.splice(to,0,source);setOrders(previous=>({...previous,[actorId]:cards}));setSourceCard(null);
  }
  const seatOrder=tableOrder(round.players,perspectiveId);const opponents=seatOrder.filter(p=>p.id!==perspectiveId);const positions=getSeatPositions(opponents.length).map(p=>({...p,compactY:12+(p.y-16)*55/70}));
  const nextSeat=positions[opponents.findIndex(p=>p.id===presentation.requested)];const cameraDirection=nextSeat?.side==='left'?-1:nextSeat?.side==='right'?1:0;
  const myPlayer=round.players.find(p=>p.id===perspectiveId);const winners=state.players.filter(p=>state.winnerIds.includes(p.id)).map(p=>p.nickname).join(', ');
  const turnText=round.phase==='finished'?round.cancelled?'Rodada cancelada':round.winnerId===actorId?'Você venceu a rodada':`${round.players.find(p=>p.id===round.winnerId)?.nickname??'A mesa'} venceu a rodada`:myTurn?'Sua vez':`Vez de ${current?.nickname??'aguardar'}`;
  const lastPlay=round.events.filter(event=>event.kind==='play').at(-1);
  const forcedDraw=lastPlay?.kind==='play'&&isRuneDraw(lastPlay.card.value)?round.events.filter(event=>event.kind==='draw'&&event.id>lastPlay.id&&event.playerId!==lastPlay.playerId).at(-1):null;
  const penalty=round.pendingDraw||(forcedDraw?.kind==='draw'?forcedDraw.count:0);
  const debtor=round.players.find(p=>p.id===(round.pendingDraw?round.currentPlayerId:forcedDraw?.playerId));
  const wildCard=selectedWild(wild,round,hand,myTurn&&!rooms.replaced);
  function act(move:DiscardMove) {if(!actorId||!myTurn||disabled) return;void rooms.command({action:'discard-action',playerId:actorId,roundId:round.id,expectedRevision:round.revision,move});}
  function canSelectForCombo(card:NonNullable<typeof hand>['cards'][number]) {
    if(!comboIds?.length) return card.color!==null&&!!hand?.playableIds.includes(card.id);
    return comboIds.includes(card.id)||!!runeComboKind([...(comboCards??[]),card],state.config.fast);
  }
  function selectForCombo(card:NonNullable<typeof hand>['cards'][number]) {
    if(!comboIds||!canSelectForCombo(card)) return;
    const index=comboIds.indexOf(card.id);
    setCombo({key:comboKey,ids:index<0?[...comboIds,card.id]:comboIds.slice(0,index)});
  }
  async function toggleFullscreen(){try{setFullscreenError('');if(document.fullscreenElement) await document.exitFullscreen();else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();else throw new Error();}catch{setFullscreenError('A mesa já ocupa a página toda. Este navegador não permitiu ocultar suas barras.');}}
  function play(cardId:string,color:RuneColor|null) {if(color===null)setWild({cardId,playerId:actorId!,roundId:round.id,turn:round.turn,revision:round.revision});else act({type:'play',cardId});}
  return <main ref={ref} className={`blackjack-screen runa-screen tavern-game tavern-runa ${details?'details-open':''} ${showMasterHands?'master-hands-open':''}`} data-testid="discard-screen" aria-label="Mesa de Última Runa">
    {state.phase==="finished" && winners && <ResultBanner key={round.id} label="Última Runa" names={state.players.filter(p=>state.winnerIds.includes(p.id)).map(p=>p.nickname)} tie={state.winnerIds.length>1} summary={[...state.players].sort((a,b)=>b.points-a.points).map(p=>p.nickname+" "+p.points+" pts").join(" · ")} />}
    <header className="game-topbar"><div className="game-brand"><strong>ÚLTIMA <span>RUNA</span></strong><span>{state.config.fast?'Fast · ':''}Rodada {round.number} · Sala {room.code}</span><span className="match-status" data-testid="discard-match-status">{state.phase==='finished'?`Partida encerrada${winners?` · ${state.winnerIds.length>1?'Empate final':'Vencedor'}: ${winners}`:''}`:state.config.mode==='single'?'Partida única · esvazie a mão':state.config.ending==='rounds'?`${state.completedRounds} de ${state.config.rounds} rodadas concluídas`:`Campeonato · meta ${state.config.targetPoints} pontos`}</span></div><div className="game-toolbar">{hands.length>1&&<label className="hand-controller"><span>Controlar mão</span><select aria-label="Controlar mão" value={actorId??''} onChange={e=>{selectHand(e.target.value);}}>{hands.map(p=><option key={p.playerId} value={p.playerId}>{p.nickname}{p.kind==='npc'?' · personagem':' · você'}</option>)}</select></label>}<span role="status" className={connected?'online':'offline'}>{connected?'Conectado':'Sem conexão'}</span><TablePauseButton room={room} rooms={rooms} disabled={disabled}/><SoundButton sound={sound}/>{host&&room.npcs.length>0&&<button className="secondary master-hands-toggle" aria-expanded={showMasterHands} onClick={()=>setShowHands(v=>!v)}>Mãos do mestre</button>}<button className="secondary" onClick={()=>{void toggleFullscreen();}}>{fullscreen?'Sair da tela cheia':'Tela cheia'}</button><TableMenuButton room={room} rooms={rooms} open={details} onToggle={()=>setDetails(value=>!value)}/></div></header>
    <div className="game-body"><div className="game-playfield rune-playfield" data-result={round.phase==='finished'?(round.cancelled?'cancel':hands.some(h=>h.playerId===round.winnerId)?'win':hand?'loss':'watch'):undefined} data-hand-phase={presentation.phase} data-advanced="true" data-density={opponents.length>5?'crowded':'normal'}>
      <HandCamera phase={presentation.phase} direction={cameraDirection} serial={presentation.serial}><div className="table-surface" data-testid="table-surface" aria-hidden="true"><div className="table-felt"><span className="felt-inner-line"/><span className="felt-constellation">✦</span></div></div>
      <div className="opponent-row" aria-label="Participantes da rodada" key={round.id}>{opponents.map((p,index)=><TableSeat connected={room.members.find(m=>m.id===p.id)?.connected} absent={room.members.find(m=>m.id===p.id)?.absent} deadline={state.turnDeadline} duration={state.config.turnSeconds} frozenAt={room.flow?.pausedAt ?? null} key={p.id} controlled={room.npcs.some(n=>n.id===p.id&&n.controllerId===rooms.participantId)} order={round.players.findIndex(player=>player.id===p.id)+1} id={p.id} nickname={p.nickname} po={playerPO(p.id)} cardCount={p.cardCount} status={p.withdrawn?'Desistiu':`${p.cardCount} cartas${p.announced?' · Última!':''}`} active={p.id===round.currentPlayerId} index={index} position={positions[index]!} result={round.winnerId===p.id?'win':null}/>)}</div>
      <div className="rune-center"><button className="rune-deck" aria-label="Comprar do monte" title="Comprar do monte" disabled={actionDisabled||!myTurn||!hand?.canDraw} onClick={()=>act({type:'draw'})}><span aria-hidden="true">✦</span><small>{round.drawCount}</small></button><div className="rune-top" data-testid="rune-top" role="img" aria-label={'Descarte: '+runeLabel(round.topCard,round.color)}><div className={'rune-direction-orbit rune-'+round.color} data-direction={round.direction} aria-hidden="true"><i>➤</i><i>➤</i></div>{round.tableCards.map((card,index)=><div className="rune-pile-card" key={card.id} data-table-card={card.id} style={{'--pile-index':index,'--pile-depth':round.tableCards.length-1-index,'--pile-angle':((index*17)%23-11)+'deg'} as CSSProperties}><RuneCardFace card={card} chosenColor={card.id===round.topCard.id?round.color:undefined}/></div>)}</div><div className="rune-table-meta"><span className={'rune-color-pill rune-'+round.color}>{RUNE_COLOR_NAMES[round.color]}</span><span>{round.direction===1?'↻ Sentido horário':'↺ Sentido inverso'}</span>{penalty>0&&debtor&&<strong className="rune-draw-debt" data-testid="draw-debt" key={round.revision}>+{penalty}<small>{debtor.nickname} {round.pendingDraw?'compra ou acumula':'comprou'}</small></strong>}</div></div>
      </HandCamera><TableMotion room={room} viewerId={rooms.participantId} connected={connected} sound={sound}/>{round.phase==='finished'&&!round.cancelled&&hands.some(h=>h.playerId===round.winnerId)&&<div className="victory-sparks" aria-hidden="true">{Array.from({length:14},(_,index)=><i key={index} style={{'--spark-index':index} as CSSProperties}/>)}</div>}
      <div className={`announcement-wrap rune-turn ${round.phase==='finished'?'round-result':''}`}><div className="turn-announcement" role="status" data-testid="discard-turn">{turnText}</div>{myTurn&&current&&<strong className="rune-active-name">{current.nickname}</strong>}<small className="rune-live-action" role="status" data-testid="discard-event">{round.lastEvent}</small>
      {myTurn&&hand&&round.phase==='playing'&&<small className="rune-live-action">{hand.canAnnounce?'Anuncie Última antes de descartar.':hand.playableIds.length?hand.playableIds.length+' carta(s) disponível(is)':hand.canDraw?'Compre uma carta':hand.canPass?'Passe a vez':''}</small>}</div>
      <section data-hand-player-id={actorId??undefined} data-hand-phase={presentation.phase} className={"rune-own-hand "+(hand?.cards.length===1?"last-rune-hand":"")} aria-label="Mão selecionada" data-testid="discard-hand"><div className={'controlled-hand-banner '+(myTurn?'playing-controlled-hand':'')} role="status" aria-live="polite" aria-atomic="true" data-testid="controlled-hand-banner" key={round.id+':'+round.turn+':'+actorId}><strong title={controlledTurnLabel(hand,myTurn)}>{controlledTurnLabel(hand,myTurn)}</strong>{hand&&<small>{hand.kind==='npc'?'Personagem · ':''}{hand.cards.length} cartas</small>}</div>{!hand&&<p className="rune-watching">Você está assistindo. Nenhuma mão privada está disponível.</p>}{hand&&<button type="button" className="secondary rune-reorder" aria-pressed={arranging} onClick={()=>{setCombo(null);setSourceCard(null);setArranging(value=>!value);}}>{arranging?'Concluir ordem':'Organizar mão'}</button>}{hand&&<div className="hand-row">{myPlayer&&<div className={`viewer-seat hand-side-seat ${ownSeatTurn?'active-turn':''}`} data-testid="viewer-seat" data-player-id={perspectiveId} data-seat-order={round.players.findIndex(p=>p.id===perspectiveId)+1}><div className="rune-viewer-portrait"><span className="seat-monogram"><TableIdentity id={myPlayer.id} nickname={myPlayer.nickname}/></span>{showPO&&<small className="seat-po">{playerPO(myPlayer.id)} PO</small>}</div><div><strong>{myPlayer.nickname} <small>{perspectiveNpc?'PERSONAGEM':actorId===perspectiveId?'VOCÊ':''}</small></strong><span>{myPlayer.announced?'Última carta anunciada':ownSeatTurn?'Jogando agora':'Seu lugar na mesa'}</span>{ownSeatTurn&&<TurnClock deadline={state.turnDeadline} duration={state.config.turnSeconds} frozenAt={room.flow?.pausedAt ?? null}/>}</div></div>}<div className="rune-cards"><div className="rune-cards-inner" key={round.id}>{orderedCards.map(card=><button className={`rune-hand-card ${(comboIds?canSelectForCombo(card):hand.playableIds.includes(card.id))?'legal-card':'invalid-card'}`} aria-description={!comboIds&&!hand.playableIds.includes(card.id)?"Carta incompatível. Toque para ver o motivo.":undefined} key={card.id} data-card-id={card.id} aria-label={(comboIds?'Selecionar ':'Jogar ')+runeLabel(card)} title={runeLabel(card)} draggable={arranging} aria-pressed={comboIds?comboIds.includes(card.id):undefined} data-combo-selected={comboIds?.includes(card.id)||undefined} data-arrange-selected={arranging&&sourceCard===card.id}
        onDragStart={event=>{if(arranging){event.dataTransfer.setData('text/plain',card.id);setSourceCard(card.id);}}} onDragOver={event=>{if(arranging)event.preventDefault();}}
        onDrop={event=>{if(arranging){event.preventDefault();rearrange(event.dataTransfer.getData('text/plain'),card.id);}}}
        disabled={!arranging&&(actionDisabled||!myTurn||!!comboIds&&!canSelectForCombo(card))} onClick={()=>{if(comboIds){selectForCombo(card);return;}if(arranging){if(sourceCard&&sourceCard!==card.id)rearrange(sourceCard,card.id);else setSourceCard(card.id);return;}if(!hand.playableIds.includes(card.id)){setFeedback({text:invalidRuneReason(round,hand),id:performance.now()});sound.play('invalid');return;}setFeedback(null);play(card.id,card.color);}}><RuneCardFace card={card}/></button>)}</div></div></div>}</section>
    {feedback&&<p key={feedback.id} className="card-feedback" role="status">{feedback.text}</p>}
    <div className="game-actionbar scene-actions" role="group" aria-label="Ações da mesa" data-testid="game-controls"><div className="action-message"><TableFlowStatus room={room}/>{comboIds&&myTurn&&<span className="rune-combo-hint" role="status">{comboIds.length?'Selecione em ordem · '+comboIds.length+' cartas':'Comece com uma carta válida para a mesa'}</span>}{rooms.error&&<p role="alert">{rooms.error}</p>}{!myTurn&&round.phase==='playing'&&hands.some(p=>p.playerId===round.currentPlayerId)&&<span className="controller-hint">Você está consultando outra mão. Volte à mão de {current?.nickname} para jogar.</span>}{!connected&&<p role="alert">Sem conexão. As ações estão bloqueadas.</p>}{fullscreenError&&<p role="status">{fullscreenError}</p>}</div><div className="main-game-actions">{inspecting&&round.phase==='playing'&&hands.some(p=>p.playerId===round.currentPlayerId)&&<button onClick={()=>setSelection(null)}>Voltar à mão da vez</button>}{round.phase==='playing'&&hand&&!inspecting&&<>{(state.config.fast?.sequence||state.config.fast?.identical)&&<button className="secondary" aria-pressed={!!comboIds} disabled={actionDisabled||!myTurn||hand.cards.length<2} onClick={()=>{setArranging(false);setCombo(comboIds?null:{key:comboKey,ids:[]});}}>{comboIds?'Cancelar combinação':'Combinar cartas'}</button>}{comboIds?<button disabled={actionDisabled||!myTurn||!comboKind} onClick={()=>act({type:'combo',cardIds:comboIds})}>Jogar {comboIds.length} cartas</button>:<><button disabled={actionDisabled||!myTurn||!hand.canDraw} onClick={()=>act({type:'draw'})}>{round.pendingDraw?`Comprar ${round.pendingDraw}`:'Comprar carta'}</button><button className="secondary" disabled={actionDisabled||!myTurn||!hand.canPass} onClick={()=>act({type:'pass'})}>Passar</button></>}<button className="secondary" disabled={actionDisabled||!myTurn||!(comboIds?comboCanAnnounce:hand.canAnnounce)} onClick={()=>act(comboIds?{type:'announce',cardIds:comboIds}:{type:'announce'})}>Última carta!</button></>}{round.phase==='finished'&&host&&<>{state.phase==='active'&&<button disabled={disabled||paused} onClick={()=>{void rooms.command({action:'start-round',playerIds:state.players.filter(p=>!p.withdrawn).map(p=>p.id),expectedRoomRevision:room.revision});}}>Próxima rodada</button>}</>}</div></div>
    </div>{showMasterHands&&<RuneMasterHands hands={hands} selectedId={actorId} currentId={round.currentPlayerId} onSelect={selectHand} onClose={()=>setShowHands(false)}/>}
    {details&&<TableDetails room={room} rooms={rooms} disabled={disabled} sound={sound} lanUrls={lanUrls} onClose={()=>setDetails(false)}
      force={{label:'Forçar comprar e passar',run:()=>{void rooms.command({action:'skip-turn',roundId:round.id,expectedRevision:round.revision});}}}
      playing={round.phase==='playing'} rules={(state.config.fast?'Última Runa Fast · ':'')+'Coringas mudam a cor · '+(state.config.stacking==='off'?'Acúmulo desligado':state.config.stacking==='same'?'Acúmulo do mesmo tipo':'Acúmulo misto')+' · '+(state.config.announceRequired?'Esquecer última carta compra '+state.config.missedPenalty:'Anúncio opcional')}/>}</div>
    <ScoreDock><section className="match-scoreboard" aria-label="Placar da Última Runa"><h3>Placar da Última Runa</h3>
      {state.config.mode!=='single'&&<p>{state.completedRounds} rodadas concluídas</p>}
      <ol className="seat-order-list">{[...state.players].sort((a,b)=>b.points-a.points).map(p=><li key={p.id} data-player-id={p.id} data-seat-order={round.players.findIndex(player=>player.id===p.id)+1}
        aria-current={round.currentPlayerId===p.id?'step':undefined}><strong>{p.nickname}</strong><span><AnimatedValue value={p.points}/> pontos</span></li>)}</ol>
    </section></ScoreDock>

    <div className="game-rotation" role="status">Gire o aparelho para jogar na horizontal. Sua sala continua conectada.</div>
    {wildCard&&<Modal title="Escolha a próxima cor" onClose={()=>setWild(null)} closeDisabled={rooms.busy}><p className="modal-copy">Você está escolhendo a cor para {hand?.nickname}. Coringas podem mudar para qualquer cor, mesmo com cartas da cor atual na mão. O acúmulo segue as regras do lobby.</p>{rooms.error&&<p role="alert">{rooms.error}</p>}<div className="rune-color-options">{RUNE_COLORS.map(color=><button key={color} className={`rune-${color}`} disabled={disabled} onClick={()=>act({type:'play',cardId:wildCard.id,color})}>{RUNE_COLOR_NAMES[color]}</button>)}</div></Modal>}
  </main>;
}

