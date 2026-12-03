export function PlayerAvatar({nickname,avatarId,localData}:{nickname:string;avatarId?:string|null|undefined;localData?:string|null|undefined}){
  const src=localData??(avatarId?`/api/avatars/${avatarId}.jpg`:null);const initials=nickname.trim().split(/\s+/u).slice(0,2).map(p=>Array.from(p)[0]).join('').toUpperCase();
  return <span className="player-avatar" aria-hidden="true"><span>{initials||'✦'}</span>{src&&<img key={src} src={src} alt="" loading="lazy" decoding="async" onError={e=>{e.currentTarget.style.display='none';}}/>}</span>;
}
