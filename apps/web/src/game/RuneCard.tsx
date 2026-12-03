import {RUNE_COLOR_NAMES,RUNE_VALUE_NAMES} from '@confrade/shared';
import type {RuneCard as Card} from '@confrade/shared';
export function runeLabel(card:Card) {return `${RUNE_VALUE_NAMES[card.value]}${card.color?` de ${RUNE_COLOR_NAMES[card.color]}`:''}`;}
export function RuneCardFace({card}:{card:Card}) {
  const symbol=card.value==='skip'?'⊘':card.value==='reverse'?'↶':card.value==='wild'?'✦':RUNE_VALUE_NAMES[card.value];
  return <span className={`rune-face rune-${card.color??'wild'}`}><span className="rune-corner">{symbol}</span><strong className="rune-symbol">{symbol}</strong><small className="rune-card-name">{card.color?RUNE_COLOR_NAMES[card.color]:'Coringa'}</small><span className="rune-corner rune-corner-bottom" aria-hidden="true">{symbol}</span></span>;
}
