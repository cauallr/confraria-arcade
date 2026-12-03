import {useEffect,useState} from 'react';
import {nicknameSchema} from '@confrade/shared';
import type {AccountView} from '@confrade/shared';
import {Modal} from '../ui/Modal.js';
import {readNickname} from '../sessionStorage.js';
import {clearLocalProfile,readLocalProfile,saveLocalProfile} from './localProfile.js';
import {makePortrait} from './portrait.js';
import {PlayerAvatar} from './PlayerAvatar.js';
import {AccountPanel} from './AccountPanel.js';
import {accountRequest} from './accountApi.js';
export function PlayerProfile(){
  const [open,setOpen]=useState(false);const [profile,setProfile]=useState(readLocalProfile);
  return <><button className="secondary profile-toggle" onClick={()=>setOpen(true)} aria-label="Perfil opcional"><PlayerAvatar nickname={profile?.nickname??''} localData={profile?.portrait}/><span>Perfil</span></button>{open&&<ProfileEditor onClose={()=>setOpen(false)} onSaved={()=>{setProfile(readLocalProfile());setOpen(false);}}/>}</>;
}
function ProfileEditor({onClose,onSaved}:{onClose:()=>void;onSaved:()=>void}){
  const [profile]=useState(readLocalProfile);const [nickname,setNickname]=useState(profile?.nickname??readNickname());const [portrait,setPortrait]=useState<string|null>(profile?.portrait??null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [account,setAccount]=useState<AccountView|null>(null);const [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;void accountRequest().then(view=>{if(active){setAccount(view);if(view){setNickname(view.profile.nickname);setPortrait(view.profile.portrait);}}}).catch(()=>{/* A local profile still works if accounts are unavailable. */}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  async function save(){setBusy(true);setError('');try{if(account)await accountRequest('profile',{nickname,portrait});if(saveLocalProfile({nickname,portrait}))onSaved();else setError('Não foi possível salvar neste navegador. Você ainda pode jogar sem perfil.');}catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.');}finally{setBusy(false);}}
  function changed(view:AccountView|null){setAccount(view);if(view){saveLocalProfile(view.profile);setNickname(view.profile.nickname);setPortrait(view.profile.portrait);}else{clearLocalProfile();setPortrait(null);}onSaved();}
  return <Modal title="Perfil opcional" onClose={onClose} closeDisabled={busy}><form className="profile-editor" onSubmit={e=>{e.preventDefault();void save();}}>
    <p>Personalize seu jogador para a sessão de RPG. Você pode continuar entrando nas salas sem preencher este perfil.</p>{loading&&<p role="status">Consultando conta…</p>}<div className="profile-preview" role="img" aria-label="Prévia da foto"><PlayerAvatar nickname={nickname} localData={portrait}/></div>
    <label>Nome de jogador<input data-modal-autofocus disabled={busy||loading} value={nickname} maxLength={24} onChange={e=>setNickname(e.target.value)} autoComplete="nickname"/></label>
    <label>Foto do jogador<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);setError('');void makePortrait(file).then(setPortrait).catch(error=>setError(error instanceof Error?error.message:'Foto inválida')).finally(()=>setBusy(false));}}/></label>
    <small>JPG, PNG ou WebP, até 5 MB. O original não sai do aparelho. A miniatura será visível às pessoas das próximas salas em que você entrar.</small>
    {portrait&&<button className="secondary" type="button" onClick={()=>setPortrait(null)}>Remover foto</button>}
    <p className="profile-local-note">{account?'Conectado à conta '+account.handle+'. Salvar atualiza nome e foto na conta e neste navegador.':'Salvar neste navegador mantém o perfil sem conta na nuvem. Para usá-lo em outro aparelho, crie uma conta opcional abaixo.'} Alterações valem para próximas entradas. A miniatura já compartilhada na sala fica em memória até reiniciar o servidor.</p>
    {error&&<p role="alert">{error}</p>}<button type="submit" disabled={busy||loading||!nicknameSchema.safeParse(nickname).success}>{busy?'Aguarde…':account?'Salvar perfil na conta':'Salvar perfil neste navegador'}</button>
    {profile&&!account&&<button type="button" className="text-button" disabled={busy} onClick={()=>{if(clearLocalProfile())onSaved();else setError('Não foi possível apagar o perfil local.');}}>Apagar perfil local</button>}
  </form>{!loading&&<AccountPanel account={account} profile={{nickname,portrait}} onChange={changed} onBusy={setBusy}/>}</Modal>;
}
