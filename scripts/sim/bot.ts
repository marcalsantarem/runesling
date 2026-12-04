/**
 * Bot de balanceamento (T-139, decisão 117): joga partidas de tempo real sem tela, com política fixa e
 * determinística por seed. Não muda regra nenhuma: monta a Match como a BattleScene (talentos + itens do perfil).
 */
import { ITEM_SLOTS, type GameData, type ItemRarity, type ItemSlot, type RealtimeDef } from '../../src/data/types';
import { runLoadout, type Equipped, type ItemRef } from '../../src/meta/items';
import { aimConfigFromRules } from '../../src/match/aim';
import { AutoPilot, chooseDraft, PERFECT_SKILL, type AutoSkill, type DraftPolicy, type DraftScoring } from '../../src/match/autoplay';
import { itemStatBonus, mergeBonus, runCooldownMult, runItemsFrom } from '../../src/match/loadout';
import { Match } from '../../src/match/Match';
import { Rng } from '../../src/match/rng';
import { finalGold, talentBonuses } from '../../src/match/RunState';
import profilesJson from './profiles.json';

export interface SimProfile {
  readonly id: string;
  readonly label: string;
  /** Talento → nível. */
  readonly talents: Readonly<Record<string, number>>;
  readonly equipped: Readonly<Partial<Record<ItemSlot, ItemRef>>>;
  /** Habilidade própria (senão a padrão de `skill`). */
  readonly skill?: SimSkill;
}

/** Habilidade do bot (T-146, decisão 121): a do piloto automático (`src/match/autoplay.ts`, T-157). */
export type SimSkill = AutoSkill;

export { chooseDraft, draftScore, gauss, pickDraft, pickTarget, PERFECT_SKILL } from '../../src/match/autoplay';
export type { DraftPolicy, DraftScoring } from '../../src/match/autoplay';

export type DraftMode = 'smart' | 'priority';

/** Regra de compra da campanha (T-150): `trail` = T-141; `orbsFirst` = Orbes antes do resto da trilha (junta ouro). */
export interface BuyRule {
  readonly mode: 'trail' | 'orbsFirst';
  readonly first: readonly string[];
  readonly chestShare: number;
}

export interface SimProfiles {
  readonly draftPriority: readonly string[];
  readonly draftScoring: DraftScoring;
  readonly draftMode: DraftMode;
  /** Política em uso (conforme `draftMode`). */
  readonly draft: DraftPolicy;
  /** Habilidade padrão (preset `skill` de profiles.json). */
  readonly skill: SimSkill;
  readonly skillName: string;
  readonly skillPresets: Readonly<Record<string, SimSkill>>;
  readonly buy: BuyRule;
  readonly profiles: Readonly<Record<string, SimProfile>>;
}

function skillOf(raw: Partial<SimSkill> | undefined, def: SimSkill): SimSkill {
  return {
    aimErrorDeg: raw?.aimErrorDeg ?? def.aimErrorDeg,
    reactionSec: raw?.reactionSec ?? def.reactionSec,
    reactionJitterSec: raw?.reactionJitterSec ?? def.reactionJitterSec,
    powerVar: raw?.powerVar ?? def.powerVar,
  };
}

type RawSkill = Partial<SimSkill> | string;

function resolveSkill(raw: RawSkill | undefined, presets: Readonly<Record<string, SimSkill>>, def: SimSkill): SimSkill {
  if (typeof raw === 'string') {
    const p = presets[raw];
    if (!p) throw new Error(`Preset de habilidade desconhecido: ${raw} (há: ${Object.keys(presets).join(', ')})`);
    return p;
  }
  return skillOf(raw, def);
}

function scoringOf(raw: Partial<DraftScoring> | undefined): DraftScoring {
  return {
    value: raw?.value ?? {},
    repeatDecay: raw?.repeatDecay ?? 1,
    maxUseful: raw?.maxUseful ?? {},
    synergy: raw?.synergy ?? [],
    lowHp: raw?.lowHp ?? [],
  };
}

/** Perfis P0–P4 de `scripts/sim/profiles.json` (`docs/balanceamento-m11.md`). */
export function loadProfiles(raw: unknown = profilesJson): SimProfiles {
  const r = raw as {
    draftPriority?: string[];
    draft?: Partial<DraftScoring> & { mode?: DraftMode };
    skill?: RawSkill;
    skillPresets?: Record<string, Partial<SimSkill>>;
    buy?: Partial<BuyRule>;
    profiles?: Record<string, Omit<SimProfile, 'id' | 'skill'> & { skill?: RawSkill }>;
  };
  const presets: Record<string, SimSkill> = {};
  for (const [k, v] of Object.entries(r.skillPresets ?? {})) presets[k] = skillOf(v, PERFECT_SKILL);
  const skill = resolveSkill(r.skill, presets, PERFECT_SKILL);
  const profiles: Record<string, SimProfile> = {};
  for (const [id, p] of Object.entries(r.profiles ?? {})) {
    profiles[id] = {
      id,
      label: p.label ?? id,
      talents: p.talents ?? {},
      equipped: p.equipped ?? {},
      ...(p.skill ? { skill: resolveSkill(p.skill, presets, skill) } : {}),
    };
  }
  const draftPriority = r.draftPriority ?? [];
  const draftScoring = scoringOf(r.draft);
  const draftMode: DraftMode = r.draft?.mode ?? (r.draft ? 'smart' : 'priority');
  return {
    draftPriority,
    draftScoring,
    draftMode,
    draft: draftMode === 'smart' ? draftScoring : draftPriority,
    skill,
    skillName: typeof r.skill === 'string' ? r.skill : 'custom',
    skillPresets: presets,
    buy: { mode: r.buy?.mode ?? 'trail', first: r.buy?.first ?? [], chestShare: r.buy?.chestShare ?? 0.2 },
    profiles,
  };
}

