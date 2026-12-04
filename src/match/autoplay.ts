/**
 * Piloto automático (T-157, decisão 129): a lógica única do bot do simulador (T-139/T-146/T-150) e do botão AUTO.
 * Alvo, mira com erro, reação num relógio próprio, potência e escolha do Draft. TS puro, sem Phaser; o acaso do
 * "jogador" vem de um RandomSource próprio (nunca o Rng do jogo).
 */
import type { AutoplayDraftDef, AutoplaySkillDef, PerkId } from '../data/types';
import { clampAimAngle, type AimConfig } from './aim';
import type { RandomSource } from './rng';
import type { EnemyState, RunState } from './RunState';

export type AutoSkill = AutoplaySkillDef;
export type DraftScoring = AutoplayDraftDef;

/** Política de Draft: 'random' = sorteio uniforme (jogo, decisão 132); lista = ordem fixa (T-139); objeto = Draft esperto (simulador). */
export type DraftPolicy = 'random' | readonly string[] | DraftScoring;

/** Bot perfeito (mira exata, sem demora, potência máxima): o comportamento da T-139. */
export const PERFECT_SKILL: AutoSkill = Object.freeze({ aimErrorDeg: 0, reactionSec: 0, reactionJitterSec: 0, powerVar: 0 });

/** Alvo: o inimigo vivo mais baixo (mais perto da barreira); empate → chefe, depois menor id. */
export function pickTarget(enemies: readonly EnemyState[]): EnemyState | null {
  let best: EnemyState | null = null;
  for (const e of enemies) {
    if (e.hp <= 0 || e.dead || e.burrowed) continue;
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

/** Nota de uma runa no Draft esperto (maior = melhor). */
export function draftScore(id: string, s: Pick<RunState, 'perks' | 'hp' | 'maxHp'>, sc: DraftScoring): number {
  const have = s.perks[id as PerkId] ?? 0;
  const max = sc.maxUseful[id];
  let v = (sc.value[id] ?? 0) * Math.pow(sc.repeatDecay, have);
  if (max !== undefined && have >= max) v *= 0.01;
  for (const y of sc.synergy) if (y.perk === id && y.withAny.some((w) => (s.perks[w as PerkId] ?? 0) > 0)) v += y.bonus;
  for (const h of sc.lowHp) if (h.perk === id && s.maxHp > 0 && s.hp / s.maxHp < h.belowFrac) v += h.bonus;
  return v;
}

/**
 * Escolha do Draft: 'random' = sorteio uniforme com `rng` (sem `rng`: a primeira); lista = ordem fixa;
 * nota = maior `draftScore` (empate → primeira oferecida).
 */
export function chooseDraft(
  options: readonly PerkId[],
  s: Pick<RunState, 'perks' | 'hp' | 'maxHp'>,
  policy: DraftPolicy,
  rng?: RandomSource,
): PerkId {
  if (policy === 'random') return options[rng ? Math.min(options.length - 1, Math.floor(rng.next() * options.length)) : 0]!;
  if (Array.isArray(policy)) return pickDraft(options, policy as readonly string[]);
  let best = options[0]!;
  let bestV = -Infinity;
  for (const id of options) {
    const v = draftScore(id, s, policy as DraftScoring);
    if (v > bestV) [best, bestV] = [id, v];
  }
  return best;
}

/** Normal padrão (Box-Muller). */
export function gauss(rng: RandomSource): number {
  const u = 1 - rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.next());
}

/** Tiro decidido pelo piloto (ângulo já travado por `clampAimAngle`). Reaproveitado entre chamadas. */
export interface AutoShot {
  angle: number;
  power: number;
}

/**
 * O "jogador" automático. A reação conta no relógio próprio (`clock`, avançado por `tick` só na fase de jogo):
 * `rt.clock` trava em `durationSec` nas fases sem chefe (decisão 112, T-147).
 */
export class AutoPilot {
  /** Relógio do jogador (s). */
  clock = 0;
  /** Relógio em que ele dispara (−1: recarga ainda não vista pronta). */
  private fireAt = -1;
  private readonly aimErr: number;
  private readonly shot: AutoShot = { angle: 0, power: 0 };

  constructor(
    readonly skill: AutoSkill,
    private readonly hand: RandomSource,
    private readonly aim: AimConfig,
  ) {
    this.aimErr = (skill.aimErrorDeg * Math.PI) / 180;
  }

  /**
   * Chamar a cada frame com a recarga pronta. Devolve o tiro quando a reação acabou e há alvo; senão null.
   * `from`: ponto de lançamento da arena.
   */
  decide(enemies: readonly EnemyState[], from: { readonly x: number; readonly y: number }): AutoShot | null {
    const sk = this.skill;
    if (this.fireAt < 0) this.fireAt = this.clock + Math.max(0, sk.reactionSec + (this.hand.next() * 2 - 1) * sk.reactionJitterSec);
    const t = this.clock + 1e-9 >= this.fireAt ? pickTarget(enemies) : null;
    if (!t) return null;
    const angle = Math.atan2(t.y - from.y, t.x - from.x) + (this.aimErr ? gauss(this.hand) * this.aimErr : 0);
    const aim = this.aim;
    this.shot.power = aim.basePower + aim.powerBonus * (1 - sk.powerVar * this.hand.next());
    this.shot.angle = clampAimAngle(angle, aim);
    this.fireAt = -1;
    return this.shot;
  }

  /** Escolha do Draft com a política dada; 'random' sorteia com o acaso do piloto. */
  chooseDraft(options: readonly PerkId[], s: Pick<RunState, 'perks' | 'hp' | 'maxHp'>, policy: DraftPolicy): PerkId {
    return chooseDraft(options, s, policy, this.hand);
  }

  /** Avança o relógio do jogador. */
  tick(dt: number): void {
    this.clock += dt;
  }

  /** Esquece a reação em curso (ex.: AUTO religado). */
  reset(): void {
    this.fireAt = -1;
  }
}
