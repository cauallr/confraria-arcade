import type {PublicRound} from '@confrade/shared';
import type {SeatPosition} from './seatLayout.js';
import {TableSeat} from './TableSeat.js';
const statusText={playing:'Aguardando',stood:'Parou',bust:'Estourou',blackjack:'Blackjack',withdrawn:'Desistiu'};
const resultText={win:'Vitória',loss:'Derrota',push:'Empate'};
export function PlayerSeat({player,position,active,index,avatarId,connected=true,absent=false,deadline=null,duration=0}:{player:PublicRound['players'][number];position:SeatPosition;active:boolean;index:number;avatarId?:string|null|undefined;connected?:boolean|undefined;absent?:boolean|undefined;deadline?:number|null;duration?:number}) {
  return <TableSeat connected={connected} absent={absent} deadline={deadline} duration={duration} avatarId={avatarId} id={player.id} nickname={player.nickname} cardCount={player.cardCount} status={player.result?resultText[player.result]:active?'Jogando agora':statusText[player.status]} active={active} index={index} position={position} result={player.result}/>;
}
