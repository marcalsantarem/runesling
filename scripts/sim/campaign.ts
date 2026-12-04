/**
 * Campanha do bot (T-149; base: campanha da T-141): P0 → vitória no Rei Gosma, refazendo a fase atual até vencer.
 * Compra pela regra de `profiles.json` (`buy`, `docs/balanceamento-m11.md`): trilha P1→P4 (talento mais barato abaixo do
 * próximo perfil), baú enquanto ≤ `chestShare` do gasto; `orbsFirst` (T-150) põe Orbes antes. Itens: funde trios e
 * equipa a maior raridade por espaço. Campanha `seed` usa as partidas `runSeed(seed, n)`.
 * `npm run sim:campaign -- --runs N --seed S [--skill bom|medio] [--draft smart|priority] [--buy orbsFirst|trail] [--until faseId] [--max-runs N] [--out nome]`
 * (campanhas S..S+N−1, em paralelo por `parallel.mjs`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ITEM_SLOTS, loadGameData, type GameData, type ItemRarity, type ItemSlot, type RealtimeDef } from '../../src/data/types';
import { talentCost } from '../../src/meta/formulas';
import { addItems, canFuse, emptyItems, equip, fuse, openChest, type ItemRef, type ItemsState } from '../../src/meta/items';
import { stageOrder } from '../../src/meta/stages';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { loadProfiles, runOnce, runSeed, withOptions, type SimProfile, type SimProfiles } from './bot';

const RANK: Record<ItemRarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
const START_GOLD = 40;
const TRAIL = ['P1', 'P2', 'P3', 'P4'];
const TALENT_ORDER = ['atk', 'hp', 'crit', 'cdr', 'gold', 'balls'];

export interface CampaignArrive {
  readonly earned: number;
  readonly talents: Readonly<Record<string, number>>;
  readonly items: number;
  readonly chests: number;
  readonly runs: number;
  /** Raridades equipadas na chegada. */
  readonly eq: readonly ItemRarity[];
}

export interface CampaignRun {
  readonly sid: string;
  readonly won: boolean;
  readonly gold: number;
  readonly first: number;
  readonly level: number;
  readonly t: number;
}

export interface CampaignResult {
  readonly seed: number;
  readonly done: boolean;
  readonly runs: number;
  readonly earned: number;
  readonly spentT: number;
  readonly spentC: number;
  readonly chests: number;
  readonly itemsGot: number;
  readonly talents: Readonly<Record<string, number>>;
  readonly arrive: Readonly<Record<string, CampaignArrive>>;
  /** Fase em que saiu o 1º incomum/raro (`undefined` no texto: depois do Rei, como na T-141). */
  readonly firstUnc: string | null | undefined;
  readonly firstRare: string | null | undefined;
  readonly time1: number;
  readonly gold1: number;
  readonly runs1: number;
  /** Runs e segundos acumulados quando cada fase foi vencida (T-167: runs por capítulo). */
  readonly wonAt: Readonly<Record<string, { readonly runs: number; readonly t: number; readonly earned: number }>>;
  readonly log: readonly CampaignRun[];
}

