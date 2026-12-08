import type {PublicRound} from '@confrade/shared';
import type {SeatPosition} from './seatLayout.js';
import {TableSeat} from './TableSeat.js';
import {PlayingCard} from './PlayingCard.js';
const statusText={playing:'Aguardando',stood:'Parou',bust:'Estourou',blackjack:'Blackjack',withdrawn:'Desistiu'};
const resultText={win:'Vitória',loss:'Derrota',push:'Empate'};
export function PlayerSeat({player,position,active,index,avatarId,connected=true,absent=false,deadline=null,duration=0}:{player:PublicRound['players'][number];position:SeatPosition;active:boolean;index:number;avatarId?:string|null|undefined;connected?:boolean|undefined;absent?:boolean|undefined;deadline?:number|null;duration?:number}) {
  return <TableSeat connected={connected} absent={absent} deadline={deadline} duration={duration} avatarId={avatarId} id={player.id} nickname={player.nickname} cardCount={player.cardCount} status={player.result?resultText[player.result]:active?'Jogando agora':statusText[player.status]} active={active} index={index} position={position} result={player.result}>
    {player.hands&&<div className="seat-open-hands" data-testid="public-player-hands" aria-label={`Cartas visíveis de ${player.nickname}`}>{player.hands.map((hand,h)=><div className="seat-open-hand" key={h}><div>{hand.cards.map((card,i)=><PlayingCard key={i} card={card} index={i}/>)}{Array.from({length:Math.min(hand.hiddenCount??0,5)},(_,i)=><PlayingCard key={'hidden'+i} index={hand.cards.length+i}/>)}</div><strong>{player.hands!.length>1?`Mão ${h+1}: `:''}{hand.total===null?'Total oculto':hand.total}{hand.status==='bust'?' · Estourou':''}</strong>{!!hand.hiddenCount&&<small>{hand.hiddenCount} oculta{hand.hiddenCount===1?'':'s'}</small>}</div>)}</div>}
  </TableSeat>;
}
