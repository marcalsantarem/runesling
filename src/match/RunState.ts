/**
 * Estado da run (TS puro). Criado a partir de `rules.runStart` + bônus de talentos.
 * Inimigos implementam EnemyShape: a mesma lista é a `arena.enemies` da física.
 */
import type { EnemyDef, GameData, PerkId, TalentStat } from '../data/types';
import { enemyHp, hpBase } from '../meta/formulas';
import type { EnemyShape } from './physicsTypes';

export interface EnemyState extends EnemyShape {
  readonly typeId: string;
  readonly def: EnemyDef;
  hp: number;
  maxHp: number;
  /** Choque (bumper_shock/chain_lightning): por ondas vale até o próximo lançamento; no tempo real, `shockLeft` segundos. */
  shocked: boolean;
  /** Tempo real: segundos de Choque restantes (0 fora do tempo real). */
  shockLeft: number;
  /** Atingido por orbe com ignite: queima no fim do turno (tempo real: por `burnLeft` ticks). */
  burning: boolean;
  /** Tempo real: ticks de queimadura restantes (0 fora do tempo real). */
  burnLeft: number;
  shootCd: number;
  summonCd: number;
  /** burrow (T-165): enterrado (fora da física e do dano; a cena oculta). */
  burrowed: boolean;
  /** charge (T-165): segundos restantes do telégrafo da investida (0 = sem telégrafo; a cena treme). */
  telegraph: number;
  /** Morte já resolvida (sai da lista ao fim da passada). */
  dead: boolean;
  /** Quiques do orbe que causou o último dano (-1 se o último dano não foi de orbe). */
  killBounces: number;
}

export type RunPhase = 'aim' | 'flight' | 'draft' | 'won' | 'lost';

export interface RunState {
  hp: number;
  maxHp: number;
  atk: number;
  orbs: number;
  critChance: number;
  goldMult: number;
  /** Ouro bruto da run (multiplicador aplicado em finalGold). */
  gold: number;
  kills: number;
  wave: number;
  turn: number;
  turnCombo: number;
  bestCombo: number;
  /** Abates no turno atual (zerado no lançamento). */
  turnKills: number;
  /** Mini-chefe abatido (drop da onda 7). */
  minibossDefeated: boolean;
  /** Quantas vezes cada perk foi obtido (repetíveis podem passar de 1). */
  perks: Partial<Record<PerkId, number>>;
  /** Ordem de obtenção (para HUD/save). */
  perkOrder: PerkId[];
  chainChanceBonus: number;
  previewBounces: number;
  enemies: EnemyState[];
  nextEnemyId: number;
  phase: RunPhase;
  draftOptions: PerkId[];
  /** Multiplicador de HP da fase (`StageDef.hpMult`); ausente = 1. Vale também para invocações e divisões. */
  hpMult?: number;
  /** Multiplicador da recarga do disparo (base do CDR, decisão 82; ainda sem fonte): 1 = sem redução. */
  cooldownMult: number;
  /** Progresso do modo tempo real (T-091); null no modo por ondas. */
  realtime: RealtimeProgress | null;
}

/** Relógio, recarga e XP do modo tempo real (T-091). */
export interface RealtimeProgress {
  /** Segundos de jogo desde o início. */
  clock: number;
  /** Recarga restante do disparo (s) e a recarga cheia do último disparo. */
  fireCd: number;
  fireCdMax: number;
  /** Nível atual (começa em 1), XP na barra e custo do próximo nível. */
  level: number;
  xp: number;
  xpNext: number;
  minibossSpawned: boolean;
  bossSpawned: boolean;
}

export type TalentBonus = Partial<Record<TalentStat, number>>;

/** Soma dos efeitos de talentos a partir dos níveis (id → nível). */
export function talentBonuses(levels: { readonly [id: string]: number }, data: GameData): TalentBonus {
  const out: TalentBonus = {};
  for (const [id, lvl] of Object.entries(levels)) {
    const t = data.talents[id];
    if (!t || lvl <= 0) continue;
    const l = Math.min(lvl, t.maxLevel);
    out[t.effect.stat] = (out[t.effect.stat] ?? 0) + l * t.effect.perLevel;
  }
  return out;
}

export function createRunState(data: GameData, bonus: TalentBonus = {}): RunState {
  const s = data.rules.runStart;
  const maxHp = s.hp + (bonus.maxHp ?? 0);
  return {
    hp: maxHp,
    maxHp,
    atk: s.atk + (bonus.atk ?? 0),
    orbs: s.orbs + (bonus.orbs ?? 0),
    critChance: s.critChance + (bonus.critChance ?? 0),
    goldMult: s.goldMult + (bonus.goldMult ?? 0),
    gold: 0,
    kills: 0,
    wave: 1,
    turn: 0,
    turnCombo: 0,
    bestCombo: 0,
    turnKills: 0,
    minibossDefeated: false,
    perks: {},
    perkOrder: [],
    chainChanceBonus: 0,
    previewBounces: 1,
    enemies: [],
    nextEnemyId: 1,
    phase: 'aim',
    draftOptions: [],
    cooldownMult: 1,
    realtime: null,
  };
}

export function hasPerk(state: RunState, id: PerkId): boolean {
  return (state.perks[id] ?? 0) > 0;
}

/** HP do inimigo na onda `wave` com o multiplicador da fase: max(minHp, round(HP_base(w)·M_k·hpMult)). */
export function stageEnemyHp(typeId: string, wave: number, data: GameData, hpMult = 1): number {
  const hp = enemyHp(typeId, wave, data);
  if (hpMult === 1) return hp;
  return Math.max(data.rules.hpFormula.minHp, Math.round(hpBase(wave, data) * data.enemies[typeId]!.hpMult * hpMult));
}

/** Cria um inimigo (HP por enemyHp × hpMult da fase) e o adiciona ao estado. */
/** Fator de tamanho de todos os inimigos em jogo (decisão 113: `rules.enemyScale`, lido sem tipo; ausente = 1). */
export function enemyScale(data: GameData): number {
  const v = (data.rules as { enemyScale?: unknown }).enemyScale;
  return typeof v === 'number' && v > 0 ? v : 1;
}

/** Raio em jogo (sprite e área de acerto): `radius` do JSON × `enemyScale`. */
export function enemyRadius(def: EnemyDef, data: GameData): number {
  return def.radius * enemyScale(data);
}

export function addEnemy(state: RunState, data: GameData, typeId: string, x: number, y: number, wave = state.wave): EnemyState {
  const def = data.enemies[typeId];
  if (!def) throw new Error(`Inimigo desconhecido: ${typeId}`);
  const hp = stageEnemyHp(typeId, wave, data, state.hpMult ?? 1);
  const en: EnemyState = {
    id: state.nextEnemyId++,
    typeId,
    def,
    x,
    y,
    r: enemyRadius(def, data),
    hp,
    maxHp: hp,
    shocked: false,
    shockLeft: 0,
    burning: false,
    burnLeft: 0,
    shootCd: def.shoot?.cooldown ?? 0,
    summonCd: def.summon?.cooldown ?? 0,
    burrowed: false,
    telegraph: 0,
    dead: false,
    killBounces: -1,
  };
  if (def.shieldArc) en.frontShield = { minNormalY: def.shieldArc.minNormalY };
  state.enemies.push(en);
  return en;
}

/** Ouro final: round(ouro × multiplicador) + bônus de vitória fixo (decisão 17). */
export function finalGold(state: RunState, data: GameData): number {
  const bonus = state.phase === 'won' ? data.rules.victoryGoldBonus : 0;
  return Math.round(state.gold * state.goldMult) + bonus;
}
