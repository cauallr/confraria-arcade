import {PlayerAvatar} from '../profile/PlayerAvatar.js';
import type {CSSProperties,ReactNode} from 'react';
import type {SeatPosition} from './seatLayout.js';
import {TurnClock} from './MatchPanels.js';
export function TableSeat({id,nickname,cardCount,status,active,index,position,result,controlled=false,avatarId,connected=true,absent=false,deadline=null,duration=0,children,order}:{id:string;nickname:string;cardCount:number;status:string;active:boolean;index:number;position:SeatPosition;result?:'win'|'loss'|'push'|null;controlled?:boolean;avatarId?:string|null|undefined;connected?:boolean|undefined;absent?:boolean|undefined;deadline?:number|null;duration?:number;children?:ReactNode;order?:number}) {
  const letters=Array.from(nickname);const compactName=letters.length>8?letters.slice(0,3).join('')+'·'+letters.slice(-4).join(''):nickname;
  const initials=nickname.trim().split(/\s+/u).slice(0,2).map(part=>Array.from(part)[0]??'').join('').toUpperCase();
  const presence=absent?'Ausente':!connected?'Desconectado':status;
  return <div className={`opponent-seat table-seat seat-${position.side} ${active?'active-turn':''} ${!connected?'seat-away':''} ${result?`seat-result-${result}`:''}`} role="group" data-testid="player-seat" data-controlled={controlled||undefined} data-player-id={id} data-seat-order={order} style={{'--seat-x':`${position.x}%`,'--seat-y':`${position.y}%`,'--seat-compact-y':`${position.compactY??position.y}%`,'--seat-index':index} as CSSProperties} aria-label={`${nickname}: ${active?'jogando agora, ':''}${presence}`}>
    <div className="seat-portrait"><span className="seat-monogram" aria-hidden="true">{avatarId?<PlayerAvatar nickname={nickname} avatarId={avatarId}/>:initials}</span>{active&&<TurnClock deadline={deadline} duration={duration}/>}</div>
    <div className="seat-nameplate"><strong title={nickname}><span className="seat-name-full">{nickname}</span><span className="seat-name-compact" aria-hidden="true">{compactName}</span></strong><span className="seat-state" title={presence}>{controlled?'♟ ':''}{presence}</span></div>
    {order&&<span className="seat-order-number" aria-label={`Assento ${order}`}>{order}</span>}
    {children??<div className="opponent-backs" role="img" aria-label={`${cardCount} cartas ocultas`}>{Array.from({length:Math.min(cardCount,5)},(_,card)=><i key={card} style={{'--back-index':card} as CSSProperties}/>)}<b className="seat-card-count" key={cardCount}>{cardCount}</b></div>}
  </div>;
}
