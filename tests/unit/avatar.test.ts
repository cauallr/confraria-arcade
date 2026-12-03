import {describe,it,expect,vi,afterEach} from 'vitest';
import {avatarDataSchema} from '@confrade/shared';
import {AvatarStore} from '../../apps/server/src/avatars.js';
import {readLocalProfile,saveLocalProfile,clearLocalProfile} from '../../apps/web/src/profile/localProfile.js';

// Minimal JPEG marker sequence for the header validator; browser tests use a real canvas JPEG.
function portrait(width=96,height=96){return 'data:image/jpeg;base64,'+Buffer.from([255,216,255,192,0,11,8,height>>8,height&255,width>>8,width&255,1,1,17,0,255,218,0,8,255,217]).toString('base64');}
describe('miniaturas e perfil opcional',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('aceita somente JPEG pequeno e quadrado com marcadores e tamanho limitados',()=>{
    expect(avatarDataSchema.safeParse(portrait()).success).toBe(true);
    for(const data of [portrait(97,97),portrait(96,90),portrait(0,0),'data:image/svg+xml;base64,PHN2Zz4=','https://example.com/a.jpg','data:image/jpeg;base64,AAAA',portrait().slice(0,-4),'data:image/jpeg;base64,'+'A'.repeat(12000)])expect(avatarDataSchema.safeParse(data).success).toBe(false);
  });
  it('deduplica o conteúdo, retorna identificador opaco e não aceita SVG',()=>{
    const store=new AvatarStore();const id=store.put(portrait());expect(id).toMatch(/^[a-f0-9]{64}$/);expect(store.put(portrait())).toBe(id);expect(store.get(id!)).toEqual(Buffer.from(portrait().split(',')[1]!,'base64'));expect(store.get('unknown')).toBeUndefined();expect(()=>store.put('data:image/svg+xml;base64,PHN2Zz4=')).toThrow();
  });
  it('perfil é facultativo, persiste e pode ser removido sem perder o apelido',()=>{
    const data=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)});
    expect(readLocalProfile()).toBeNull();expect(saveLocalProfile({nickname:'Bardo',portrait:portrait()})).toBe(true);expect(readLocalProfile()?.nickname).toBe('Bardo');expect(clearLocalProfile()).toBe(true);expect(readLocalProfile()).toBeNull();expect(data.get('confrade.nickname.v1')).toBe('Bardo');
  });
  it('storage indisponível ou corrompido mantém o jogo sem perfil',()=>{
    vi.stubGlobal('localStorage',{getItem:()=>'{broken',setItem:()=>{throw new Error('blocked');},removeItem:()=>{throw new Error('blocked');}});expect(readLocalProfile()).toBeNull();expect(saveLocalProfile({nickname:'Bardo',portrait:null})).toBe(false);expect(clearLocalProfile()).toBe(false);
  });
});
