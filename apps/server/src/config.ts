import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const configSchema = z.object({
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: port.default(3001),
  WEB_PORT: port.default(5173),
  ACCOUNT_COOKIE_SECURE:z.enum(['true','false']).default('false').transform(v=>v==='true'),
  ACCOUNT_STORAGE:z.enum(['file','memory']).default('file'),
  RENDER:z.enum(['true','false']).default('false').transform(v=>v==='true'),
  RENDER_EXTERNAL_URL:z.string().default(''),
  MAX_CONNECTIONS:z.coerce.number().int().min(1).max(20_000).default(2000),
  MAX_SESSIONS:z.coerce.number().int().min(1).max(100_000).default(10_000),
  MAX_ROOMS:z.coerce.number().int().min(1).max(10_000).default(250),
  CONNECTIONS_PER_MINUTE:z.coerce.number().int().min(1).max(100_000).default(1200),
  CREATES_PER_MINUTE:z.coerce.number().int().min(1).max(10_000).default(30),
  EVENTS_PER_SOCKET:z.coerce.number().int().min(1).max(10_000).default(120),
  EVENTS_PER_IP:z.coerce.number().int().min(1).max(1_000_000).default(20_000),
  ALLOWED_ORIGINS:z.string().default('').transform(v=>v.split(',').map(s=>s.trim()).filter(Boolean)).refine(values=>values.every(value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&url.origin===value;}catch{return false;}})),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
}).superRefine((config,ctx)=>{
  if(!config.RENDER)return;
  if(config.NODE_ENV!=='production')ctx.addIssue({code:'custom',path:['NODE_ENV'],message:'Render requires production'});
  if(!config.ACCOUNT_COOKIE_SECURE)ctx.addIssue({code:'custom',path:['ACCOUNT_COOKIE_SECURE'],message:'Render requires secure cookies'});
  try{const url=new URL(config.RENDER_EXTERNAL_URL);if(url.protocol!=='https:'||url.username||url.password||![url.origin,url.origin+'/'].includes(config.RENDER_EXTERNAL_URL))throw new Error();}
  catch{ctx.addIssue({code:'custom',path:['RENDER_EXTERNAL_URL'],message:'Exact public HTTPS origin required'});}
  if(config.ALLOWED_ORIGINS.some(origin=>!origin.startsWith('https://')))ctx.addIssue({code:'custom',path:['ALLOWED_ORIGINS'],message:'Public origins require HTTPS'});
});

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = configSchema.safeParse({...env,
    ACCOUNT_STORAGE:env.ACCOUNT_STORAGE??(env.RENDER==='true'?'memory':'file'),
    ACCOUNT_COOKIE_SECURE:env.ACCOUNT_COOKIE_SECURE??(env.RENDER==='true'?'true':'false'),
  });
  if (!parsed.success) {
    // Do not print environment values: future settings may contain secrets.
    throw new Error(`Configuração inválida: ${parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')}`);
  }
  return parsed.data;
}
