import { createContext, useContext, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { TABLE_REACTIONS, TABLE_TARGET_REACTIONS } from '@confrade/shared';
import type { Room, TableMessage, TableMessageInput, TableReaction, TableTargetReaction } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import { PlayerAvatar } from '../profile/PlayerAvatar.js';
import { Modal } from '../ui/Modal.js';
import { TablePlayer } from './TablePlayer.js';
import { TablePauseOverlay,SeatWaiting } from './TableFlow.js';
import './table-social.css';

const faces = { sad:'😔', happy:'😄', angry:'😠', heart:'❤️', like:'👍', cry:'😭', laugh:'😂', surprised:'😮', tomato:'🍅', kiss:'💋', clap:'👏', confetti:'🎉', wink:'😉' };
const labels = { sad:'Tristeza', happy:'Feliz', angry:'Raiva', heart:'Coração', like:'Joinha', cry:'Chorando', laugh:'Rindo', surprised:'Surpresa', tomato:'Jogar tomate', kiss:'Mandar beijo', clap:'Aplausos', confetti:'Confete', wink:'Piscadinha' };
const quickPhrases = ['TE PEGUEI', 'DROGA', 'SAFADO', 'GANHEI', 'HAHA', 'ACHEI FACIL', 'BOA!', 'QUASE!', 'AGORA VAI!'];
const Context=createContext<{room:Room|null;inspect:(id:string)=>void}>({room:null,inspect:()=>{}});

export function TableIdentity({id,nickname,index,facing,interactive=true}:{id:string;nickname:string;index?:number;facing?:'left'|'center'|'right';interactive?:boolean}) {
  const {room,inspect}=useContext(Context);
  const avatar=room?.members.find(member=>member.id===id)?.avatarId;
  const actor=room?.poker?.actorId??room?.discard?.round.currentPlayerId??(room?.decisionAt?null:room?.round?.currentPlayerId);
  const art=avatar?<PlayerAvatar nickname={nickname} avatarId={avatar}/>:<TablePlayer {...(index===undefined?{}:{index})} {...(facing?{facing}:{})}/>;
  const attributes={'data-table-character':id,'data-table-active':actor===id,'data-custom-picture':!!avatar,className:'table-identity'};
  return interactive?<button {...attributes} type="button" aria-label={'Perfil de '+nickname} aria-haspopup="dialog" title="Abrir perfil e reações" onClick={()=>inspect(id)}>{art}</button>:<span {...attributes}>{art}</span>;
}

export function TargetReactions({onSend}:{onSend:(reaction:TableTargetReaction)=>Promise<boolean>}) {
  const [feedback,setFeedback]=useState('');
  return <div>
    <div className="table-reactions" aria-label="Enviar reação ao jogador">{TABLE_TARGET_REACTIONS.map(reaction=><button type="button" key={reaction}
      onClick={()=>{void onSend(reaction).then(ok=>setFeedback(ok?'':'Aguarde um instante para mandar outra reação.'));}}>{faces[reaction]} {labels[reaction]}</button>)}</div>
    {feedback&&<small role="status">{feedback}</small>}
  </div>;
}

function ReactionButtons({onReact,disabled=false}:{onReact:(reaction:TableReaction)=>void;disabled?:boolean}) {
  return <div className="table-reactions" role="group" aria-label="Emotes">
    {TABLE_REACTIONS.map(reaction=><button type="button" key={reaction} disabled={disabled}
      aria-label={labels[reaction]} title={labels[reaction]} onClick={()=>onReact(reaction)}>{faces[reaction]}</button>)}
  </div>;
}

type OwnMessage=Extract<TableMessageInput,{kind:'text'|'reaction'}>;

export function OwnTableReactions({onSend,onSent}:{onSend:(message:OwnMessage)=>Promise<boolean>;onSent:()=>void}) {
  const [pending,setPending]=useState(false);
  const [failed,setFailed]=useState(false);
  async function send(message:OwnMessage) {
    if(pending)return;
    setPending(true);
    setFailed(false);
    if(await onSend(message)) {onSent();return;}
    setFailed(true);
    setPending(false);
  }

  return <div className="table-own-reactions">
    <h3 id="table-quick-phrases">Frases rápidas</h3>
    <div className="table-quick-phrases" role="group" aria-labelledby="table-quick-phrases">
      {quickPhrases.map(phrase=><button type="button" key={phrase} disabled={pending}
        onClick={()=>{void send({kind:'text',text:phrase});}}>{phrase}</button>)}
    </div>
    <h3>Emotes</h3>
    <ReactionButtons disabled={pending} onReact={reaction=>{void send({kind:'reaction',reaction});}}/>
    {failed&&<p role="status">Aguarde um instante para mandar outra reação.</p>}
  </div>;
}

function TableEffect({event}:{event:TableMessage}) {
  const [points,setPoints]=useState<[number,number,number,number]|null>(null);
  const [done,setDone]=useState(false);
  const message=event.message;
  const target=message.kind==='throw'?message.targetId:null;
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      const source=document.querySelector('[data-table-character="'+event.playerId+'"]')?.getBoundingClientRect();
      const recipient=target?document.querySelector('[data-table-character="'+target+'"]')?.getBoundingClientRect():null;
      if(!source?.width || (target&&!recipient?.width)) return;
      const x=source.x+source.width/2;
      const y=target?source.y+source.height/2:source.top;
      setPoints(recipient?[x,y,recipient.x+recipient.width/2-x,recipient.y+recipient.height/2-y]:[x,y,0,0]);
    });
    const timeout=window.setTimeout(()=>setDone(true),4400);
    return ()=>{cancelAnimationFrame(frame);window.clearTimeout(timeout);};
  },[event.playerId,target]);
  if(!points||done)return null;
  const [x,y,dx,dy]=points;
  const style={left:x,top:y,'--target-x':dx+'px','--target-y':dy+'px'} as CSSProperties;
  return <div className="table-effect" style={style}>
    {message.kind==='throw'?<>
      <span className="table-projectile" aria-hidden="true">{faces[message.reaction]}</span>
      <span className="table-impact" data-emote={message.reaction} onAnimationEnd={event=>{if(event.target===event.currentTarget)setDone(true);}}>{faces[message.reaction]}{message.reaction==='tomato'&&Array.from({length:8},(_,index)=><i key={index} style={{'--splash-angle':(index*45)+'deg'} as CSSProperties}/>)}</span>
    </>:<span className="table-bubble" data-text={message.kind==='text'}
      data-quick={message.kind==='text'&&quickPhrases.includes(message.text)} onAnimationEnd={()=>setDone(true)}>
      {message.kind==='text'?message.text:faces[message.reaction]}
    </span>}
  </div>;
}

