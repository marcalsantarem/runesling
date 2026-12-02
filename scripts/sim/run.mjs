// Entrada do `npm run sim`: carrega cli.ts pela Vite (TS + JSON + imports do src) e roda.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { module } = await runnerImport(fileURLToPath(new URL('./cli.ts', import.meta.url)), {
  configFile: false,
  root,
  logLevel: 'error',
});
module.main(process.argv.slice(2), root);
