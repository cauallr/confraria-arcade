import type {Room} from '@confrade/shared';
export type SoundCue='deal'|'draw'|'play'|'stand'|'pass'|'announce'|'reverse'|'skip'|'penalty'|'withdraw'|'win'|'loss'|'finish'|'cancel'|'turn'|'double'|'split'|'invalid'|'shuffle'|'color'|'gold'|'reveal'|'bingo-match'|'bingo-roll'|'bingo-ball'|'bingo-mark'|'bingo-claim'|'bingo-win'|'bingo-paper'|'bingo-erase'|'bingo-line'|'poker-deal'|'poker-fold'|'poker-check'|'poker-call'|'poker-bet'|'poker-win'|'poker-pot';
/** Compare public snapshots only. Joining/restoring a room never replays its history. */
export function soundEvents(before:Room|null,after:Room|null,viewerId:string|null):SoundCue[] {
  if(!before||!after||before.id!==after.id) return [];
  const owns=(id:string|null|undefined)=>!!id&&(id===viewerId||after.npcs.some(p=>p.id===id&&p.controllerId===viewerId));
  const cues:SoundCue[]=[];const a=after.discard?.round;const b=before.discard?.round;
  if(a) {
    if(a.id!==b?.id) {if(a.revision===1)cues.push('deal');if(owns(a.currentPlayerId))cues.push('turn');return cues;}
    const participates=a.players.some(p=>owns(p.id)&&!p.withdrawn);
    const seen=b.events.at(-1)?.id??0;
    for(const event of a.events.filter(e=>e.id>seen)) {
      if(event.kind==='play') cues.push(event.card.value==='reverse'?'reverse':event.card.value==='skip'?'skip':'play');
      else if(event.kind==='draw') cues.push(event.count>1?'penalty':'draw');
      else cues.push(event.kind==='pass'?'pass':event.kind==='announce'?'announce':'withdraw');
    }
    if(a.phase==='finished'&&b.phase!=='finished') cues.push(a.cancelled?'cancel':owns(a.winnerId)?'win':participates?'loss':'finish');
    else if(owns(a.currentPlayerId)&&(b.currentPlayerId!==a.currentPlayerId||b.turn!==a.turn)) cues.push('turn');
  } else if(after.poker) {
    if(after.poker.phase==='acting'&&owns(after.poker.actorId)&&(before.poker?.phase!=='acting'||before.poker.actorId!==after.poker.actorId))cues.push('turn');
  } else if(after.round) {
    const r=after.round;const previous=before.round;
    if(r.id!==previous?.id) {if(r.revision===1) cues.push('deal');if(r.phase==='finished'){const result=r.players.find(p=>p.id===viewerId)?.result;cues.push(r.cancelled?'cancel':result==='win'?'win':result==='loss'?'loss':'finish');}else if(!after.decisionAt&&owns(r.currentPlayerId))cues.push('turn');return cues;}
    for(const p of r.players) {
      const old=previous.players.find(o=>o.id===p.id);if(!old) continue;
      if(p.cardCount>old.cardCount) cues.push('draw');
      if(p.status!==old.status) {
        if(p.status==='withdrawn') cues.push('withdraw');
        else if(p.status==='stood') cues.push('stand');
        else if(p.status==='bust') cues.push('loss');
      }
    }
    if(r.dealer.cards.length>previous.dealer.cards.length) cues.push('play');
    if(r.phase==='finished'&&previous.phase!=='finished') {
      const result=r.players.find(p=>p.id===viewerId)?.result;
      cues.push(r.cancelled?'cancel':result==='win'?'win':result==='loss'?'loss':'finish');
    } else if(!after.decisionAt&&owns(r.currentPlayerId)&&(previous.currentPlayerId!==r.currentPlayerId||previous.turn!==r.turn||before.decisionAt!=null)) cues.push('turn');
  }
  if((before.round||before.discard)&&!after.round&&!after.discard) cues.push('cancel');
  return [...new Set(cues)];
}
