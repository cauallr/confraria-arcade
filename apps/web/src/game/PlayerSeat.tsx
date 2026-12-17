import type {Card, PublicRound} from '@confrade/shared';
import type {SeatPosition} from './seatLayout.js';
import {TableSeat} from './TableSeat.js';
import {PlayingCard} from './PlayingCard.js';
const statusText={playing:'Aguardando',stood:'Parou',bust:'Estourou',blackjack:'Aguardando',withdrawn:'Desistiu'};
const resultText={win:'Vitória',loss:'Derrota',push:'Empate'};
function publicCards(hand:NonNullable<PublicRound['players'][number]['hands']>[number]) {
  const hidden:(Card|undefined)[]=Array.from({length:hand.hiddenCount??0});
  return hand.hiddenFirst?[...hidden,...hand.cards]:[...hand.cards,...hidden];
}
export function PlayerSeat({po,player,position,active,index,connected=true,absent=false,deadline=null,duration=0,frozenAt=null}:{po:number;player:PublicRound['players'][number];position:SeatPosition;active:boolean;index:number;connected?:boolean|undefined;absent?:boolean|undefined;deadline?:number|null;duration?:number;frozenAt?:number|null}) {
  return <TableSeat po={po} connected={connected} absent={absent} deadline={deadline} duration={duration} frozenAt={frozenAt} id={player.id} nickname={player.nickname} cardCount={player.cardCount} status={player.result?resultText[player.result]:active?'Jogando agora':statusText[player.status]} active={active} index={index} position={position} result={player.result}>
    {player.hands&&<div className="seat-open-hands" data-testid="public-player-hands" aria-label={`Cartas visíveis de ${player.nickname}`}>{player.hands.map((hand,h)=><div className="seat-open-hand" key={h}><div>{publicCards(hand).map((card,i)=><PlayingCard key={i} {...(card?{card}:{})} index={i}/> )}</div><strong>{player.hands!.length>1?`Mão ${h+1}: `:''}{hand.total===null?'Total oculto':hand.total}{hand.status==='bust'?' · Estourou':''}</strong>{!!hand.hiddenCount&&<small>{hand.hiddenCount} oculta{hand.hiddenCount===1?'':'s'}</small>}</div>)}</div>}
  </TableSeat>;
}
