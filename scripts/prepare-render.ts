import {createHash} from 'node:crypto';
import {copyFileSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import {dirname,extname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const roots=new Set(['apps','packages','scripts','tests','docs','.github']);
const files=new Set(['package.json','package-lock.json','render.yaml','.gitignore','.npmrc','.env.example','README.md','eslint.config.js','tsconfig.base.json','tsconfig.tools.json','vitest.config.ts','playwright.config.ts','playwright.production.config.ts']);
const excluded=new Set(['.git','.data','.cache','node_modules','dist','test-results','playwright-report','coverage','.ssh','.aws','.azure','.gcloud']);
const extensions=new Set(['.ts','.tsx','.js','.mjs','.json','.css','.html','.md','.yml','.yaml','.svg','.png','.jpg','.jpeg','.webp','.gitkeep']);
const sensitiveExtension=/\.(?:sqlite(?:-wal|-shm)?|db(?:-wal|-shm)?|pem|key|p12|pfx|log|zip)$/i;
const secretPattern=/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\b(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{32,})\b/;

/** Explicit source allowlist. Ignored runtime folders are never inspected or copied. */
export function collectRenderSource(directory:string){
  const base=realpathSync(directory);const selected:string[]=[];
  function visit(path:string){
    const rel=relative(base,path);if(!rel||isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw new Error('Invalid source path');
    const name=rel.split(sep).at(-1)!;
    if(excluded.has(name)||sensitiveExtension.test(name)||name.startsWith('.env')&&rel!=='.env.example')return;
    const stat=lstatSync(path);if(stat.isSymbolicLink())throw new Error('Symbolic link refused: '+rel);
    const actual=relative(base,realpathSync(path));if(isAbsolute(actual)||actual==='..'||actual.startsWith('..'+sep))throw new Error('Source escapes project: '+rel);
    if(stat.isDirectory()){for(const entry of readdirSync(path).sort())visit(join(path,entry));return;}
    if(!stat.isFile()||!files.has(rel)&&!extensions.has(extname(name)))return;
    if(stat.size>5*1024*1024)throw new Error('Review oversized source file: '+rel);
    if(!['.png','.jpg','.jpeg','.webp'].includes(extname(name))&&secretPattern.test(readFileSync(path,'utf8')))throw new Error('Possible credential detected; review locally: '+rel);
    selected.push(rel);
  }
  for(const name of readdirSync(base).sort())if(roots.has(name)||files.has(name))visit(join(base,name));
  for(const required of ['render.yaml','package.json','package-lock.json','scripts/start.mjs'])if(!selected.includes(required.split('/').join(sep)))throw new Error('Missing required deploy source: '+required);
  return selected;
}

function prepare(){
  const base=fileURLToPath(new URL('../',import.meta.url));const selected=collectRenderSource(base);
  const output=resolve(base,'.cache','render-upload','confraria-arcade-'+new Date().toISOString().replaceAll(':','-').replaceAll('.','-'));
  if(existsSync(output))throw new Error('Output already exists');
  const manifest=selected.map(name=>({path:name.split(sep).join('/'),sha256:createHash('sha256').update(readFileSync(join(base,name))).digest('hex')}));
  for(const name of selected){const target=join(output,name);mkdirSync(dirname(target),{recursive:true});copyFileSync(join(base,name),target);}
  const report=resolve(base,'.cache','qa','render-package.json');mkdirSync(dirname(report),{recursive:true});writeFileSync(report,JSON.stringify({directory:output,files:manifest},null,2)+'\n');
  console.log(`Cópia para envio: ${output}\n${selected.length} arquivos de código/configuração/documentação. Nenhum envio, commit ou deploy foi realizado.`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)prepare();
