import type {PrivateDiscardHand} from '@confrade/shared';
import {RuneCardFace,runeLabel} from './RuneCard.js';
export function RuneMasterHands({hands,selectedId,currentId,onSelect,onClose}:{hands:PrivateDiscardHand[];selectedId:string|null;currentId:string|null;onSelect:(id:string)=>void;onClose:()=>void}) {
  return <aside className="master-hands" aria-label="Mãos do mestre" data-testid="master-hands">
    <header><div><span className="private-label">SÓ VOCÊ VÊ</span><h2>Mãos do mestre</h2></div><button className="secondary" onClick={onClose} aria-label="Recolher mãos do mestre">×</button></header>
    <p>Troca automática na vez dos seus personagens. Toque no nome para consultar outra mão.</p>
    <div className="master-hands-list">{hands.map(hand=><section className={`master-hand ${hand.playerId===selectedId?'selected-master-hand':''} ${hand.playerId===currentId?'current-master-hand':''}`} key={hand.playerId} data-testid="master-hand" data-player-id={hand.playerId}>
      <button className="master-hand-select" aria-label={`Selecionar mão de ${hand.nickname}`} aria-pressed={hand.playerId===selectedId} onClick={()=>onSelect(hand.playerId)}><strong>{hand.nickname}</strong><span>{hand.playerId===currentId?'VEZ AGORA':hand.kind==='npc'?'PERSONAGEM':'VOCÊ'} · {hand.cards.length} cartas</span></button>
      <div className="master-hand-cards" role="group" aria-label={`Cartas de ${hand.nickname}`}>{hand.cards.map(card=><span key={card.id} className="master-preview-card" role="img" aria-label={runeLabel(card)} title={runeLabel(card)}><RuneCardFace card={card}/></span>)}</div>
    </section>)}</div>
  </aside>;
}