/** Troca o preset de habilidade e/ou o modo de Draft (CLI e campanha). */
export function withOptions(p: SimProfiles, opts: { skill?: string | undefined; draft?: string | undefined; buy?: string | undefined }): SimProfiles {
  const draftMode = (opts.draft ?? p.draftMode) as DraftMode;
  if (draftMode !== 'smart' && draftMode !== 'priority') throw new Error(`Draft desconhecido: ${draftMode} (há: smart, priority)`);
  const buyMode = (opts.buy ?? p.buy.mode) as BuyRule['mode'];
  if (buyMode !== 'trail' && buyMode !== 'orbsFirst') throw new Error(`Compra desconhecida: ${buyMode} (há: trail, orbsFirst)`);
  return {
    ...p,
    ...(opts.skill ? { skill: resolveSkill(opts.skill, p.skillPresets, p.skill), skillName: opts.skill } : {}),
    draftMode,
    draft: draftMode === 'smart' ? p.draftScoring : p.draftPriority,
    buy: { ...p.buy, mode: buyMode },
  };
}

export interface RunResultSim {
  readonly seed: number;
  readonly outcome: 'won' | 'lost' | 'timeout';
  /** Segundos de partida no relógio do jogador (soma de dt em 'aim'; não trava no limite como `rt.clock`). */
  readonly timeSec: number;
  /** Disparos e relógio do jogador no último disparo (T-147: confere que o bot atira depois do limite da fase). */
  readonly shots: number;
  readonly lastShotSec: number;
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

/**
 * Uma partida completa. `draft`: política do Draft (lista fixa ou nota). `skill`: habilidade (padrão: perfeita). `maxExtraSec`: folga após a duração da fase
 * antes de contar como timeout.
 */
export function runOnce(
  data: GameData,
  cfg: RealtimeDef,
  stageId: string,
  p: SimProfile,
  draft: DraftPolicy,
  seed: number,
  skill: SimSkill = PERFECT_SKILL,
  maxExtraSec = 180,
): RunResultSim {
  const m = buildMatch(data, cfg, stageId, p, seed);
  const aim = aimConfigFromRules(data);
  const launch = m.arenaDef.launch;
  const speed = data.rules.speed.multipliers[0]!;
  const s = m.state;
  const rt = s.realtime!;
  const limit = (m.stage.timing?.durationSec ?? 300) + maxExtraSec;
  const pilot = new AutoPilot(skill, new Rng((seed ^ 0x5bd1e995) >>> 0), aim); // Rng do "jogador", separado do jogo
  // T-147: a reação conta no relógio próprio do piloto (`rt.clock` trava em `durationSec` nas fases sem chefe).
  const dt = 1 / 60; // um passo em velocidade 1x (FRAME_SEC da Match)
  const maxSteps = Math.ceil((limit * 2) / dt); // timeout duro do laço (inclui passos fora de 'aim')
  let shots = 0;
  let lastShotSec = -1;
  for (let steps = 0; s.phase !== 'won' && s.phase !== 'lost' && pilot.clock < limit && steps < maxSteps; steps++) {
    if (s.phase === 'draft') m.pickPerk(chooseDraft(s.draftOptions, s, draft));
    if (m.canFire()) {
      const shot = pilot.decide(s.enemies, launch);
      if (shot) {
        m.launch(shot.angle, shot.power);
        shots++;
        lastShotSec = pilot.clock;
      }
    }
    const inAim = s.phase === 'aim';
    m.step(speed);
    if (inAim) pilot.tick(dt);
  }
  const el = pilot.clock;
  const outcome = s.phase === 'won' ? 'won' : s.phase === 'lost' ? 'lost' : 'timeout';
  return { seed, outcome, timeSec: el, shots, lastShotSec, level: rt.level, kills: s.kills, gold: finalGold(s, data), drops: [...m.itemDrops] };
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
  const skill = p.skill ?? profiles.skill;
  for (let i = 0; i < runs; i++) rs.push(runOnce(data, cfg, stageId, p, profiles.draft, runSeed(seed, i), skill));
  return summarize(stageId, profileId, rs);
}

const pct = (v: number): string => `${(v * 100).toFixed(0)}%`;

/** Relatório em texto (uma linha por fase). */
export function formatReport(
  rows: readonly StageSummary[],
  meta: { profile: string; runs: number; seed: number; skill?: string; draft?: string },
): string {
  const extra = meta.skill || meta.draft ? `, habilidade ${meta.skill ?? '?'}, Draft ${meta.draft ?? '?'}` : '';
  const head = `Bot de balanceamento — perfil ${meta.profile}, ${meta.runs} partidas/fase, seed ${meta.seed}${extra}`;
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
