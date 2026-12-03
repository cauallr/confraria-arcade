import type {ReactNode} from 'react';
import { useState } from 'react';
import { getCatalogGame,nicknameSchema,roomCodeSchema } from '@confrade/shared';
import type { GameId } from '@confrade/shared';
import type { RoomsModel } from './rooms/types.js';
import { readNickname } from './sessionStorage.js';
import { Catalog } from './Catalog.js';
import { Modal } from './ui/Modal.js';
import { GameEmblem } from './ui/GameEmblem.js';
type Entry={mode:'create';gameId:GameId}|{mode:'join';code:string};
export function HomeEntry({rooms,connected,children}:{rooms:RoomsModel;connected:boolean;children?:ReactNode}) {
  const [entry,setEntry]=useState<Entry|null>(()=>{const code=new URLSearchParams(location.search).get('room');return code?{mode:'join',code:code.toUpperCase()}:null;});
  const disabled=!connected||rooms.busy||rooms.replaced||!rooms.participantId;
  return <><div className="join-invite"><div><h2>Já tem uma sala?</h2><p>Entre pelo convite de um amigo ou informe o código.</p></div><button className="secondary" disabled={disabled} onClick={()=>setEntry({mode:'join',code:''})}>Entrar com código</button></div>{children}<Catalog onSelect={gameId=>setEntry({mode:'create',gameId})} disabled={disabled}/>
    {!entry&&rooms.error&&<p className="room-alert error" role="alert">{rooms.error}</p>}
    {entry&&rooms.participantId&&!rooms.replaced&&<EntryModal entry={entry} rooms={rooms} disabled={disabled} onClose={()=>setEntry(null)}/>}
  </>;
}
function EntryModal({entry,rooms,disabled,onClose}:{entry:Entry;rooms:RoomsModel;disabled:boolean;onClose:()=>void}) {
  const [nickname,setNickname]=useState(readNickname);const [code,setCode]=useState(entry.mode==='join'?entry.code:'');
  const game=entry.mode==='create'?getCatalogGame(entry.gameId):null;
  const valid=nicknameSchema.safeParse(nickname).success&&(game?game.available:roomCodeSchema.safeParse(code).success);
  return <Modal title={game?`Criar sala de ${game.title}`:'Entrar na sala'} onClose={onClose} closeDisabled={rooms.busy}><div className="room-section entry-popup">
    {game?<div className="entry-game"><GameEmblem gameId={game.id}/><p>{game.description}</p></div>:<p className="modal-copy">Escolha como será chamado antes de entrar. Você chegará como espectador e poderá pedir para jogar.</p>}
    <form onSubmit={event=>{event.preventDefault();if(valid&&!disabled) void rooms.command(game?{action:'create',nickname,gameId:game.id}:{action:'join',nickname,code});}}>
      <label>Seu apelido<input data-modal-autofocus autoComplete="nickname" maxLength={24} value={nickname} onChange={event=>setNickname(event.target.value)} placeholder="Como devemos chamar você?" disabled={disabled}/></label>
      {!game&&<label>Código da sala<input autoCapitalize="characters" autoComplete="off" maxLength={8} value={code} onChange={event=>setCode(event.target.value.toUpperCase())} placeholder="8 caracteres" disabled={disabled}/></label>}
      {rooms.error&&<p className="room-alert error" role="alert">{rooms.error}</p>}
      <button type="submit" disabled={disabled||!valid}>{rooms.busy?'Conectando à sala…':game?'Criar sala':'Entrar na sala'}</button>
    </form></div></Modal>;
}
