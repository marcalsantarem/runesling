// Bot em processos paralelos (T-147): `node scripts/sim/parallel.mjs --profile all --runs 1000 --seed 1 --out nome [--jobs N]`.
// Um processo `run.mjs` por (perfil, fase), N de cada vez; junta tudo em `docs/qa/sim/<nome>.txt` e `.json`
// (mesmo formato do `npm run sim`, perfis na ordem de profiles.json e fases na ordem do jogo).
// `--skill bom|medio` e `--draft smart|priority` (T-150) passam para cada processo.
// Campanha (T-149): `node scripts/sim/parallel.mjs campaign --runs N --seed S [--skill ..] [--draft ..] [--buy ..] [--out nome]`
// (`npm run sim:campaign`): campanhas S..S+N−1 divididas entre os processos; relatório em `docs/qa/sim/<nome>.txt`.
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
const isCampaign = argv[0] === 'campaign';
const pass = ['skill', 'draft', 'buy', 'max-runs', 'until'].flatMap((k) => (argv.includes(`--${k}`) ? [`--${k}`, arg(k, '')] : []));
const runs = arg('runs', isCampaign ? '120' : '1000');
const seed = arg('seed', '1');
const out = arg('out', isCampaign ? `campanha-r${runs}-s${seed}` : `sim-par-r${runs}-s${seed}`);
const jobs = Math.max(1, Number(arg('jobs', String(availableParallelism()))) | 0);

const imp = async (p) => (await runnerImport(fileURLToPath(new URL(p, import.meta.url)), { configFile: false, root, logLevel: 'error' })).module;
const spawnRun = (args, name) =>
  new Promise((res, rej) => {
    const child = spawn(process.execPath, [join(root, 'scripts/sim/run.mjs'), ...args, ...pass], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
    child.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${name}: saída ${code}`))));
  });
const pool = async (queue, fn) =>
  Promise.all(
    Array.from({ length: Math.min(jobs, queue.length) }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await fn(job);
    }),
  );

if (isCampaign) {
  const t0 = performance.now();
  const camp = await imp('./campaign.ts');
  const tmp = join(root, 'docs/qa/sim', `.tmp-${out}`);
  mkdirSync(tmp, { recursive: true });
  const n = Number(runs);
  const s0 = Number(seed);
  const per = Math.ceil(n / jobs);
  const chunks = Array.from({ length: Math.ceil(n / per) }, (_, j) => ({ from: s0 + j * per, to: Math.min(s0 + n, s0 + (j + 1) * per), file: join(tmp, `c${j}.json`) }));
  await pool([...chunks], (c) => spawnRun(['--campaign', '--worker', '--from', String(c.from), '--to', String(c.to), '--json', c.file], `campanha ${c.from}`));
  const res = chunks.flatMap((c) => JSON.parse(readFileSync(c.file, 'utf8')));
  const text = camp.campaignHeader(camp.profilesFromArgs(argv), n, s0) + camp.formatCampaign(res);
  writeFileSync(join(root, 'docs/qa/sim', `${out}.txt`), text);
  rmSync(tmp, { recursive: true, force: true });
  process.stdout.write(text);
  console.error(`[sim] campanha: ${chunks.length} processos, ${((performance.now() - t0) / 1000).toFixed(1)} s → docs/qa/sim/${out}.txt`);
  process.exit(0);
}

const [{ loadGameData }, { stageOrder }, bot] = await Promise.all([imp('../../src/data/types.ts'), imp('../../src/meta/stages.ts'), imp('./bot.ts')]);
const data = loadGameData();
const profileArg = arg('profile', 'all');
const stageArg = arg('stage', 'all');
const profiles = profileArg === 'all' ? Object.keys(bot.loadProfiles().profiles) : profileArg.split(',');
const stages = stageArg === 'all' ? stageOrder(data).map((s) => s.id) : stageArg.split(',');

const tmp = join(root, 'docs/qa/sim', `.tmp-${out}`);
mkdirSync(tmp, { recursive: true });
const queue = profiles.flatMap((p) => stages.map((s) => ({ p, s, name: `${p}__${s}` })));
const runOne = ({ p, s, name }) => spawnRun(['--profile', p, '--stage', s, '--runs', runs, '--seed', seed, '--out', `.tmp-${out}/${name}`], name);
const t0 = performance.now();
await pool(queue, runOne);

const prof = bot.withOptions(bot.loadProfiles(), { skill: arg('skill', undefined), draft: arg('draft', undefined) });
let text = '';
const json = [];
for (const p of profiles) {
  const rows = stages.map((s) => JSON.parse(readFileSync(join(tmp, `${p}__${s}.json`), 'utf8'))[0].stages[0]);
  text += bot.formatReport(rows, { profile: p, runs: Number(runs), seed: Number(seed), skill: prof.skillName, draft: prof.draftMode }) + '\n';
  json.push({ profile: p, runs: Number(runs), seed: Number(seed), skill: prof.skillName, draft: prof.draftMode, stages: rows });
}
writeFileSync(join(root, 'docs/qa/sim', `${out}.txt`), text);
writeFileSync(join(root, 'docs/qa/sim', `${out}.json`), JSON.stringify(json, null, 2) + '\n');
rmSync(tmp, { recursive: true, force: true });
process.stdout.write(text);
console.error(`[sim] ${jobs} processos, ${((performance.now() - t0) / 1000).toFixed(1)} s → docs/qa/sim/${out}.{txt,json}`);
