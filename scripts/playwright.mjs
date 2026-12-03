import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';

// Keep all downloaded browsers and test artifacts inside the project.
process.env.PLAYWRIGHT_BROWSERS_PATH = fileURLToPath(new URL('../.cache/ms-playwright', import.meta.url));
const tempDirectory = fileURLToPath(new URL('../.cache/tmp', import.meta.url));
mkdirSync(tempDirectory, { recursive: true });
process.env.TEMP = tempDirectory;
process.env.TMP = tempDirectory;
process.env.TMPDIR = tempDirectory;
const child = spawn(process.execPath, [fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)), ...process.argv.slice(2)], {
  stdio: 'inherit', env: process.env,
});
child.on('error', () => { console.error('Não foi possível iniciar Playwright. Execute npm ci.'); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
