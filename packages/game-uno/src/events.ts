import type {RuneEvent} from '@confrade/shared';
import type {DiscardRound} from './types.js';
type EventInput=RuneEvent extends infer E?E extends RuneEvent?Omit<E,'id'>:never:never;
/** Presentation metadata contains only already-public played cards and hidden draw counts. */
export function recordRuneEvent(round:DiscardRound,event:EventInput) {
  round.events.push({...event,id:++round.eventSequence});round.events=round.events.slice(-32);
}