/** Uma campanha. Determinística por `seed` (mesmos dados e perfis → mesmo resultado). */
export function campaign(
  seed: number,
  prof: SimProfiles,
  opts: { maxRuns?: number; data?: GameData; cfg?: RealtimeDef; until?: string | undefined } = {},
): CampaignResult {
  const data = opts.data ?? loadGameData();
  const cfg = opts.cfg ?? loadRealtimeDef();
  const maxRuns = opts.maxRuns ?? 200;
  const rule = prof.buy;
  const order = stageOrder(data)
    .map((s) => s.id)
    .filter((id) => id !== 'crypt_obsidian');
  // T-167: `until` para a campanha ao vencer essa fase (ex.: `forest_10` = só até o fim do Cap. 1).
  if (opts.until && order.includes(opts.until)) order.splice(order.indexOf(opts.until) + 1);
  const wonAt: Record<string, { runs: number; t: number; earned: number }> = {};
  let tAll = 0;
  const talents: Record<string, number> = {};
  let items: ItemsState = emptyItems();
  let gold = START_GOLD;
  let earned = 0;
  let spentT = 0;
  let spentC = 0;
  let itemsGot = 0;
  let chests = 0;
  const rng = new Rng((seed * 7919 + 13) >>> 0);
  const log: CampaignRun[] = [];
  const arrive: Record<string, CampaignArrive> = {};
  let firstUnc: string | null | undefined = null;
  let firstRare: string | null | undefined = null;
  let idx = 0;
  let runs = 0;
  let time1 = 0;
  let gold1 = 0;
  let runs1 = 0;
  const mark = (r: ItemRarity): void => {
    if (!firstUnc && RANK[r] >= 1) firstUnc = order[idx];
    if (!firstRare && RANK[r] >= 2) firstRare = order[idx];
  };
  const lvl = (id: string): number => talents[id] ?? 0;
  const maxLvl = (id: string): number => data.talents[id]?.maxLevel ?? 0;
  const cost = (id: string): number => (lvl(id) < maxLvl(id) ? talentCost(id, lvl(id), data) : Infinity);
  const path = TRAIL.map((k) => prof.profiles[k]?.talents ?? {});
  const buy = (): void => {
    for (;;) {
      // Alvo do nível limitado ao máximo do talento (com dados novos o perfil pode pedir mais do que existe).
      const target = (t: Readonly<Record<string, number>>, id: string): number => Math.min(t[id] ?? 0, maxLvl(id));
      const goal = path.find((t) => Object.keys(t).some((id) => lvl(id) < target(t, id)));
      const want = (id: string): boolean => (goal ? lvl(id) < target(goal, id) : true);
      if (rule.mode === 'orbsFirst') {
        const first = rule.first.filter((id) => want(id) && cost(id) < Infinity).sort((a, b) => cost(a) - cost(b));
        if (first.length) {
          const id = first[0]!;
          const c = cost(id);
          if (c > gold) break; // junta ouro para ele
          gold -= c;
          spentT += c;
          talents[id] = lvl(id) + 1;
          continue;
        }
      }
      const price = data.items.rules.chest.priceGold;
      if (gold >= price && spentC + price <= rule.chestShare * (spentT + spentC + price)) {
        const r = openChest({ gold, items }, rng, data)!;
        gold = r.gold;
        items = r.items;
        spentC += price;
        chests++;
        itemsGot += r.drops.length;
        for (const d of r.drops) mark(d.rarity);
        continue;
      }
      const ids = TALENT_ORDER.filter(want).sort((a, b) => cost(a) - cost(b));
      if (!ids.length) break;
      const c = cost(ids[0]!);
      if (c > gold) break;
      gold -= c;
      spentT += c;
      talents[ids[0]!] = lvl(ids[0]!) + 1;
    }
  };
  const manage = (): void => {
    for (let changed = true; changed; ) {
      changed = false;
      for (const s of items.inventory) {
        if (canFuse(items, s.itemId, s.rarity, data)) {
          items = fuse(items, s.itemId, s.rarity, data)!;
          changed = true;
          break;
        }
      }
    }
    for (const slot of ITEM_SLOTS) {
      const cur = items.equipped[slot];
      let best: ItemRef | null = null;
      for (const s of items.inventory) {
        if (data.items.items[s.itemId]?.slot !== slot) continue;
        if (!best || RANK[s.rarity] > RANK[best.rarity]) best = s;
      }
      if (best && (!cur || RANK[best.rarity] > RANK[cur.rarity])) items = equip(items, best.itemId, best.rarity, data)!;
    }
    for (const s of items.inventory) mark(s.rarity);
  };
  buy();
  while (idx < order.length && runs < maxRuns) {
    const sid = order[idx]!;
    if (!arrive[sid]) {
      const eq = Object.values(items.equipped).filter((e): e is ItemRef => !!e).map((e) => e.rarity);
      arrive[sid] = { earned, talents: { ...talents }, items: itemsGot, chests, runs, eq };
    }
    const p: SimProfile = { id: 'camp', label: 'camp', talents: { ...talents }, equipped: { ...items.equipped } as Partial<Record<ItemSlot, ItemRef>> };
    const r = runOnce(data, cfg, sid, p, prof.draft, runSeed(seed, runs), prof.skill);
    runs++;
    const won = r.outcome === 'won';
    const first = won ? data.stages[sid]!.firstWinGold : 0;
    gold += r.gold + first;
    earned += r.gold + first;
    if (data.stages[sid]!.chapterId === 'forest') {
      time1 += r.timeSec;
      gold1 += r.gold + first;
      runs1++;
    }
    items = addItems(items, r.drops, data);
    itemsGot += r.drops.length;
    for (const d of r.drops) mark(d.rarity);
    log.push({ sid, won, gold: r.gold, first, level: r.level, t: Math.round(r.timeSec) });
    tAll += r.timeSec;
    if (won) {
      wonAt[sid] = { runs, t: tAll, earned };
      idx++;
    }
    manage();
    buy();
    manage();
  }
  return { seed, done: idx >= order.length, runs, earned, spentT, spentC, chests, itemsGot, talents, arrive, firstUnc, firstRare, time1, gold1, runs1, wonAt, log };
}

