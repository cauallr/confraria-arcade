import type {PrivateDiscardHand,Room} from '@confrade/shared';
export interface HandSelection {roundId:string;turn:number;playerId:string}
/** Inspection lasts for this turn only. The next controlled turn always selects its actor. */
export function runeController(room:Room,viewerId:string|null,hands:PrivateDiscardHand[],selection:HandSelection|null) {
  const round=room.discard!.round;
  const controlled=(id:string)=>id===viewerId||room.npcs.some(p=>p.id===id&&p.controllerId===viewerId);
  const manual=selection?.roundId===round.id&&selection.turn===round.turn&&controlled(selection.playerId)&&round.players.some(p=>p.id===selection.playerId&&!p.withdrawn)?selection.playerId:null;
  const own=round.players.find(p=>p.id===viewerId&&!p.withdrawn)?.id;
  const firstNpc=round.players.find(p=>!p.withdrawn&&room.npcs.some(n=>n.id===p.id&&n.controllerId===viewerId))?.id;
  const automatic=round.phase==='playing'&&round.currentPlayerId&&controlled(round.currentPlayerId)?round.currentPlayerId:null;
  const actorId=manual??automatic??own??firstNpc??viewerId;
  return {actorId,hand:hands.find(p=>p.playerId===actorId),perspectiveId:own??firstNpc??viewerId,inspecting:!!manual&&manual!==automatic};
}
export function controlledTurnLabel(hand:PrivateDiscardHand|undefined,myTurn:boolean) {
  if(!hand)return 'Aguardando sua mão autorizada';
  return `${myTurn?'Você joga como':'Consultando a mão de'} ${hand.nickname}`;
}
