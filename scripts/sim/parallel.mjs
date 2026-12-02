// Bot em processos paralelos (T-147): `node scripts/sim/parallel.mjs --profile all --runs 1000 --seed 1 --out nome [--jobs N]`.
// Um processo `run.mjs` por (perfil, fase), N de cada vez; junta tudo em `docs/qa/sim/<nome>.txt` e `.json`
// (mesmo formato do `npm run sim`, perfis na ordem de profiles.json e fases na ordem do jogo).
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
const runs = arg('runs', '1000');
const seed = arg('seed', '1');
const out = arg('out', `sim-par-r${runs}-s${seed}`);
const jobs = Math.max(1, Number(arg('jobs', String(availableParallelism()))) | 0);

const imp = async (p) => (await runnerImport(fileURLToPath(new URL(p, import.meta.url)), { configFile: false, root, logLevel: 'error' })).module;
const [{ loadGameData }, { stageOrder }, bot] = await Promise.all([imp('../../src/data/types.ts'), imp('../../src/meta/stages.ts'), imp('./bot.ts')]);
const data = loadGameData();
const profileArg = arg('profile', 'all');
const stageArg = arg('stage', 'all');
const profiles = profileArg === 'all' ? Object.keys(bot.loadProfiles().profiles) : profileArg.split(',');
const stages = stageArg === 'all' ? stageOrder(data).map((s) => s.id) : stageArg.split(',');

const tmp = join(root, 'docs/qa/sim', `.tmp-${out}`);
mkdirSync(tmp, { recursive: true });
const queue = profiles.flatMap((p) => stages.map((s) => ({ p, s, name: `${p}__${s}` })));
const runOne = ({ p, s, name }) =>
  new Promise((res, rej) => {
    const child = spawn(process.execPath, [join(root, 'scripts/sim/run.mjs'), '--profile', p, '--stage', s, '--runs', runs, '--seed', seed, '--out', `.tmp-${out}/${name}`], {
      cwd: root,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    child.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${name}: saída ${code}`))));
  });
const t0 = performance.now();
await Promise.all(
  Array.from({ length: Math.min(jobs, queue.length) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await runOne(job);
  }),
);

let text = '';
const json = [];
for (const p of profiles) {
  const rows = stages.map((s) => JSON.parse(readFileSync(join(tmp, `${p}__${s}.json`), 'utf8'))[0].stages[0]);
  text += bot.formatReport(rows, { profile: p, runs: Number(runs), seed: Number(seed) }) + '\n';
  json.push({ profile: p, runs: Number(runs), seed: Number(seed), stages: rows });
}
writeFileSync(join(root, 'docs/qa/sim', `${out}.txt`), text);
writeFileSync(join(root, 'docs/qa/sim', `${out}.json`), JSON.stringify(json, null, 2) + '\n');
rmSync(tmp, { recursive: true, force: true });
process.stdout.write(text);
console.error(`[sim] ${jobs} processos, ${((performance.now() - t0) / 1000).toFixed(1)} s → docs/qa/sim/${out}.{txt,json}`);
