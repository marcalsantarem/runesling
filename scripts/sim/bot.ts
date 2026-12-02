/**
 * Bot de balanceamento (T-139, decisão 117): joga partidas de tempo real sem tela, com política fixa e
 * determinística por seed. Não muda regra nenhuma: monta a Match como a BattleScene (talentos + itens do perfil).
 */
import { ITEM_SLOTS, type GameData, type ItemRarity, type ItemSlot, type PerkId, type RealtimeDef } from '../../src/data/types';
import { runLoadout, type Equipped, type ItemRef } from '../../src/meta/items';
import { aimConfigFromRules, clampAimAngle } from '../../src/match/aim';
import { itemStatBonus, mergeBonus, runCooldownMult, runItemsFrom } from '../../src/match/loadout';
import { Match } from '../../src/match/Match';
import { Rng } from '../../src/match/rng';
import { finalGold, talentBonuses, type EnemyState } from '../../src/match/RunState';
import profilesJson from './profiles.json';

export interface SimProfile {
  readonly id: string;
  readonly label: string;
  /** Talento → nível. */
  readonly talents: Readonly<Record<string, number>>;
  readonly equipped: Readonly<Partial<Record<ItemSlot, ItemRef>>>;
}

export interface SimProfiles {
  readonly draftPriority: readonly string[];
  readonly profiles: Readonly<Record<string, SimProfile>>;
}

/** Perfis de `scripts/sim/profiles.json` (provisórios até `docs/balanceamento-m11.md`). */
export function loadProfiles(raw: unknown = profilesJson): SimProfiles {
  const r = raw as { draftPriority?: string[]; profiles?: Record<string, Omit<SimProfile, 'id'>> };
  const profiles: Record<string, SimProfile> = {};
  for (const [id, p] of Object.entries(r.profiles ?? {})) {
    profiles[id] = { id, label: p.label ?? id, talents: p.talents ?? {}, equipped: p.equipped ?? {} };
  }
  return { draftPriority: r.draftPriority ?? [], profiles };
}

export interface RunResultSim {
  readonly seed: number;
  readonly outcome: 'won' | 'lost' | 'timeout';
  /** Segundos de partida (relógio do tempo real). */
  readonly timeSec: number;
  readonly level: number;
  readonly kills: number;
  readonly gold: number;
  readonly drops: readonly ItemRef[];
}

export interface StageSummary {
  readonly stageId: string;
  readonly profile: string;
  readonly runs: number;
  readonly winRate: number;
  readonly avgTimeSec: number;
  readonly avgLevel: number;
  readonly avgKills: number;
  readonly avgGold: number;
  /** Itens por partida (média) e contagem por raridade no total. */
  readonly avgDrops: number;
  readonly dropsByRarity: Readonly<Partial<Record<ItemRarity, number>>>;
  readonly timeouts: number;
}

/** Seed da partida i (mesma seed base → mesmas partidas). */
export function runSeed(seed: number, i: number): number {
  return (Math.imul(seed >>> 0, 0x9e3779b1) + Math.imul(i + 1, 0x85ebca6b)) >>> 0;
}

function equippedOf(p: SimProfile, data: GameData): Equipped {
  const eq = {} as Record<ItemSlot, ItemRef | null>;
  for (const s of ITEM_SLOTS) {
    const ref = p.equipped[s];
    eq[s] = ref && data.items.items[ref.itemId]?.slot === s ? ref : null;
  }
  return eq;
}

/** Match com talentos/itens do perfil, igual à BattleScene. */
export function buildMatch(data: GameData, cfg: RealtimeDef, stageId: string, p: SimProfile, seed: number): Match {
  const equipped = equippedOf(p, data);
  const loadout = runLoadout(equipped, data);
  const talents = talentBonuses(p.talents, data);
  return new Match(data, stageId, new Rng(seed), mergeBonus(talents, itemStatBonus(loadout)), runItemsFrom(loadout, equipped, data), {
    realtime: cfg,
    cooldownMult: runCooldownMult(talents, loadout),
  });
}

/** Alvo: o inimigo vivo mais baixo (mais perto da barreira); empate → chefe, depois menor id. */
export function pickTarget(enemies: readonly EnemyState[]): EnemyState | null {
  let best: EnemyState | null = null;
  for (const e of enemies) {
    if (e.hp <= 0 || e.dead) continue;
    if (
      !best ||
      e.y > best.y + 0.5 ||
      (Math.abs(e.y - best.y) <= 0.5 && (Number(!!e.def.isBoss) > Number(!!best.def.isBoss) || (e.def.isBoss === best.def.isBoss && e.id < best.id)))
    ) {
      best = e;
    }
  }
  return best;
}

