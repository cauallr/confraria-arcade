import type {ReactNode} from 'react';
import { useState } from 'react';
import { getCatalogGame,nicknameSchema,roomCodeSchema } from '@confrade/shared';
import type { GameId } from '@confrade/shared';
import type { RoomsModel } from './rooms/types.js';
import { PlayerAvatar } from './profile/PlayerAvatar.js';
import {readLocalProfile} from './profile/localProfile.js';
import {makePortrait} from './profile/portrait.js';
import { readNickname } from './sessionStorage.js';
import { Catalog } from './Catalog.js';
import { Modal } from './ui/Modal.js';
import { GameEmblem } from './ui/GameEmblem.js';
type Entry={mode:'create';gameId:GameId}|{mode:'join';code:string};
export function HomeEntry({rooms,connected,children}:{rooms:RoomsModel;connected:boolean;children?:ReactNode}) {
  const [entry,setEntry]=useState<Entry|null>(()=>{const code=new URLSearchParams(location.search).get('room');return code?{mode:'join',code:code.toUpperCase()}:null;});
  const disabled=!connected||rooms.busy||rooms.replaced||!rooms.participantId;
  return <>{children}<div className="join-invite"><div><h2>Já tem uma sala?</h2><p>Entre pelo convite de um amigo ou informe o código.</p></div><button className="secondary" disabled={disabled} onClick={()=>setEntry({mode:'join',code:''})}>Entrar com código</button></div><Catalog onSelect={gameId=>setEntry({mode:'create',gameId})} disabled={disabled}/>
    {!entry&&rooms.error&&<p className="room-alert error" role="alert">{rooms.error}</p>}
    {entry&&rooms.participantId&&!rooms.replaced&&<EntryModal entry={entry} rooms={rooms} disabled={disabled} onClose={()=>setEntry(null)}/>}
  </>;
}
function EntryModal({entry,rooms,disabled,onClose}:{entry:Entry;rooms:RoomsModel;disabled:boolean;onClose:()=>void}) {
  const [nickname,setNickname]=useState(readNickname);const [code,setCode]=useState(entry.mode==='join'?entry.code:'');
  const [portrait,setPortrait]=useState(()=>readLocalProfile()?.portrait??null);
  const [usePortrait,setUsePortrait]=useState(!!portrait);
  const [portraitError,setPortraitError]=useState('');
  const [uploading,setUploading]=useState(false);
  const [fullName,setFullName]=useState('');
  const game=entry.mode==='create'?getCatalogGame(entry.gameId):null;
  const valid=nicknameSchema.safeParse(nickname).success&&(game?game.available:roomCodeSchema.safeParse(code).success);
  return <Modal title={game?`Criar sala de ${game.title}`:'Entrar na sala'} onClose={onClose} closeDisabled={rooms.busy}><div className="room-section entry-popup">
    {game?<div className="entry-game"><GameEmblem gameId={game.id}/><p>{game.description}</p></div>:<p className="modal-copy">Escolha como será chamado antes de entrar. Você chegará como espectador e poderá pedir para jogar.</p>}
    <form onSubmit={event=>{event.preventDefault();if(valid&&!disabled&&!uploading) {
      const profile={avatarData:usePortrait?portrait:null,...(fullName.trim()?{fullName:fullName.trim()}:{})};
      void rooms.command(game?{action:'create',nickname,gameId:game.id,...profile}:{action:'join',nickname,code,...profile});
    }}}>
      <label>Seu apelido<input data-modal-autofocus autoComplete="nickname" maxLength={24} value={nickname} onChange={event=>setNickname(event.target.value)} placeholder="Como devemos chamar você?" disabled={disabled}/></label>
      <details className="entry-character"><summary>Personagem na mesa (opcional)</summary>
        <label>Nome completo do personagem<input maxLength={70} value={fullName} onChange={event=>setFullName(event.target.value)} disabled={disabled}/></label>
        <div className="entry-character-photo"><PlayerAvatar nickname={nickname} localData={usePortrait?portrait:null}/><label>Imagem do personagem<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled||uploading} onChange={event=>{
          const file=event.target.files?.[0];if(!file)return;
          setUploading(true);setPortraitError('');void makePortrait(file).then(value=>{setPortrait(value);setUsePortrait(true);},error=>setPortraitError(String(error.message??error))).finally(()=>setUploading(false));
        }}/></label></div>
        {portrait&&<label><input type="checkbox" checked={usePortrait} onChange={event=>setUsePortrait(event.target.checked)}/> Mostrar minha imagem na mesa</label>}
        {portraitError&&<small role="alert">{portraitError}</small>}
      </details>
      {!game&&<label>Código da sala<input autoCapitalize="characters" autoComplete="off" maxLength={8} value={code} onChange={event=>setCode(event.target.value.toUpperCase())} placeholder="8 caracteres" disabled={disabled}/></label>}
      {rooms.error&&<p className="room-alert error" role="alert">{rooms.error}</p>}
      <button type="submit" disabled={disabled||!valid||uploading}>{rooms.busy?'Conectando à sala…':game?'Criar sala':'Entrar na sala'}</button>
    </form></div></Modal>;
}
