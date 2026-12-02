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
  /** Habilidade própria (senão a padrão de `skill`). */
  readonly skill?: SimSkill;
}

/**
 * Habilidade do bot (T-146, decisão 121). Sorteada por um Rng próprio (seed da partida), sem tocar no Rng do jogo.
 * - `aimErrorDeg`: desvio-padrão (normal) do erro do ângulo, em graus.
 * - `reactionSec` ± `reactionJitterSec`: demora (uniforme) entre a recarga pronta e o disparo.
 * - `powerVar`: a potência perde até essa fração do bônus de puxada (uniforme em [1 − powerVar, 1]).
 */
export interface SimSkill {
  readonly aimErrorDeg: number;
  readonly reactionSec: number;
  readonly reactionJitterSec: number;
  readonly powerVar: number;
}

/** Bot perfeito (mira exata, sem demora, potência máxima): o comportamento da T-139. */
export const PERFECT_SKILL: SimSkill = Object.freeze({ aimErrorDeg: 0, reactionSec: 0, reactionJitterSec: 0, powerVar: 0 });

export interface SimProfiles {
  readonly draftPriority: readonly string[];
  /** Habilidade padrão (humana, calibrada na T-146). */
  readonly skill: SimSkill;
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

/** Perfis P0–P4 de `scripts/sim/profiles.json` (`docs/balanceamento-m11.md`). */
export function loadProfiles(raw: unknown = profilesJson): SimProfiles {
  const r = raw as {
    draftPriority?: string[];
    skill?: Partial<SimSkill>;
    profiles?: Record<string, Omit<SimProfile, 'id' | 'skill'> & { skill?: Partial<SimSkill> }>;
  };
  const skill = skillOf(r.skill, PERFECT_SKILL);
  const profiles: Record<string, SimProfile> = {};
  for (const [id, p] of Object.entries(r.profiles ?? {})) {
    profiles[id] = {
      id,
      label: p.label ?? id,
      talents: p.talents ?? {},
      equipped: p.equipped ?? {},
      ...(p.skill ? { skill: skillOf(p.skill, skill) } : {}),
    };
  }
  return { draftPriority: r.draftPriority ?? [], skill, profiles };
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

/** Normal padrão (Box-Muller). */
function gauss(rng: Rng): number {
  const u = 1 - rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.next());
}

/**
 * Uma partida completa. `skill`: habilidade (padrão: perfeita). `maxExtraSec`: folga após a duração da fase
 * antes de contar como timeout.
 */
export function runOnce(
  data: GameData,
  cfg: RealtimeDef,
  stageId: string,
  p: SimProfile,
  draftPriority: readonly string[],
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
  const hand = new Rng((seed ^ 0x5bd1e995) >>> 0); // Rng do "jogador", separado do jogo
  const aimErr = (skill.aimErrorDeg * Math.PI) / 180;
  // T-147: a reação conta num relógio próprio. `rt.clock` trava em `durationSec` nas fases sem chefe (decisão 112):
  // medida nele, a reação podia cair depois do relógio travado e o bot nunca mais atirava (nem o laço acabava).
  const dt = 1 / 60; // um passo em velocidade 1x (FRAME_SEC da Match)
  const maxSteps = Math.ceil((limit * 2) / dt); // timeout duro do laço (inclui passos fora de 'aim')
  let el = 0; // relógio do jogador
  let fireAt = -1; // relógio do jogador em que ele dispara (−1: recarga ainda não pronta)
  let shots = 0;
  let lastShotSec = -1;
  for (let steps = 0; s.phase !== 'won' && s.phase !== 'lost' && el < limit && steps < maxSteps; steps++) {
    if (s.phase === 'draft') m.pickPerk(pickDraft(s.draftOptions, draftPriority));
    if (m.canFire()) {
      if (fireAt < 0) fireAt = el + Math.max(0, skill.reactionSec + (hand.next() * 2 - 1) * skill.reactionJitterSec);
      const t = el + 1e-9 >= fireAt ? pickTarget(s.enemies) : null;
      if (t) {
        const angle = Math.atan2(t.y - launch.y, t.x - launch.x) + (aimErr ? gauss(hand) * aimErr : 0);
        const power = aim.basePower + aim.powerBonus * (1 - skill.powerVar * hand.next());
        m.launch(clampAimAngle(angle, aim), power);
        fireAt = -1;
        shots++;
        lastShotSec = el;
      }
    }
    const inAim = s.phase === 'aim';
    m.step(speed);
    if (inAim) el += dt;
  }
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
  for (let i = 0; i < runs; i++) rs.push(runOnce(data, cfg, stageId, p, profiles.draftPriority, runSeed(seed, i), skill));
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
