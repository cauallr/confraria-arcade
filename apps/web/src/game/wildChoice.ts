import type {PrivateDiscardHand,PublicDiscardMatch,RuneCard} from '@confrade/shared';

export interface WildChoice {cardId:string;playerId:string;roundId:string;turn:number;revision:number}

/** A color selection belongs to one authorized hand and one exact server revision. */
export function selectedWild(choice:WildChoice|null,round:PublicDiscardMatch['round'],hand:PrivateDiscardHand|undefined,canAct:boolean):RuneCard|null {
  if(!choice||!canAct||!hand||hand.playerId!==choice.playerId||round.currentPlayerId!==choice.playerId||choice.roundId!==round.id||choice.turn!==round.turn||choice.revision!==round.revision)return null;
  return hand.cards.find(c=>c.id===choice.cardId&&c.color===null&&hand.playableIds.includes(c.id))??null;
}

export function invalidRuneReason(card:RuneCard,round:PublicDiscardMatch['round'],hand:PrivateDiscardHand):string {
  if(card.value==='wild-four'&&hand.cards.some(c=>c.color===round.color))return 'O +4 só pode ser jogado quando você não tem nenhuma carta da cor atual. O coringa comum não tem essa restrição.';
  if(round.pendingDraw)return `Esta carta não pode acumular a compra. Use Comprar ${round.pendingDraw}.`;
  if(hand.canPass)return 'Depois de comprar, você só pode jogar a carta recém-comprada ou passar.';
  return 'Combine a cor, o número ou o símbolo da carta da mesa.';
}
