/**
 * CLI do bot (T-139): `npm run sim -- --stage <id|all> --profile <perfil|all> --runs N --seed S [--out nome]`.
 * Habilidade (T-146): `--aim graus --react s --jitter s --power fração` trocam a padrão de `profiles.json` (só para calibrar).
 * Grava `docs/qa/sim/<nome>.txt` e `.json`. Carregado por `run.mjs` (módulo da Vite, resolve os imports do src).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGameData } from '../../src/data/types';
import { loadRealtimeDef } from '../../src/match/realtime';
import { stageOrder } from '../../src/meta/stages';
import { formatReport, loadProfiles, simulateStage, type SimProfiles, type StageSummary } from './bot';

function arg(argv: readonly string[], name: string, def: string): string {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1]! : def;
}

export function main(argv: readonly string[], root: string): void {
  const data = loadGameData();
  const cfg = loadRealtimeDef();
  const base = loadProfiles();
  const num = (name: string, def: number): number => (argv.includes(`--${name}`) ? Number(arg(argv, name, String(def))) : def);
  const profiles: SimProfiles = {
    ...base,
    skill: {
      aimErrorDeg: num('aim', base.skill.aimErrorDeg),
      reactionSec: num('react', base.skill.reactionSec),
      reactionJitterSec: num('jitter', base.skill.reactionJitterSec),
      powerVar: num('power', base.skill.powerVar),
    },
  };
  const stageArg = arg(argv, 'stage', 'all');
  const profileArg = arg(argv, 'profile', 'P0');
  const runs = Math.max(1, Number(arg(argv, 'runs', '100')) | 0);
  const seed = Number(arg(argv, 'seed', '1')) >>> 0;
  const stages = stageArg === 'all' ? stageOrder(data).map((s) => s.id) : stageArg.split(',');
  const profileIds = profileArg === 'all' ? Object.keys(profiles.profiles) : profileArg.split(',');
  const out = arg(argv, 'out', `sim-${profileArg}-${stageArg}-r${runs}-s${seed}`.replace(/[^\w.-]+/g, '_'));
  const dir = join(root, 'docs/qa/sim');
  mkdirSync(dir, { recursive: true });
  const t0 = performance.now();
  let text = '';
  const json: { profile: string; runs: number; seed: number; stages: StageSummary[] }[] = [];
  for (const pid of profileIds) {
    const rows: StageSummary[] = [];
    for (const id of stages) {
      const t = performance.now();
      rows.push(simulateStage(data, cfg, id, profiles, pid, runs, seed));
      console.error(`[sim] ${pid} ${id}: ${((performance.now() - t) / 1000).toFixed(1)} s`);
    }
    text += formatReport(rows, { profile: pid, runs, seed }) + '\n';
    json.push({ profile: pid, runs, seed, stages: rows });
  }
  writeFileSync(join(dir, `${out}.txt`), text);
  writeFileSync(join(dir, `${out}.json`), JSON.stringify(json, null, 2) + '\n');
  process.stdout.write(text);
  console.error(`[sim] ${((performance.now() - t0) / 1000).toFixed(1)} s → docs/qa/sim/${out}.{txt,json}`);
}
