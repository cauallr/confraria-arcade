import {describe,it,expect} from 'vitest';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {collectRenderSource} from '../../scripts/prepare-render.js';

function fixture(){const root=resolve('.cache/qa/render-source-tests',randomUUID());mkdirSync(join(root,'scripts'),{recursive:true});for(const file of ['package.json','package-lock.json','render.yaml','scripts/start.mjs'])writeFileSync(join(root,file),'{}');return root;}
describe('cópia de publicação contém somente fontes revisáveis',()=>{
  it('exclui credenciais, histórico Git, banco, cache, dependências e arquivos pessoais externos ao projeto',()=>{
    const root=fixture();for(const path of ['.data/accounts.sqlite','.cache/photo.jpg','node_modules/package/index.js','.git/config','Downloads/pessoal.txt','apps/web/.env.production','apps/server/private.key']){mkdirSync(resolve(root,path,'..'),{recursive:true});writeFileSync(join(root,path),'sentinela privada');}writeFileSync(join(root,'.env'),'TOKEN=nao-enviar');mkdirSync(join(root,'apps/server/src'),{recursive:true});writeFileSync(join(root,'apps/server/src/app.ts'),'export const ready=true;');
    const selected=collectRenderSource(root);expect(selected.map(p=>p.replaceAll('\\','/')).sort()).toEqual(['apps/server/src/app.ts','package-lock.json','package.json','render.yaml','scripts/start.mjs']);
  });
  it('interrompe o pacote quando uma chave privada foi colocada num arquivo de código',()=>{
    const root=fixture();mkdirSync(join(root,'apps/server/src'),{recursive:true});writeFileSync(join(root,'apps/server/src/unsafe.ts'),'-----BEGIN '+'PRIVATE KEY-----');expect(()=>collectRenderSource(root)).toThrow('Possible credential detected');
  });
});
