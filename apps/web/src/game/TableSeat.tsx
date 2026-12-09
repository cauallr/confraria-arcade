import {TableIdentity} from './TableSocial.js';
import type {CSSProperties,ReactNode} from 'react';
import type {SeatPosition} from './seatLayout.js';
import {TurnClock} from './MatchPanels.js';
export function TableSeat({id,nickname,po,cardCount,status,active,index,position,result,controlled=false,connected=true,absent=false,deadline=null,duration=0,frozenAt=null,children,order}:{id:string;nickname:string;po?:number|undefined;cardCount:number;status:string;active:boolean;index:number;position:SeatPosition;result?:'win'|'loss'|'push'|null;controlled?:boolean;connected?:boolean|undefined;absent?:boolean|undefined;deadline?:number|null;duration?:number;frozenAt?:number|null;children?:ReactNode;order?:number}) {
  const letters=Array.from(nickname);const compactName=letters.length>8?letters.slice(0,3).join('')+'·'+letters.slice(-4).join(''):nickname;
  const showPO=po!==undefined;
  const presence=absent?'Ausente':!connected?'Desconectado':status;
  return <div className={`opponent-seat table-seat seat-${position.side} ${active?'active-turn':''} ${!connected?'seat-away':''} ${result?`seat-result-${result}`:''}`} role="group" data-testid="player-seat" data-controlled={controlled||undefined} data-player-id={id} data-seat-order={order} data-show-po={showPO||undefined} style={{'--seat-x':`${position.x}%`,'--seat-y':`${position.y}%`,'--seat-compact-y':`${position.compactY??position.y}%`,'--seat-index':index} as CSSProperties} aria-label={`${nickname}: ${active?'jogando agora, ':''}${presence}`}>
    <div className="seat-portrait"><span className="seat-monogram"><TableIdentity id={id} nickname={nickname} index={index+1} facing={position.side==='left'?'right':position.side==='right'?'left':'center'}/></span>{showPO&&<small className="seat-po">{po} PO</small>}{active&&<TurnClock deadline={deadline} duration={duration} frozenAt={frozenAt}/>}</div>
    <div className="seat-nameplate"><strong title={nickname}><span className="seat-name-full">{nickname}</span><span className="seat-name-compact" aria-hidden="true">{compactName}</span></strong><span className="seat-state" title={presence}>{controlled?'♟ ':''}{presence}</span></div>
    {order&&<span className="seat-order-number" aria-label={`Assento ${order}`}>{order}</span>}
    {children??<div className="opponent-backs" role="img" aria-label={`${cardCount} cartas ocultas`}>{Array.from({length:Math.min(cardCount,5)},(_,card)=><i key={card} style={{'--back-index':card} as CSSProperties}/>)}<b className="seat-card-count" key={cardCount}>{cardCount}</b></div>}
  </div>;
}
