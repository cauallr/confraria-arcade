import type {Room} from '@confrade/shared';
export type SoundCue='deal'|'draw'|'play'|'stand'|'pass'|'announce'|'reverse'|'skip'|'penalty'|'withdraw'|'win'|'loss'|'finish'|'cancel'|'turn'|'double'|'split'|'invalid'|'shuffle'|'color'|'gold'|'reveal'|'bingo-match'|'bingo-roll'|'bingo-ball'|'bingo-mark'|'bingo-claim'|'bingo-win'|'bingo-paper'|'bingo-erase'|'bingo-line'|'poker-deal'|'poker-fold'|'poker-check'|'poker-call'|'poker-bet'|'poker-win'|'poker-pot'|'horse-gate'|'horse-hooves'|'arm-impact'|'pool-hit'|'pool-pocket'|'crowd';
export function localTurnKey(room:Room|null, viewerId:string|null):string|null {
  if(!room||!viewerId) return null;
  const poker=room.poker;
  if(poker) return poker.phase==='acting'&&poker.actorId===viewerId?[room.id,poker.handId,poker.street,poker.actorId,poker.lastAction?.id].join(':'):null;
  const rune=room.discard?.round;
  if(rune) return rune.phase==='playing'&&rune.currentPlayerId===viewerId?[room.id,rune.id,rune.turn].join(':'):null;
  const round=room.round;
  if(room.decisionAt!=null||room.openingMoves||round?.phase!=='playing'||round.currentPlayerId!==viewerId) return null;
  return [room.id,round.id,round.currentHandIndex,room.match?.config.mode==='competitive'?round.turn:null].join(':');
}
/** Compare public snapshots only. Joining/restoring a room never replays its history. */
export function soundEvents(before:Room|null,after:Room|null,viewerId:string|null):SoundCue[] {
  if(!before||!after||before.id!==after.id) return [];
  const owns=(id:string|null|undefined)=>!!id&&(id===viewerId||after.npcs.some(p=>p.id===id&&p.controllerId===viewerId));
  const cues:SoundCue[]=[];
  const turn=localTurnKey(after,viewerId);
  if(turn&&turn!==localTurnKey(before,viewerId)&&after.flow?.pausedAt==null)cues.push('turn');
  const a=after.discard?.round;const b=before.discard?.round;
  if(a) {
    if(a.id!==b?.id) {if(a.revision===1)cues.push('deal');return cues;}
    const participates=a.players.some(p=>owns(p.id)&&!p.withdrawn);
    const seen=b.events.at(-1)?.id??0;
    for(const event of a.events.filter(e=>e.id>seen)) {
      if(event.kind==='play') cues.push(event.card.value==='reverse'?'reverse':event.card.value==='skip'?'skip':'play');
      else if(event.kind==='draw') cues.push(event.count>1?'penalty':'draw');
      else cues.push(event.kind==='pass'?'pass':event.kind==='announce'?'announce':'withdraw');
    }
    if(a.phase==='finished'&&b.phase!=='finished') cues.push(a.cancelled?'cancel':owns(a.winnerId)?'win':participates?'loss':'finish');
  } else if(!after.poker&&after.round) {
    const r=after.round;const previous=before.round;
    if(r.id!==previous?.id) {if(r.revision===1) cues.push('deal');if(r.phase==='finished'){const result=r.players.find(p=>p.id===viewerId)?.result;cues.push(r.cancelled?'cancel':result==='win'?'win':result==='loss'?'loss':'finish');}return cues;}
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
    }
  }
  if((before.round||before.discard)&&!after.round&&!after.discard) cues.push('cancel');
  return [...new Set(cues)];
}
