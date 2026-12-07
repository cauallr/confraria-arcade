import {RUNE_COLOR_NAMES,RUNE_VALUE_NAMES} from '@confrade/shared';
import type {RuneCard as Card,RuneColor} from '@confrade/shared';
export function runeLabel(card:Card,chosenColor?:RuneColor) {const color=card.color??chosenColor;return `${RUNE_VALUE_NAMES[card.value]}${color?` de ${RUNE_COLOR_NAMES[color]}`:''}`;}
export function RuneCardFace({card,chosenColor}:{card:Card;chosenColor?:RuneColor|undefined}) {
  const symbol=card.value==='skip'?'⊘':card.value==='reverse'?'↶':card.value==='wild'?'✦':RUNE_VALUE_NAMES[card.value];
  const color=card.color??chosenColor;
  return <span className={`rune-face rune-${color??'wild'} ${card.color===null&&chosenColor?'wild-chosen':''}`} data-chosen-color={card.color===null?chosenColor:undefined}><span className="rune-corner">{symbol}</span><strong className="rune-symbol">{symbol}</strong><small className="rune-card-name">{color?RUNE_COLOR_NAMES[color]:'Coringa'}</small><span className="rune-corner rune-corner-bottom" aria-hidden="true">{symbol}</span></span>;
}
