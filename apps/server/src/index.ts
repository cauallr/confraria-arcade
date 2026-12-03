import { fileURLToPath } from 'node:url';
import { existsSync,mkdirSync } from 'node:fs';
import { createArcadeServer } from './app.ts';
import { readConfig } from './config.ts';
import { getLanUrls } from './network.ts';
import {deploymentOptions} from './deployment.ts';

const config = readConfig();
const production = config.NODE_ENV === 'production';
const webDirectory = fileURLToPath(new URL('../../web/dist', import.meta.url));
if (production && !existsSync(new URL('../../web/dist/index.html', import.meta.url))) {
  throw new Error('Build web ausente. Execute npm run build na raiz do projeto.');
}
const deployment=deploymentOptions(config,config.RENDER?[]:getLanUrls(production?config.PORT:config.WEB_PORT));
const accountDirectory=new URL('../../../.data/',import.meta.url);
if(config.ACCOUNT_STORAGE==='file')mkdirSync(accountDirectory,{recursive:true});
const app = createArcadeServer({ accountDatabase:config.ACCOUNT_STORAGE==='memory'?':memory:':fileURLToPath(new URL('accounts.sqlite',accountDirectory)),secureAccountCookie:config.ACCOUNT_COOKIE_SECURE,...deployment,limits:{maxConnections:config.MAX_CONNECTIONS,maxSessions:config.MAX_SESSIONS,maxRooms:config.MAX_ROOMS,connectionsPerMinute:config.CONNECTIONS_PER_MINUTE,createsPerMinute:config.CREATES_PER_MINUTE,eventsPerSocket:config.EVENTS_PER_SOCKET,eventsPerIp:config.EVENTS_PER_IP}, ...(production ? { webDirectory } : {}) });
app.httpServer.on('error', (error: NodeJS.ErrnoException) => {
  console.error(`Falha ao iniciar HTTP (${error.code ?? 'UNKNOWN'}). Confira HOST e PORT.`);
  process.exitCode = 1;
});
app.httpServer.listen(config.PORT, config.HOST, () => {
  console.info(`CONFRARIA ARCADE · HTTP/Socket.IO na porta ${config.PORT}`);
  if(config.RENDER)console.info('Hospedagem externa · cadastros '+(config.ACCOUNT_STORAGE==='memory'?'temporários':'em arquivo'));
  else{console.info(`Local: http://localhost:${production ? config.PORT : config.WEB_PORT}`);for (const url of deployment.lanUrls) console.info(`LAN: ${url}`);}
});
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  const timeout = setTimeout(() => process.exit(1), 5000).unref();
  try { await app.close(); clearTimeout(timeout); }
  catch { process.exitCode = 1; }
}
process.on('SIGINT', () => { void stop(); });
process.on('SIGTERM', () => { void stop(); });
