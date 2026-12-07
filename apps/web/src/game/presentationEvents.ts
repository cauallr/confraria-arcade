import type {Card,Room,RuneCard} from '@confrade/shared';

export type TableEffect='shuffle'|'deal'|'draw'|'play'|'reveal'|'reverse'|'skip'|'color'|'announce'|'withdraw'|'stand'|'pass'|'turn'|'bust'|'blackjack'|'win'|'loss'|'push'|'cancel'|'gold';
export interface PresentationEvent {
  id:string;kind:TableEffect;playerId:string|null;label:string;
  count?:number;card?:Card|RuneCard;targets?:string[];amount?:number;color?:string;
}
export function presentationScope(room:Room){return room.id+':'+(room.discard?.round.id??room.round?.id??'lobby');}
/** Only public room projections enter this adapter. No private cards are retained in the queue. */
export function presentationEvents(before:Room|null,after:Room,viewerId:string|null):PresentationEvent[]{
  const events:PresentationEvent[]=[];const rune=after.discard?.round;const round=after.round;
  if(!rune&&!round)return events;
  const scope=presentationScope(after);const fresh=!before||presentationScope(before)!==scope;
  const revision=rune?.revision??round!.revision;let index=0;
  const add=(kind:TableEffect,playerId:string|null,label:string,extra:Partial<PresentationEvent>={})=>events.push({id:scope+':'+revision+':'+kind+':'+index++,kind,playerId,label,...extra});
  const owns=(id:string|null)=>!!id&&(id===viewerId||after.npcs.some(n=>n.id===id&&n.controllerId===viewerId));
  if(fresh){
    // Restoring an ongoing round does not pretend to replay missed actions.
    if(revision!==1)return events;
    add('shuffle',null,'Preparando o baralho');
    const players=rune?.players??round!.players;
    const targets=Array.from({length:rune?7:2},()=>players.map(p=>p.id)).flat();
    if(round&&after.match?.config.mode!=='competitive')targets.push('dealer','dealer');
    add('deal',null,'As cartas chegam à mesa',{targets});
    if(round)for(const player of round.players)if(player.status==='blackjack')add('blackjack',player.id,player.nickname+' · Blackjack');
    const current=rune?.currentPlayerId??round?.currentPlayerId??null;
    if(current)add('turn',current,owns(current)?'Seu turno':'Vez de '+players.find(p=>p.id===current)?.nickname);
  }else if(rune&&before?.discard){
    const old=before.discard.round;const seen=old.events.at(-1)?.id??0;
    if(rune.revision<=old.revision)return events;
    // More events than the server's public history: reconcile with the current board, not fabricated history.
    if(rune.events.length&&seen<rune.events[0]!.id-1)return [];
    const pending=rune.events.filter(e=>e.id>seen);let direction=old.direction;
    const withdrawn=new Set(old.players.filter(p=>p.withdrawn).map(p=>p.id));
    const lastColorId=pending.filter(e=>e.kind==='play'&&e.card.color===null).at(-1)?.id;
    for(const event of pending){
      const name=rune.players.find(p=>p.id===event.playerId)?.nickname??'Jogador';
      const id=scope+':rune:'+event.id;
      if(event.kind==='play'){
        events.push({id,kind:'play',playerId:event.playerId,label:name+' jogou uma carta',card:event.card,...(event.color?{color:event.color}:{})});
        if(event.card.value==='reverse'){direction=direction===1?-1:1;events.push({id:id+':reverse',kind:'reverse',playerId:event.playerId,label:'O sentido mudou'});}
        if(event.card.value==='skip'){
          const active=old.players.filter(p=>!withdrawn.has(p.id));const at=active.findIndex(p=>p.id===event.playerId);
          const affected=active[(at+direction+active.length)%active.length]?.id??event.playerId;
          events.push({id:id+':skip',kind:'skip',playerId:affected,label:'A vez foi bloqueada'});
        }
        if(event.card.color===null)events.push({id:id+':color',kind:'color',playerId:event.playerId,label:'Uma nova cor conduz a mesa',...(event.color?{color:event.color}:event.id===lastColorId?{color:rune.color}:{})});
      }else if(event.kind==='draw')events.push({id,kind:'draw',playerId:event.playerId,label:name+' comprou '+event.count+(event.count===1?' carta':' cartas'),count:event.count});
      else if(event.kind==='announce')events.push({id,kind:'announce',playerId:event.playerId,label:name+': última carta!'});
      else if(event.kind==='withdraw'){withdrawn.add(event.playerId);events.push({id,kind:'withdraw',playerId:event.playerId,label:name+' deixou a rodada'});}
      else if(event.kind==='pass')events.push({id,kind:'pass',playerId:event.playerId,label:name+' passou a vez'});
    }
    if(rune.phase==='playing'&&(rune.turn!==old.turn||rune.currentPlayerId!==old.currentPlayerId))add('turn',rune.currentPlayerId,owns(rune.currentPlayerId)?'Seu turno':'Vez de '+(rune.players.find(p=>p.id===rune.currentPlayerId)?.nickname??'outro jogador'));
  }else if(round&&before?.round){
    const old=before.round;
    if(round.revision<=old.revision)return events;
    for(const player of round.players){
      const previous=old.players.find(p=>p.id===player.id);if(!previous)continue;
      if(player.cardCount>previous.cardCount)add('draw',player.id,player.nickname+' comprou uma carta',{count:player.cardCount-previous.cardCount});
      if(player.status==='bust'&&previous.status!=='bust')add('bust',player.id,player.nickname+' estourou');
      if(player.status==='blackjack'&&previous.status!=='blackjack')add('blackjack',player.id,player.nickname+' · Blackjack');
      if(player.status==='withdrawn'&&previous.status!=='withdrawn')add('withdraw',player.id,player.nickname+' deixou a rodada');
      if(player.status==='stood'&&previous.status!=='stood')add('stand',player.id,player.nickname+' parou');
    }
    if(round.dealer.hiddenCount<old.dealer.hiddenCount)add('reveal','dealer','A banca revela sua mão',{card:round.dealer.cards[old.dealer.cards.length]!});
    const start=old.dealer.cards.length+(round.dealer.hiddenCount<old.dealer.hiddenCount?1:0);
    for(const card of round.dealer.cards.slice(start))add('reveal','dealer','A banca compra',{card});
    if(round.phase==='playing'&&(round.currentPlayerId!==old.currentPlayerId||round.currentHandIndex!==old.currentHandIndex||round.turn!==old.turn))add('turn',round.currentPlayerId,owns(round.currentPlayerId)?'Seu turno':round.stage==='dealer'?'A banca joga':'Vez de '+(round.players.find(p=>p.id===round.currentPlayerId)?.nickname??'outro jogador'));
  }
  const finished=rune?.phase==='finished'||round?.phase==='finished';
  const wasFinished=!fresh&&(before?.discard?.round.phase==='finished'||before?.round?.phase==='finished');
  if(finished&&!wasFinished&&(rune?.cancelled||round?.cancelled))add('cancel',null,'Rodada cancelada');
  if(finished&&!wasFinished&&!(rune?.cancelled??round?.cancelled)){
    const winner=rune?.winnerId??round?.players.find(p=>p.result==='win'&&owns(p.id))?.id??null;
    const participates=(rune?.players??round!.players).some(p=>owns(p.id));
    const tied=!rune&&round?.players.some(p=>owns(p.id)&&p.result==='push');
    add(owns(winner)?'win':tied?'push':participates?'loss':'win',winner,rune?rune.players.find(p=>p.id===winner)?.nickname+' venceu a rodada':winner?'Vitória na mesa':tied?'Empate na mesa':'Rodada concluída');
  }
  if(before?.match&&after.match?.config.scoring==='gold')for(const player of after.match.players){const old=before.match.players.find(p=>p.id===player.id);if(old&&old.gold!==player.gold)add('gold',player.id,player.nickname,{amount:player.gold-old.gold});}
  return events;
}
