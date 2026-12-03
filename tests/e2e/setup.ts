import type { FullConfig } from '@playwright/test';
import { createServer as createViteServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createArcadeServer } from '../../apps/server/src/app.js';
import { getLanUrls } from '../../apps/server/src/network.js';
import { orderedDeck } from '../fixtures/cards.js';
import {winningRuneDeck} from '../fixtures/runes.js';

// Own the server lifecycle directly: no OS-specific process-tree killing.
// The same HTTP/Socket.IO factory and Vite config used by the application run here.
export default async function setup(config: FullConfig) {
  const production = config.metadata.production === true;
  const port = production ? 4102 : 4101;
  const webDirectory = fileURLToPath(new URL('../../apps/web/dist', import.meta.url));
  if (production && !existsSync(`${webDirectory}/index.html`)) throw new Error('Execute npm run build antes do E2E de produção.');
  const factory = production
    ? (await import(fileURLToPath(new URL('../../apps/server/dist/app.js', import.meta.url))) as { createArcadeServer: typeof createArcadeServer }).createArcadeServer
    : createArcadeServer;
  const app = factory({ limits:{createsPerMinute:1000,connectionsPerMinute:5000},lanUrls: getLanUrls(production ? port : 4173), deckFactory: () => orderedDeck(['10','9','10','7','7','7','4']),discardDeckFactory:winningRuneDeck, ...(production ? { webDirectory } : {}) });
  let vite: ViteDevServer | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      app.httpServer.once('error', reject);
      app.httpServer.listen(port, '127.0.0.1', resolve);
    });
    if (!production) {
      const target = `http://127.0.0.1:${port}`;
      vite = await createViteServer({
        root: fileURLToPath(new URL('../../apps/web', import.meta.url)),
        configFile: fileURLToPath(new URL('../../apps/web/vite.config.ts', import.meta.url)),
        server: { host: '127.0.0.1', port: 4173, strictPort: true, proxy: { '/api': { target }, '/socket.io': { target, ws: true } } },
      });
      await vite.listen();
    }
  } catch (error) {
    await vite?.close();
    if (app.httpServer.listening) await app.close();
    throw error;
  }
  return async () => { await vite?.close(); await app.close(); };
}