/** Draft: primeira runa oferecida na ordem de `priority`; senão a primeira oferecida. */
export function pickDraft(options: readonly PerkId[], priority: readonly string[]): PerkId {
  for (const id of priority) if (options.includes(id as PerkId)) return id as PerkId;
  return options[0]!;
}

/** Uma partida completa. `maxExtraSec`: folga após a duração da fase antes de contar como timeout. */
export function runOnce(
  data: GameData,
  cfg: RealtimeDef,
  stageId: string,
  p: SimProfile,
  draftPriority: readonly string[],
  seed: number,
  maxExtraSec = 180,
): RunResultSim {
  const m = buildMatch(data, cfg, stageId, p, seed);
  const aim = aimConfigFromRules(data);
  const power = aim.basePower + aim.powerBonus;
  const launch = m.arenaDef.launch;
  const speed = data.rules.speed.multipliers[0]!;
  const s = m.state;
  const rt = s.realtime!;
  const limit = (m.stage.timing?.durationSec ?? 300) + maxExtraSec;
  while (s.phase !== 'won' && s.phase !== 'lost' && rt.clock < limit) {
    if (s.phase === 'draft') m.pickPerk(pickDraft(s.draftOptions, draftPriority));
    if (m.canFire()) {
      const t = pickTarget(s.enemies);
      if (t) m.launch(clampAimAngle(Math.atan2(t.y - launch.y, t.x - launch.x), aim), power);
    }
    m.step(speed);
  }
  const outcome = s.phase === 'won' ? 'won' : s.phase === 'lost' ? 'lost' : 'timeout';
  return { seed, outcome, timeSec: rt.clock, level: rt.level, kills: s.kills, gold: finalGold(s, data), drops: [...m.itemDrops] };
}

const avg = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function summarize(stageId: string, profile: string, rs: readonly RunResultSim[]): StageSummary {
  const dropsByRarity: Partial<Record<ItemRarity, number>> = {};
  for (const r of rs) for (const d of r.drops) dropsByRarity[d.rarity] = (dropsByRarity[d.rarity] ?? 0) + 1;
  return {
    stageId,
    profile,
    runs: rs.length,
    winRate: rs.length ? rs.filter((r) => r.outcome === 'won').length / rs.length : 0,
    avgTimeSec: avg(rs.map((r) => r.timeSec)),
    avgLevel: avg(rs.map((r) => r.level)),
    avgKills: avg(rs.map((r) => r.kills)),
    avgGold: avg(rs.map((r) => r.gold)),
    avgDrops: avg(rs.map((r) => r.drops.length)),
    dropsByRarity,
    timeouts: rs.filter((r) => r.outcome === 'timeout').length,
  };
}

/** N partidas de uma fase (seeds derivadas de `seed`). */
export function simulateStage(
  data: GameData,
  cfg: RealtimeDef,
  stageId: string,
  profiles: SimProfiles,
  profileId: string,
  runs: number,
  seed: number,
): StageSummary {
  const p = profiles.profiles[profileId];
  if (!p) throw new Error(`Perfil desconhecido: ${profileId} (há: ${Object.keys(profiles.profiles).join(', ')})`);
  if (!data.stages[stageId]) throw new Error(`Fase desconhecida: ${stageId}`);
  const rs: RunResultSim[] = [];
  for (let i = 0; i < runs; i++) rs.push(runOnce(data, cfg, stageId, p, profiles.draftPriority, runSeed(seed, i)));
  return summarize(stageId, profileId, rs);
}

const pct = (v: number): string => `${(v * 100).toFixed(0)}%`;

/** Relatório em texto (uma linha por fase). */
export function formatReport(rows: readonly StageSummary[], meta: { profile: string; runs: number; seed: number }): string {
  const head = `Bot de balanceamento — perfil ${meta.profile}, ${meta.runs} partidas/fase, seed ${meta.seed}`;
  const cols = 'fase              vitória  tempo(s)  nível  abates   ouro  itens  raridades';
  const lines = rows.map((r) => {
    const rar = Object.entries(r.dropsByRarity)
      .map(([k, v]) => `${k}:${v}`)
      .join(' ');
    return [
      r.stageId.padEnd(17),
      pct(r.winRate).padStart(7),
      r.avgTimeSec.toFixed(0).padStart(9),
      r.avgLevel.toFixed(1).padStart(6),
      r.avgKills.toFixed(0).padStart(7),
      r.avgGold.toFixed(0).padStart(6),
      r.avgDrops.toFixed(2).padStart(6),
      ` ${rar}${r.timeouts ? ` (timeouts ${r.timeouts})` : ''}`,
    ].join(' ');
  });
  return [head, cols, ...lines].join('\n') + '\n';
}