const avg = (a: readonly number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const med = (a: readonly number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
const tally = (xs: readonly (string | null | undefined)[]): string =>
  JSON.stringify(xs.reduce<Record<string, number>>((m, k) => ((m[String(k)] = (m[String(k)] ?? 0) + 1), m), {}));

/** Tabela por fase + totais (mesmo formato de `docs/qa/sim/m11-economia-campanha.txt`). Resultados em ordem de seed. */
export function formatCampaign(rs: readonly CampaignResult[]): string {
  const R = [...rs].sort((a, b) => a.seed - b.seed);
  const out: string[] = [];
  const done = R.filter((r) => r.done);
  out.push(`campanhas ${R.length} fechou ${done.length}`);
  out.push('fase        tent  1ªvit%  ouroChegada  nívelVit  ouroVit  ouroDer  talentosChegada');
  for (const s of Object.keys(R[0]?.arrive ?? {})) {
    const tries = R.map((r) => r.log.filter((l) => l.sid === s).length).filter((x) => x > 0);
    const L = R.flatMap((r) => r.log.filter((l) => l.sid === s));
    const W = L.filter((l) => l.won);
    const Lo = L.filter((l) => !l.won);
    const first = R.map((r) => r.log.find((l) => l.sid === s)).filter((l): l is CampaignRun => !!l);
    const arr = R.map((r) => r.arrive[s]).filter((a): a is CampaignArrive => !!a);
    const tal: Record<string, number> = {};
    for (const a of arr) for (const [k, v] of Object.entries(a.talents)) tal[k] = (tal[k] ?? 0) + v / arr.length;
    out.push(
      [
        s.padEnd(11),
        avg(tries).toFixed(2).padStart(5),
        ((100 * first.filter((l) => l.won).length) / first.length).toFixed(0).padStart(6),
        avg(arr.map((a) => a.earned)).toFixed(0).padStart(11),
        avg(W.map((l) => l.level)).toFixed(1).padStart(9),
        avg(W.map((l) => l.gold)).toFixed(0).padStart(8),
        avg(Lo.map((l) => l.gold)).toFixed(0).padStart(8),
        ' ',
        Object.entries(tal)
          .map(([k, v]) => k + v.toFixed(1))
          .join(' '),
        '| eq',
        avg(arr.map((a) => a.eq.length)).toFixed(1),
        avg(arr.map((a) => a.eq.filter((r) => r !== 'common').length)).toFixed(1),
      ].join(' '),
    );
  }
  // T-167: runs por capítulo (Cap. 1 = P0 → vitória no Rei; Cap. 2 = do fim do Cap. 1 à vitória no Presa Velha).
  const chapters: [string, string | null, string][] = [
    ['Cap1', null, 'forest_10'],
    ['Cap2', 'forest_10', 'darkwood_10'],
  ];
  for (const [name, from, to] of chapters) {
    const ok = R.filter((r) => r.wonAt[to] && (!from || r.wonAt[from]));
    const started = R.filter((r) => !from || r.wonAt[from]);
    if (!started.length) continue;
    const span = (r: CampaignResult, k: 'runs' | 't' | 'earned'): number => r.wonAt[to]![k] - (from ? r.wonAt[from]![k] : 0);
    const runs = ok.map((r) => span(r, 'runs'));
    out.push(
      `runs ${name}: fechou ${ok.length}/${started.length}` +
        (ok.length
          ? ` média ${avg(runs).toFixed(1)} mediana ${med(runs)} min ${Math.min(...runs)} max ${Math.max(...runs)} horas ${avg(ok.map((r) => span(r, 't') / 3600)).toFixed(2)} ouro/min ${avg(ok.map((r) => span(r, 'earned') / (span(r, 't') / 60))).toFixed(1)}`
          : ''),
    );
  }
  out.push(`ouro/min Cap1 ${avg(R.map((r) => r.gold1 / (r.time1 / 60))).toFixed(1)}`);
  out.push(`gasto talentos/baús % ${(100 * avg(R.map((r) => r.spentT / (r.spentT + r.spentC)))).toFixed(0)} baús ${avg(R.map((r) => r.chests)).toFixed(1)}`);
  out.push(`itens obtidos ${avg(R.map((r) => r.itemsGot)).toFixed(1)} 1º incomum ${tally(R.map((r) => r.firstUnc))} 1º raro ${tally(R.map((r) => r.firstRare))}`);
  out.push(`ouro ganho Cap0 ${avg(R.map((r) => r.arrive['forest_1']?.earned ?? 0)).toFixed(0)}`);
  return out.join('\n') + '\n';
}

export function campaignHeader(p: SimProfiles, runs: number, seed: number): string {
  return (
    `Campanha do bot (T-149): P0 → vitória no Rei Gosma (T-167: até o Presa Velha), refazendo a fase atual até vencer; habilidade ${p.skillName}, ` +
    `Draft ${p.draftMode}, compra ${p.buy.mode}${p.buy.mode === 'orbsFirst' ? ` (${p.buy.first.join(', ')})` : ''}, ` +
    `baú ≤${Math.round(p.buy.chestShare * 100)}% do gasto; campanhas ${runs} (seeds ${seed}–${seed + runs - 1}).\n`
  );
}

function arg(argv: readonly string[], name: string): string | undefined {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

export function profilesFromArgs(argv: readonly string[]): SimProfiles {
  return withOptions(loadProfiles(), { skill: arg(argv, 'skill'), draft: arg(argv, 'draft'), buy: arg(argv, 'buy') });
}

/**
 * `run.mjs --campaign`: `--worker --from a --to b --json caminho` grava os resultados crus (usado por `parallel.mjs`);
 * sem `--worker`, roda `--runs N --seed S` num processo só e grava `docs/qa/sim/<out>.txt`.
 */
export function campaignMain(argv: readonly string[], root: string): void {
  const prof = profilesFromArgs(argv);
  const data = loadGameData();
  const cfg = loadRealtimeDef();
  const maxRuns = Number(arg(argv, 'max-runs') ?? 200);
  const until = arg(argv, 'until');
  if (argv.includes('--worker')) {
    const from = Number(arg(argv, 'from'));
    const to = Number(arg(argv, 'to'));
    const res: CampaignResult[] = [];
    for (let s = from; s < to; s++) res.push(campaign(s, prof, { maxRuns, data, cfg, until }));
    writeFileSync(arg(argv, 'json')!, JSON.stringify(res));
    return;
  }
  const runs = Math.max(1, Number(arg(argv, 'runs') ?? 120) | 0);
  const seed = Number(arg(argv, 'seed') ?? 1) >>> 0;
  const out = arg(argv, 'out') ?? `campanha-r${runs}-s${seed}`;
  const res: CampaignResult[] = [];
  for (let s = seed; s < seed + runs; s++) res.push(campaign(s, prof, { maxRuns, data, cfg, until }));
  const text = campaignHeader(prof, runs, seed) + formatCampaign(res);
  mkdirSync(join(root, 'docs/qa/sim'), { recursive: true });
  writeFileSync(join(root, 'docs/qa/sim', `${out}.txt`), text);
  process.stdout.write(text);
}