export function TableSocial({room,rooms,connected,children}:{room:Room|null;rooms:RoomsModel;connected:boolean;children:ReactNode}) {
  const [chat,setChat]=useState(false);
  const [draft,setDraft]=useState('');
  const [feedback,setFeedback]=useState('');
  const [selected,setSelected]=useState<{roomId:string;id:string}|null>(null);
  const active=!!(room?.poolCup||room?.arena||room?.round||room?.poker||room?.bingo||room?.discard||room?.horseRace||room?.armDuel);
  const arcade=room?.horseRace?.players??room?.armDuel?.roster;
  const seats=room?.poolCup?.teams.flatMap(t=>t.players)??room?.arena?.players??arcade??room?.round?.players??room?.poker?.players??room?.bingo?.players??room?.discard?.round.players??[];
  const player=selected?.roomId===room?.id?seats.find(seat=>seat.id===selected?.id):null;
  const member=room?.members.find(m=>m.id===player?.id);
  const ownProfile=player?.id===rooms.participantId;
  const allowed=connected&&!!rooms.participantId&&(arcade?.filter(seat=>!seat.withdrawn)??seats).some(seat=>seat.id===rooms.participantId);
  const messages=rooms.tableMessages.filter(event=>event.roomId===room?.id);
  async function send(message:TableMessageInput) {
    const ok=await rooms.sendTableMessage(message);
    setFeedback(ok?'':'Aguarde um instante para mandar outra mensagem.');
    return ok;
  }

  return <Context.Provider value={{room,inspect:id=>{if(room)setSelected({roomId:room.id,id});}}}>
    {children}
    {active&&<>
      {room&&<><TablePauseOverlay room={room} rooms={rooms} disabled={!connected||rooms.busy||rooms.replaced}/><SeatWaiting room={room} playerId={rooms.participantId}/></>}
      {room?.tablePot&&!room.poolCup&&room.arena?.game!=='pool'&&room.arena?.game!=='truco'&&<div className="table-po-status" aria-label="Pote em PO">{room.tablePot.settled?(room.tablePot.winners.length?'Pote pago':'PO devolvidos'):'Pote'} · {room.tablePot.amount} PO</div>}
      {allowed&&<div className="table-chat" data-open={chat}>
        <button className="secondary table-chat-toggle" type="button" aria-expanded={chat} onClick={()=>setChat(value=>!value)}>{chat?'Fechar chat':'Chat e reações'}</button>
        {chat&&<form onSubmit={event=>{
          event.preventDefault();
          if(draft.trim())void send({kind:'text',text:draft}).then(ok=>{if(ok)setDraft('');});
        }}>
          <ReactionButtons onReact={reaction=>{void send({kind:'reaction',reaction});}}/>
          <div className="table-chat-input"><input aria-label="Mensagem para a mesa" maxLength={120} placeholder="Fale com a mesa" value={draft} onChange={event=>setDraft(event.target.value)}/>
          <button type="submit" disabled={!draft.trim()}>Enviar</button></div>
          {feedback&&<small role="status">{feedback}</small>}
        </form>}
      </div>}
      {messages.map(event=><TableEffect key={event.id} event={event}/>)}
      {player&&<Modal title={ownProfile?'Minhas reações':'Perfil de '+player.nickname} onClose={()=>setSelected(null)}>
        <div className="table-public-profile" data-own={ownProfile}>
          <PlayerAvatar nickname={player.nickname} avatarId={member?.avatarId}/>
          <strong>{member?.fullName??player.nickname}</strong>
          {allowed&&(ownProfile?<OwnTableReactions onSend={rooms.sendTableMessage} onSent={()=>setSelected(null)}/>:
            <TargetReactions onSend={async reaction=>{
              const ok=await rooms.sendTableMessage({kind:'throw',reaction,targetId:player.id});
              if(ok)setSelected(null);
              return ok;
            }}/>)}
        </div>
      </Modal>}
    </>}
  </Context.Provider>;
}
