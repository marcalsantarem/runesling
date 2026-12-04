/**
 * Tipos e validação dos dados de jogo (GDD §7.3). Fonte do contrato com AG01.
 * Coordenadas no mundo lógico 360×520.
 */
import enemiesJson from './enemies.json';
import perksJson from './perks.json';
import talentsJson from './talents.json';
import arenasJson from './arenas.json';
import chaptersJson from './chapters.json';
import stagesJson from './stages.json';
import rulesJson from './rules.json';
import itemsJson from './items.json';
import autoplayJson from './autoplay.json';

// ---------- Inimigos (GDD §3.3) ----------
export type EnemyBehavior =
  | 'front_shield'
  | 'shooter'
  | 'explodes'
  | 'splits'
  | 'heals'
  | 'summoner'
  | 'holds_range'
  | 'ring_summon'
  | 'spore_cloud'
  | 'zigzag'
  | 'burrow'
  | 'charge'
  | 'pack_howl';
export const ENEMY_BEHAVIORS: readonly EnemyBehavior[] = [
  'front_shield',
  'shooter',
  'explodes',
  'splits',
  'heals',
  'summoner',
  'holds_range',
  'ring_summon',
  'spore_cloud',
  'zigzag',
  'burrow',
  'charge',
  'pack_howl',
];

export interface EnemyDef {
  readonly id: string;
  readonly name: string;
  readonly spriteKey: string;
  readonly radius: number;
  readonly hpMult: number;
  readonly gold: number;
  /** Avanço por turno (px). */
  readonly advancePx: number;
  /** Dano na barreira ao tocá-la. */
  readonly barrierDmg: number;
  readonly isBoss?: boolean;
  /** Chefes não somem ao tocar a barreira: recuam isto (px). */
  readonly barrierRecoilPx?: number;
  readonly behaviors: readonly EnemyBehavior[];
  /**
   * Resistência a dano de área (T-152, decisão 125): fração 0–1 ignorada do dano de explosões, cadeia, choque,
   * golem/nuvem e supernova. Não vale para o acerto direto do orbe nem para a queimadura. Ausente = 0.
   */
  readonly aoeResist?: number;
  /** front_shield: bloqueia impacto com normal (inimigo→orbe) n_y > minNormalY. */
  readonly shieldArc?: { readonly minNormalY: number };
  /**
   * shooter: a cada `cooldown` turnos causa `damage` na barreira.
   * `intervalSec` (opcional, T-127/T-128): intervalo próprio do tiro em s no tempo real; sem ele vale o ciclo `timers.shooterSec`.
   */
  readonly shoot?: { readonly cooldown: number; readonly damage: number; readonly intervalSec?: number };
  /** holds_range (T-127, comportamento na T-128): para de avançar a `barrierGapPx` acima da barreira. */
  readonly holdRange?: { readonly barrierGapPx: number };
  /**
   * ring_summon (T-127, comportamento na T-128): a cada `intervalSec` s brotam `count` `spawnId` em anel de raio
   * `radiusPx` à volta do inimigo, se a arena tiver menos de `maxArenaCount`.
   */
  readonly ringSummon?: {
    readonly intervalSec: number;
    readonly spawnId: string;
    readonly count: number;
    readonly radiusPx: number;
    readonly maxArenaCount: number;
  };
  /**
   * spore_cloud (T-127, comportamento na T-128): uma vez por limiar, quando HP ≤ maxHp × atHpRatios[i], nuvem de
   * esporos que fere os inimigos em `radiusPx` com atkRatio × ATK (como `explode`; detona os `mushroom` em cadeia).
   */
  readonly sporeCloud?: { readonly atHpRatios: readonly number[]; readonly radiusPx: number; readonly atkRatio: number };
  /** zigzag (T-165, Cap. 2): oscila na horizontal enquanto desce. Campos ausentes: `ENEMY_BEHAVIOR_DEFAULTS.zigzag`. */
  readonly zigzag?: { readonly amplitudePx?: number; readonly periodSec?: number };
  /**
   * burrow (T-165): a cada `intervalSec` s na superfície fica `durationSec` s enterrado (sem dano nem colisão, oculto)
   * e reaparece `forwardPx` mais perto da barreira. Campos ausentes: `ENEMY_BEHAVIOR_DEFAULTS.burrow`.
   */
  readonly burrow?: { readonly intervalSec?: number; readonly durationSec?: number; readonly forwardPx?: number };
  /**
   * charge (T-165): a cada `intervalSec` s para, telegrafa `telegraphSec` s e investe `distancePx` para a frente a
   * `speedPxSec`. Campos ausentes: `ENEMY_BEHAVIOR_DEFAULTS.charge`.
   */
  readonly charge?: {
    readonly intervalSec?: number;
    readonly telegraphSec?: number;
    readonly distancePx?: number;
    readonly speedPxSec?: number;
  };
  /**
   * pack_howl (T-165): a cada `intervalSec` s uiva, chama `count` `spawnId` à volta (se a arena tiver menos de
   * `maxArenaCount`) e dá +`speedBonus` (fração) de velocidade a todos os `spawnId` por `durationSec` s.
   * Campos ausentes: `ENEMY_BEHAVIOR_DEFAULTS.packHowl`.
   */
  readonly packHowl?: {
    readonly intervalSec?: number;
    readonly spawnId?: string;
    readonly count?: number;
    readonly speedBonus?: number;
    readonly durationSec?: number;
    readonly maxArenaCount?: number;
  };
  /** explodes: ao morrer, dano atkRatio×ATK em radiusPx (+raio do alvo). */
  readonly explode?: { readonly radiusPx: number; readonly atkRatio: number };
  /** splits: gera um `spawnId` por offset X; x preso a [edgeMarginPx, largura-edgeMarginPx]. */
  readonly split?: { readonly spawnId: string; readonly offsetsXPx: readonly number[]; readonly edgeMarginPx: number };
  /** heals: no fim do turno cura max(minHeal, round(maxHp×maxHpRatio)) de `targets` aliado(s) ferido(s). */
  readonly heal?: { readonly maxHpRatio: number; readonly rangePx: number; readonly targets: number; readonly minHeal: number };
  /** summoner: a cada `cooldown` turnos invoca `spawnId` em x±offsetXPx, y+offsetYPx, se arena < maxArenaCount. */
  readonly summon?: {
    readonly cooldown: number;
    readonly spawnId: string;
    readonly maxArenaCount: number;
    readonly offsetXPx: number;
    readonly offsetYPx: number;
  };
}

/** Valores padrão dos comportamentos do Cap. 2 (T-165) quando o inimigo não os traz no JSON. */
export const ENEMY_BEHAVIOR_DEFAULTS = {
  zigzag: { amplitudePx: 40, periodSec: 1.8 },
  burrow: { intervalSec: 3, durationSec: 1.2, forwardPx: 60 },
  charge: { intervalSec: 5, telegraphSec: 0.6, distancePx: 70, speedPxSec: 260 },
  packHowl: { intervalSec: 9, spawnId: 'wolf', count: 2, speedBonus: 0.5, durationSec: 3, maxArenaCount: 14 },
} as const;

// ---------- Perks (GDD §4) ----------
export type Synergy = 'lightning' | 'fire' | 'spectral' | 'core';
export const SYNERGIES: readonly Synergy[] = ['lightning', 'fire', 'spectral', 'core'];
export type PerkTrigger =
  | 'onEnemyHit'
  | 'onBumperHit'
  | 'onDamageCalc'
  | 'onAcquire'
  | 'onTurnEnd'
  | 'onKill'
  | 'onLaunch'
  | 'onCeilingHit';
export const PERK_TRIGGERS: readonly PerkTrigger[] = [
  'onEnemyHit', 'onBumperHit', 'onDamageCalc', 'onAcquire', 'onTurnEnd', 'onKill', 'onLaunch', 'onCeilingHit',
];
export type StatusId = 'shocked' | 'burning';

/** Parâmetros por perk (tipados por id). */
export interface PerkParamsById {
  chain_lightning: { chance: number; damageRatio: number; rangePx: number; applyStatus: StatusId };
  bumper_shock: { radiusPx: number; damageRatio: number; applyStatus: StatusId };
  static_crit: { damageMult: number; requiresStatus: StatusId };
  storm_orb: { orbBonus: number; chainChanceBonus: number };
  fire_splash: { damageRatio: number; radiusPx: number; radiusPxWithMoltenCore: number };
  ignite: { damageRatio: number; applyStatus: StatusId };
  supernova: { radiusPx: number; damageRatio: number };
  molten_core: { atkBonus: number; fireRadiusMult: number };
  ghost_ball: { orbIndex: number; hitCooldownFrames: number };
  ricochet_crit: { damageMult: number };
  wall_clone: { clonesPerOrb: number; cloneRadius: number; cloneVxMult: number; cloneOffsetYPx: number };
  arcane_sight: { previewBounces: number; critChanceBonus: number };
  extra_orb: { orbBonus: number };
  power_surge: { atkBonus: number };
  bastion_heal: { healHp: number; maxHpBonus: number };
  /** Decisão 86: fração de recarga reduzida por vez (multiplica `cooldownMult` por 1 − cdr). */
  arcane_flow: { cdr: number };
}
export type PerkId = keyof PerkParamsById;
export const PERK_IDS: readonly PerkId[] = [
  'chain_lightning', 'bumper_shock', 'static_crit', 'storm_orb',
  'fire_splash', 'ignite', 'supernova', 'molten_core',
  'ghost_ball', 'ricochet_crit', 'wall_clone', 'arcane_sight',
  'extra_orb', 'power_surge', 'bastion_heal', 'arcane_flow',
];

export interface PerkDef<K extends PerkId = PerkId> {
  readonly id: K;
  readonly name: string;
  readonly desc: string;
  readonly synergy: Synergy;
  readonly rarity?: 'common' | 'rare' | 'epic';
  readonly iconKey: string;
  readonly repeatable: boolean;
  /** Peso relativo no sorteio do Draft (padrão 1). Runas de área têm peso menor (decisão 125). */
  readonly draftWeight?: number;
  readonly trigger: PerkTrigger;
  readonly params: Readonly<PerkParamsById[K]>;
}
export type PerkTable = { readonly [K in PerkId]: PerkDef<K> };

// ---------- Talentos (GDD §5.1) ----------
/** `cdr`: fração de redução da recarga do disparo (decisão 82); entra em `cooldownMult` por produto, não soma (ver `match/loadout.ts`). */
export type TalentStat = 'atk' | 'maxHp' | 'orbs' | 'critChance' | 'goldMult' | 'cdr';
export interface TalentDef {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly iconKey: string;
  readonly maxLevel: number;
  readonly baseCost: number;
  readonly costStep: number;
  readonly effect: { readonly stat: TalentStat; readonly perLevel: number };
}

// ---------- Itens (GDD §5.2; decisões 62–69) ----------
export type ItemSlot = 'staff' | 'orb' | 'ring' | 'amulet' | 'cloak' | 'boots';
export const ITEM_SLOTS: readonly ItemSlot[] = ['staff', 'orb', 'ring', 'amulet', 'cloak', 'boots'];
export type ItemSchool = Exclude<Synergy, 'core'>;
export const ITEM_SCHOOLS: readonly ItemSchool[] = ['lightning', 'fire', 'spectral'];
/** Decisão 62. Épico e Lendário só por fusão (decisão 65). */
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const ITEM_RARITIES: readonly ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
/** Raridades com número próprio; Épico e Lendário usam o número do Raro (decisão 66). */
export type ItemValueRarity = 'common' | 'uncommon' | 'rare';
export type DropSource = 'miniboss' | 'boss' | 'chest';
/**
 * Stat do espaço. atk/maxHp/critChance/goldMult somam como os talentos.
 * schoolDamage: +fração no dano dos efeitos das runas da escola do item.
 * shotBlockChance: chance de anular um tiro de atirador na barreira.
 * cdr: fração de redução da recarga do disparo (Botas; decisão 86).
 */
export type ItemStat = 'atk' | 'maxHp' | 'critChance' | 'goldMult' | 'schoolDamage' | 'shotBlockChance' | 'cdr';
export const ITEM_STATS: readonly ItemStat[] = ['atk', 'maxHp', 'critChance', 'goldMult', 'schoolDamage', 'shotBlockChance', 'cdr'];

export interface ItemLegendaryDef {
  /** Efeito único; a lógica é do AG01 (T-077 lista os ids). */
  readonly effectId: string;
  readonly trigger: PerkTrigger;
  readonly desc: string;
  readonly params: { readonly [k: string]: number | string };
}
export interface ItemDef {
  readonly id: string;
  /** Nome base (Comum a Épico); narrativa §12. */
  readonly name: string;
  /** Nome no Lendário ("<Espaço> de <Mestre>"); narrativa §12. */
  readonly legendaryName: string;
  readonly slot: ItemSlot;
  readonly school: ItemSchool;
  readonly iconKey: string;
  readonly stat: ItemStat;
  /**
   * Número por raridade. `epic`/`legendary` são opcionais: sem eles, valem o do Raro (decisão 66);
   * com eles, crescem por raridade (Botas de CDR, decisão 86).
   */
  readonly values: { readonly [R in ItemValueRarity]: number } & { readonly epic?: number; readonly legendary?: number };
  /** Runa da escola ativa desde o início da run (Épico e Lendário). */
  readonly epicRune: PerkId;
  /** Efeito do Lendário (soma ao número e à runa do Épico). */
  readonly legendary: ItemLegendaryDef;
}
export interface ItemRulesDef {
  readonly slots: readonly ItemSlot[];
  readonly rarities: readonly { readonly id: ItemRarity; readonly color: string }[];
  readonly fuseCount: number;
  /** Chance de cada raridade por fonte (soma 1). Decisão 65. */
  readonly dropOdds: { readonly [S in DropSource]: { readonly [R in ItemValueRarity]: number } };
  /** Chefe: base itens + extra com extraChance (decisão 63: 1–2). */
  readonly bossDrops: { readonly base: number; readonly extra: number; readonly extraChance: number };
  readonly chest: { readonly priceGold: number };
}
export interface ItemsData {
  readonly rules: ItemRulesDef;
  readonly items: { readonly [id: string]: ItemDef };
}

// ---------- Arena ----------
export interface Point { readonly x: number; readonly y: number }
export interface Circle { readonly x: number; readonly y: number; readonly r: number }
/** AABB com (x, y) no canto superior esquerdo. */
export interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** Trajeto do bumper que se move (T-171): base + amplitude·sen(2π(t/periodSec + phase)), t = relógio da física. */
export interface BumperMoveDef {
  readonly axis: 'x' | 'y';
  readonly amplitude: number;
  readonly periodSec: number;
  /** Fração do período (0–1); omitido = 0. */
  readonly phase?: number;
}
export interface BumperDef extends Circle { readonly move?: BumperMoveDef }
/** Trecho especial de parede lateral (T-171): faixa [from, to] em y. Ver `WallSegment` em src/match/physicsTypes.ts. */
export type WallSegmentDef =
  | { readonly kind: 'bumper'; readonly side: 'left' | 'right'; readonly from: number; readonly to: number }
  | {
      readonly kind: 'multiply';
      readonly side: 'left' | 'right';
      readonly from: number;
      readonly to: number;
      /** Clones por toque (1 toque por orbe principal). */
      readonly count: number;
      /** Teto de clones gerados pelo trecho por tiro. */
      readonly maxPerShot: number;
    }
  | {
      readonly kind: 'boost';
      readonly side: 'left' | 'right';
      readonly from: number;
      readonly to: number;
      /** Velocidade × factor no quique (> 1). */
      readonly factor: number;
      /** Teto de velocidade; ≤ orbRadius × subSteps (anti-túnel). */
      readonly maxSpeed: number;
    };
export const WALL_SEGMENT_KINDS: readonly WallSegmentDef['kind'][] = ['bumper', 'multiply', 'boost'];
/** Caixote quebrável (T-172): bloqueia como pilar (AABB, canto superior esquerdo) até levar `hits` golpes de orbe. */
export interface CrateDef extends Rect {
  /** Golpes de orbe para quebrar (inteiro ≥ 1). */
  readonly hits: number;
  /** 'wave' = volta inteiro a cada nova onda; 'never' (padrão) = fica quebrado até o fim da fase. */
  readonly respawn?: 'wave' | 'never';
}
/**
 * Obstáculo do cenário (T-172); `kind` escolhe a arte do capítulo (ex.: 'log', 'rock', 'bush').
 * - circle: círculo sólido; com `brake` (0–1) não quica, só freia (velocidade × brake por ciclo dentro dele).
 * - capsule: segmento (x1,y1)–(x2,y2) com raio r (tronco).
 * - box: retângulo de centro (x, y), w × h, girado `angleDeg` graus (sentido horário na tela).
 */
export type ObstacleDef =
  | { readonly kind: string; readonly shape: 'circle'; readonly x: number; readonly y: number; readonly r: number; readonly brake?: number }
  | { readonly kind: string; readonly shape: 'capsule'; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly r: number }
  | { readonly kind: string; readonly shape: 'box'; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly angleDeg: number };
export const OBSTACLE_SHAPES: readonly ObstacleDef['shape'][] = ['circle', 'capsule', 'box'];
/** Par de portais (T-172): o orbe que entra em um sai pelo outro com a mesma direção; recarga por orbe. */
export interface PortalDef {
  readonly a: Circle;
  readonly b: Circle;
  /** Recarga do orbe após teleportar (s), para não ficar em laço. */
  readonly cooldownSec: number;
}
export interface ArenaDef {
  readonly id: string;
  readonly launch: Point;
  readonly barrierY: number;
  readonly bumpers: readonly BumperDef[];
  readonly pillars: readonly Rect[];
  readonly rings: readonly Circle[];
  /** Trechos especiais das paredes laterais (T-171); omitido = paredes comuns. */
  readonly walls?: readonly WallSegmentDef[];
  /** Caixotes quebráveis (T-172); omitido = nenhum. */
  readonly crates?: readonly CrateDef[];
  /** Obstáculos do cenário (T-172); omitido = nenhum. */
  readonly obstacles?: readonly ObstacleDef[];
  /** Pares de portais (T-172); omitido = nenhum. */
  readonly portals?: readonly PortalDef[];
}

// ---------- Fases e capítulos (GDD §3.1, §7.3; decisões 92, 93, 96, 97) ----------
/** Tipo de fase: avulsa de treino, fase de capítulo ou extra fora de capítulo (Cripta, decisão 96). */
export type StageKind = 'training' | 'chapter' | 'extra';
export const STAGE_KINDS: readonly StageKind[] = ['training', 'chapter', 'extra'];
/** Valores aceitos em `StageDef.itemDrops` (decisão 106). */
export const ITEM_DROP_COUNTS: readonly number[] = [0, 1];

/** Tempos da fase no tempo real (substituem os de `realtime.json`). null = sem miniboss/chefe (decisão 95). */
export interface StageTiming {
  readonly durationSec: number;
  readonly minibossAtSec: number | null;
  readonly bossAtSec: number | null;
}

/** Intervalo entre nascimentos: de startIntervalSec a endIntervalSec, linear em rampSec; o 1º em firstSpawnSec. */
export interface StageSpawn {
  readonly firstSpawnSec: number;
  readonly startIntervalSec: number;
  readonly endIntervalSec: number;
  readonly rampSec: number;
}

/** Conteúdo de uma run (o que antes era o "capítulo"; decisão 92). */
export interface StageContentDef {
  readonly id: string;
  readonly name: string;
  readonly theme: { readonly floorTile: string; readonly torchColor: string; readonly ambientDustColor: string };
  readonly arenaId: string;
  readonly totalWaves: number;
  readonly draftWaves: readonly number[];
  readonly draftChoices: number;
  readonly perkPool: readonly string[];
  /** Chave = número da onda (string). */
  readonly fixedSpawns: { readonly [wave: string]: readonly string[] };
  readonly poolByWave: readonly { readonly fromWave: number; readonly weights: { readonly [enemyId: string]: number } }[];
  /** Inimigos do pool por onda: base + min(maxExtra, floor(w / wavesPerExtra)), salvo override. */
  readonly waveSize: {
    readonly base: number;
    readonly wavesPerExtra: number;
    readonly maxExtra: number;
    readonly overrides: { readonly [wave: string]: number };
  };
  readonly spawnLayout: {
    readonly minX: number;
    readonly maxX: number;
    readonly minGapPx: number;
    readonly normalY: readonly [number, number];
    readonly fixedWaveY: readonly [number, number];
    readonly fixedSpawnPos: { readonly [enemyId: string]: Point };
  };
}

/** Fase = uma run. Liberação em sequência por `unlockAfter` (decisão 97). */
export interface StageDef extends StageContentDef {
  readonly kind: StageKind;
  /** Capítulo a que pertence (null = avulsa/extra). */
  readonly chapterId: string | null;
  /** Fase que, vencida, libera esta (null = liberada desde o início). */
  readonly unlockAfter: string | null;
  /** Ouro pago só na 1ª vitória (decisão 97). */
  readonly firstWinGold: number;
  readonly timing: StageTiming;
  /** Multiplicador de HP dos inimigos da fase: HP = max(minHp, round(HP_base(w)·M_k·hpMult)). Ausente = 1 (T-106). */
  readonly hpMult?: number;
  /** Ritmo de nascimento da fase (substitui `realtime.json` `spawn`). Ausente = o de `realtime.json` (T-106). */
  readonly spawn?: StageSpawn;
  /**
   * Itens no drop da vitória (decisão 106): 0 = sem item; 1 = exatamente 1 item.
   * Ausente = regra padrão (com chefe 1–2, sem chefe 1; decisão 105).
   */
  readonly itemDrops?: number;
  /** Números provisórios, a definir na task indicada (ex.: "T-106"). */
  readonly placeholder?: string;
}

/** Capítulo = grupo ordenado de fases (decisão 92). */
export interface CampaignChapterDef {
  readonly id: string;
  /** Número exibido ("Capítulo 1"); 0 = Campo de treino (decisão 106). */
  readonly number: number;
  readonly name: string;
  readonly stageIds: readonly string[];
}

/**
 * @deprecated Formato antigo do "capítulo" (= conteúdo de uma fase). Use `StageDef`/`StageContentDef`.
 * Mantido enquanto `src/match/` e `src/ui/` não migram (contrato M10 de fases).
 */
export type ChapterDef = StageContentDef;

/** Id da fase que o jogo abre hoje pelo alias `chapters.chapter_1` (decisão 96). */
export const LEGACY_CHAPTER_ID = 'chapter_1';
export const LEGACY_STAGE_ID = 'crypt_obsidian';

// ---------- Regras globais da run ----------
export interface RulesDef {
  readonly world: { readonly width: number; readonly height: number };
  /** GDD §3.2: HP_base(w) = base + linear·w + powCoef·w^powExp; HP = max(minHp, round(HP_base·M_k)). */
  readonly hpFormula: { readonly base: number; readonly linear: number; readonly powCoef: number; readonly powExp: number; readonly minHp: number };
  /** GDD §4.5. */
  readonly damage: { readonly minDamage: number; readonly ricochetMult: number; readonly tempCloneMult: number; readonly critMult: number; readonly shockMult: number };
  /** GDD §2.2. */
  readonly launch: {
    readonly minAngleRad: number;
    readonly cancelPullPx: number;
    readonly v0Base: number;
    readonly v0Bonus: number;
    readonly pullForMaxPx: number;
    readonly multishotSpreadRad: number;
  };
  /** GDD §2.3 e §3.4. */
  readonly physics: {
    readonly subSteps: number;
    readonly dampingEarly: number;
    readonly dampingLate: number;
    readonly dampingSwitchTicks: number;
    readonly antiLoop: { readonly maxAbsVy: number; readonly minAbsVx: number; readonly nudge: number };
    readonly orbRadius: number;
    readonly wallRestitution: number;
    readonly ceilingRestitution: number;
    readonly floorRestitution: number;
    readonly stopSpeed: number;
    readonly bumper: { readonly speedMult: number; readonly minSpeed: number; readonly maxSpeed: number };
    readonly ring: { readonly clonesPerOrb: number; readonly cloneAngleRad: number; readonly cloneRadius: number };
  };
  /** Decisões 27 e 130: ciclos de física por frame para 1×, 2× e 4× (`speed` 1, 2, 4). */
  readonly speed: { readonly multipliers: readonly [number, number, number] };
  readonly maxActiveOrbs: number;
  readonly victoryGoldBonus: number;
  readonly runStart: { readonly hp: number; readonly atk: number; readonly orbs: number; readonly critChance: number; readonly goldMult: number };
}

export interface GameData {
  readonly enemies: { readonly [id: string]: EnemyDef };
  readonly perks: PerkTable;
  readonly talents: { readonly [id: string]: TalentDef };
  readonly arenas: { readonly [id: string]: ArenaDef };
  /** Fases (cada uma é uma run). */
  readonly stages: { readonly [id: string]: StageDef };
  /** Capítulos (grupos de fases), na ordem da campanha. */
  readonly campaignChapters: { readonly [id: string]: CampaignChapterDef };
  /** @deprecated Alias: `chapter_1` = fase `crypt_obsidian` com id "chapter_1". Some quando AG01/AG02 migrarem. */
  readonly chapters: { readonly [id: string]: ChapterDef };
  readonly rules: RulesDef;
  readonly items: ItemsData;
}

/** Dados crus importados (tipagem aplicada aqui; checagem em runtime por validateGameData). */
export function rawGameData(): GameData {
  const stages = stagesJson as unknown as GameData['stages'];
  const crypt = stages[LEGACY_STAGE_ID];
  return {
    enemies: enemiesJson as unknown as GameData['enemies'],
    perks: perksJson as unknown as PerkTable,
    talents: talentsJson as unknown as GameData['talents'],
    arenas: arenasJson as unknown as GameData['arenas'],
    stages,
    campaignChapters: chaptersJson as unknown as GameData['campaignChapters'],
    chapters: crypt ? { [LEGACY_CHAPTER_ID]: { ...crypt, id: LEGACY_CHAPTER_ID } } : {},
    rules: rulesJson as unknown as RulesDef,
    items: itemsJson as unknown as ItemsData,
  };
}

let cached: GameData | null = null;

/** Carrega e valida os JSON. Lança Error com a lista de problemas se inválidos. */
export function loadGameData(): GameData {
  if (cached) return cached;
  const data = rawGameData();
  const errors = validateGameData(data);
  if (errors.length > 0) throw new Error(`Dados de jogo inválidos:\n- ${errors.join('\n- ')}`);
  cached = data;
  return data;
}

const isPosNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Confere formato e referências cruzadas. Retorna lista de erros (vazia = válido). */
export function validateGameData(data: GameData): string[] {
  const errs: string[] = [];
  const enemyIds = new Set(Object.keys(data.enemies));
  const W = data.rules.world.width;
  const H = data.rules.world.height;

  // Inimigos
  for (const [key, e] of Object.entries(data.enemies)) {
    const p = `enemies.${key}`;
    if (e.id !== key) errs.push(`${p}: id "${e.id}" difere da chave`);
    for (const f of ['radius', 'hpMult', 'gold', 'advancePx', 'barrierDmg'] as const) {
      if (!isPosNum(e[f])) errs.push(`${p}.${f} deve ser número > 0`);
    }
    if (!Array.isArray(e.behaviors)) {
      errs.push(`${p}.behaviors deve ser lista`);
      continue;
    }
    for (const b of e.behaviors) {
      if (!ENEMY_BEHAVIORS.includes(b)) errs.push(`${p}: behavior desconhecido "${b}"`);
    }
    const has = (b: EnemyBehavior) => e.behaviors.includes(b);
    if (has('front_shield') && !isNum(e.shieldArc?.minNormalY)) errs.push(`${p}: front_shield sem shieldArc.minNormalY`);
    if (has('shooter') && !(isPosNum(e.shoot?.cooldown) && isPosNum(e.shoot?.damage))) errs.push(`${p}: shooter sem shoot`);
    if (has('explodes') && !(isPosNum(e.explode?.radiusPx) && isPosNum(e.explode?.atkRatio))) errs.push(`${p}: explodes sem explode`);
    if (has('heals') && !(isPosNum(e.heal?.maxHpRatio) && isPosNum(e.heal?.rangePx))) errs.push(`${p}: heals sem heal`);
    if (has('splits')) {
      if (!e.split) errs.push(`${p}: splits sem split`);
      else if (!enemyIds.has(e.split.spawnId)) errs.push(`${p}.split.spawnId "${e.split.spawnId}" inexistente`);
    }
    if (has('summoner')) {
      if (!e.summon) errs.push(`${p}: summoner sem summon`);
      else if (!enemyIds.has(e.summon.spawnId)) errs.push(`${p}.summon.spawnId "${e.summon.spawnId}" inexistente`);
    }
    if (e.shoot?.intervalSec !== undefined && !isPosNum(e.shoot.intervalSec)) errs.push(`${p}.shoot.intervalSec deve ser número > 0`);
    if (has('holds_range') && !isPosNum(e.holdRange?.barrierGapPx)) errs.push(`${p}: holds_range sem holdRange`);
    if (has('ring_summon')) {
      const r = e.ringSummon;
      if (!r) errs.push(`${p}: ring_summon sem ringSummon`);
      else {
        if (!enemyIds.has(r.spawnId)) errs.push(`${p}.ringSummon.spawnId "${r.spawnId}" inexistente`);
        if (![r.intervalSec, r.radiusPx].every(isPosNum) || ![r.count, r.maxArenaCount].every((n) => Number.isInteger(n) && n > 0)) {
          errs.push(`${p}.ringSummon inválido`);
        }
      }
    }
    if (has('spore_cloud')) {
      const c = e.sporeCloud;
      const ratiosOk = Array.isArray(c?.atHpRatios) && c.atHpRatios.length > 0 && c.atHpRatios.every((x) => isNum(x) && x > 0 && x < 1);
      if (!c || !ratiosOk || !isPosNum(c.radiusPx) || !isPosNum(c.atkRatio)) errs.push(`${p}: spore_cloud sem sporeCloud válido`);
    }
    const optPos = (block: string, o: object | undefined): void => {
      for (const [k, v] of Object.entries(o ?? {})) if (typeof v !== 'string' && !isPosNum(v)) errs.push(`${p}.${block}.${k} deve ser número > 0`);
    };
    optPos('zigzag', e.zigzag);
    optPos('burrow', e.burrow);
    optPos('charge', e.charge);
    optPos('packHowl', e.packHowl);
    if (has('pack_howl')) {
      const h = e.packHowl;
      const sid = h?.spawnId ?? ENEMY_BEHAVIOR_DEFAULTS.packHowl.spawnId;
      if (!enemyIds.has(sid)) errs.push(`${p}.packHowl.spawnId "${sid}" inexistente`);
      if ([h?.count, h?.maxArenaCount].some((n) => n !== undefined && !Number.isInteger(n))) errs.push(`${p}.packHowl inválido`);
    }
    if (e.isBoss && !isPosNum(e.barrierRecoilPx)) errs.push(`${p}: chefe sem barrierRecoilPx`);
  }

  // Perks
  const perkKeys = Object.keys(data.perks);
  for (const id of PERK_IDS) if (!perkKeys.includes(id)) errs.push(`perks: falta "${id}"`);
  for (const [key, perk] of Object.entries(data.perks) as [string, PerkDef][]) {
    const p = `perks.${key}`;
    if (!(PERK_IDS as readonly string[]).includes(key)) errs.push(`${p}: id fora de PERK_IDS`);
    if (perk.id !== key) errs.push(`${p}: id "${perk.id}" difere da chave`);
    if (!SYNERGIES.includes(perk.synergy)) errs.push(`${p}: sinergia inválida "${perk.synergy}"`);
    if (!PERK_TRIGGERS.includes(perk.trigger)) errs.push(`${p}: gatilho inválido "${perk.trigger}"`);
    if (typeof perk.repeatable !== 'boolean') errs.push(`${p}.repeatable deve ser boolean`);
    if (perk.draftWeight !== undefined && !isPosNum(perk.draftWeight)) errs.push(`${p}.draftWeight deve ser > 0`);
    if (!perk.name || !perk.desc) errs.push(`${p}: name/desc vazios`);
    if (key === 'arcane_flow' && !(isPosNum((perk.params as { cdr?: number }).cdr) && (perk.params as { cdr: number }).cdr < 1)) {
      errs.push(`${p}.params.cdr deve estar em (0, 1)`);
    }
    for (const [k, v] of Object.entries(perk.params ?? {})) {
      if (typeof v === 'number' ? !Number.isFinite(v) : typeof v !== 'string') errs.push(`${p}.params.${k} inválido`);
    }
  }

  // Talentos
  for (const [key, t] of Object.entries(data.talents)) {
    const p = `talents.${key}`;
    if (t.id !== key) errs.push(`${p}: id "${t.id}" difere da chave`);
    if (!Number.isInteger(t.maxLevel) || t.maxLevel < 1) errs.push(`${p}.maxLevel inválido`);
    if (!isPosNum(t.baseCost) || !(isNum(t.costStep) && t.costStep >= 0)) errs.push(`${p}: custos inválidos`);
    if (!isPosNum(t.effect?.perLevel)) errs.push(`${p}.effect.perLevel inválido`);
    else if (t.effect.stat === 'cdr' && t.effect.perLevel * t.maxLevel >= 1) errs.push(`${p}: cdr total deve ser < 1`);
  }

  // Arenas
  const inWorld = (x: number, y: number) => x >= 0 && x <= W && y >= 0 && y <= H;
  for (const [key, a] of Object.entries(data.arenas)) {
    const p = `arenas.${key}`;
    if (a.id !== key) errs.push(`${p}: id "${a.id}" difere da chave`);
    if (!inWorld(a.launch.x, a.launch.y)) errs.push(`${p}.launch fora do mundo`);
    if (!(a.barrierY > 0 && a.barrierY < a.launch.y)) errs.push(`${p}.barrierY deve ficar acima do launch`);
    for (const c of [...a.bumpers, ...a.rings]) if (!inWorld(c.x, c.y) || !isPosNum(c.r)) errs.push(`${p}: círculo inválido`);
    for (const r of a.pillars) {
      if (!isPosNum(r.w) || !isPosNum(r.h) || !inWorld(r.x, r.y) || !inWorld(r.x + r.w, r.y + r.h)) errs.push(`${p}: pilar inválido`);
    }
    for (const b of a.bumpers) {
      const m = b.move;
      if (!m) continue;
      const ph = m.phase ?? 0;
      const okAxis = m.axis === 'x' || m.axis === 'y';
      if (!okAxis || !isPosNum(m.amplitude) || !isPosNum(m.periodSec) || !(isNum(ph) && ph >= 0 && ph < 1)) {
        errs.push(`${p}: bumper.move inválido`);
        continue;
      }
      const lo = m.axis === 'x' ? inWorld(b.x - m.amplitude, b.y) : inWorld(b.x, b.y - m.amplitude);
      const hi = m.axis === 'x' ? inWorld(b.x + m.amplitude, b.y) : inWorld(b.x, b.y + m.amplitude);
      if (!lo || !hi) errs.push(`${p}: bumper.move sai do mundo`);
    }
    const boostMax = data.rules.physics.orbRadius * data.rules.physics.subSteps;
    for (const w of a.walls ?? []) {
      if (!WALL_SEGMENT_KINDS.includes(w.kind) || (w.side !== 'left' && w.side !== 'right')) {
        errs.push(`${p}.walls: tipo/lado inválido`);
        continue;
      }
      if (!(isNum(w.from) && isNum(w.to) && w.from >= 0 && w.from < w.to && w.to <= H)) errs.push(`${p}.walls: trecho inválido`);
      if (w.kind === 'multiply' && ![w.count, w.maxPerShot].every((n) => Number.isInteger(n) && n > 0)) {
        errs.push(`${p}.walls: count/maxPerShot inválidos`);
      }
      if (w.kind === 'boost' && !(isNum(w.factor) && w.factor > 1 && isPosNum(w.maxSpeed) && w.maxSpeed <= boostMax)) {
        errs.push(`${p}.walls: factor/maxSpeed inválidos (maxSpeed ≤ ${boostMax})`);
      }
    }
    for (const c of a.crates ?? []) {
      const okRect = isPosNum(c.w) && isPosNum(c.h) && inWorld(c.x, c.y) && inWorld(c.x + c.w, c.y + c.h);
      const okRespawn = c.respawn === undefined || c.respawn === 'wave' || c.respawn === 'never';
      if (!okRect || !Number.isInteger(c.hits) || c.hits < 1 || !okRespawn) errs.push(`${p}.crates: caixote inválido`);
    }
    for (const o of a.obstacles ?? []) {
      if (!OBSTACLE_SHAPES.includes(o.shape) || typeof o.kind !== 'string' || o.kind.length === 0) {
        errs.push(`${p}.obstacles: kind/shape inválidos`);
        continue;
      }
      let ok: boolean;
      if (o.shape === 'circle') ok = inWorld(o.x, o.y) && isPosNum(o.r) && (o.brake === undefined || (isNum(o.brake) && o.brake > 0 && o.brake < 1));
      else if (o.shape === 'capsule') ok = inWorld(o.x1, o.y1) && inWorld(o.x2, o.y2) && isPosNum(o.r);
      else ok = inWorld(o.x, o.y) && isPosNum(o.w) && isPosNum(o.h) && isNum(o.angleDeg);
      if (!ok) errs.push(`${p}.obstacles: forma inválida (${o.kind})`);
    }
    for (const pt of a.portals ?? []) {
      const okEnds = [pt.a, pt.b].every((c) => c && inWorld(c.x, c.y) && isPosNum(c.r));
      if (!okEnds || !isPosNum(pt.cooldownSec)) errs.push(`${p}.portals: portal inválido`);
      else if (Math.hypot(pt.a.x - pt.b.x, pt.a.y - pt.b.y) < pt.a.r + pt.b.r) errs.push(`${p}.portals: pontas sobrepostas`);
    }
  }

  // Fases (e o alias antigo `chapters`)
  errs.push(...validateStages(data));
  const contents: [string, StageContentDef][] = [
    ...Object.entries(data.stages ?? {}).map(([k, c]) => [`stages.${k}`, c] as [string, StageContentDef]),
    ...Object.entries(data.chapters ?? {}).map(([k, c]) => [`chapters.${k}`, c] as [string, StageContentDef]),
  ];
  for (const [p, c] of contents) {
    const key = p.slice(p.indexOf('.') + 1);
    if (c.id !== key) errs.push(`${p}: id "${c.id}" difere da chave`);
    if (!data.arenas[c.arenaId]) errs.push(`${p}.arenaId "${c.arenaId}" inexistente`);
    const inRange = (w: number) => Number.isInteger(w) && w >= 1 && w <= c.totalWaves;
    for (const w of c.draftWaves) if (!inRange(w)) errs.push(`${p}.draftWaves: onda ${w} fora de 1..${c.totalWaves}`);
    for (const [w, ids] of Object.entries(c.fixedSpawns)) {
      if (!inRange(Number(w))) errs.push(`${p}.fixedSpawns: onda ${w} fora do intervalo`);
      for (const id of ids) if (!enemyIds.has(id)) errs.push(`${p}.fixedSpawns[${w}]: "${id}" inexistente`);
    }
    if (c.poolByWave.length === 0 || c.poolByWave[0]?.fromWave !== 1) errs.push(`${p}.poolByWave deve começar na onda 1`);
    let prev = 0;
    for (const entry of c.poolByWave) {
      if (entry.fromWave <= prev) errs.push(`${p}.poolByWave fora de ordem em ${entry.fromWave}`);
      prev = entry.fromWave;
      const ws = Object.entries(entry.weights);
      if (ws.length === 0) errs.push(`${p}.poolByWave[${entry.fromWave}] vazio`);
      for (const [id, wgt] of ws) {
        if (!enemyIds.has(id)) errs.push(`${p}.poolByWave[${entry.fromWave}]: "${id}" inexistente`);
        if (!isPosNum(wgt)) errs.push(`${p}.poolByWave[${entry.fromWave}].${id}: peso inválido`);
      }
    }
    for (const id of c.perkPool) if (!(id in data.perks)) errs.push(`${p}.perkPool: "${id}" inexistente`);
    for (const id of Object.keys(c.spawnLayout.fixedSpawnPos)) {
      if (!enemyIds.has(id)) errs.push(`${p}.spawnLayout.fixedSpawnPos: "${id}" inexistente`);
    }
    for (const w of Object.keys(c.waveSize.overrides)) if (!inRange(Number(w))) errs.push(`${p}.waveSize.overrides: onda ${w} inválida`);
  }

  // Itens
  errs.push(...validateItems(data));

  return errs;
}

/** Confere fases e capítulos: tipos, liberação em sequência sem ciclo, ouro da 1ª vitória e tempos. */
export function validateStages(data: GameData): string[] {
  const errs: string[] = [];
  const stages = data.stages ?? {};
  const chapters = data.campaignChapters ?? {};
  const inChapter = new Map<string, string>();
  const numbers = new Set<number>();
  for (const [key, ch] of Object.entries(chapters)) {
    const p = `campaignChapters.${key}`;
    if (ch.id !== key) errs.push(`${p}: id "${ch.id}" difere da chave`);
    if (!ch.name) errs.push(`${p}: name vazio`);
    if (!Number.isInteger(ch.number) || ch.number < 0 || numbers.has(ch.number)) errs.push(`${p}.number inválido ou repetido`);
    numbers.add(ch.number);
    if (!Array.isArray(ch.stageIds) || ch.stageIds.length === 0) errs.push(`${p}.stageIds vazio`);
    for (const id of ch.stageIds ?? []) {
      if (!stages[id]) errs.push(`${p}.stageIds: "${id}" inexistente`);
      else if (inChapter.has(id)) errs.push(`${p}.stageIds: "${id}" já está em ${inChapter.get(id)}`);
      inChapter.set(id, key);
    }
  }
  for (const [key, s] of Object.entries(stages)) {
    const p = `stages.${key}`;
    if (!STAGE_KINDS.includes(s.kind)) errs.push(`${p}.kind inválido "${s.kind}"`);
    if ((s.kind === 'chapter') !== (s.chapterId !== null)) errs.push(`${p}: só fase "chapter" tem chapterId`);
    if (s.chapterId !== null && inChapter.get(key) !== s.chapterId) errs.push(`${p}.chapterId "${s.chapterId}" não lista esta fase`);
    if (s.chapterId === null && inChapter.has(key)) errs.push(`${p}: listada em ${inChapter.get(key)} sem chapterId`);
    if (s.unlockAfter !== null && !stages[s.unlockAfter]) errs.push(`${p}.unlockAfter "${s.unlockAfter}" inexistente`);
    if (s.unlockAfter === key) errs.push(`${p}.unlockAfter aponta para si`);
    if (!isNonNegIntV(s.firstWinGold)) errs.push(`${p}.firstWinGold inválido`);
    const t = s.timing;
    if (!t || !isPosNum(t.durationSec)) errs.push(`${p}.timing.durationSec inválido`);
    else {
      for (const k of ['minibossAtSec', 'bossAtSec'] as const) {
        const v = t[k];
        if (v !== null && !(isPosNum(v) && v <= t.durationSec)) errs.push(`${p}.timing.${k} fora de (0, durationSec]`);
      }
    }
    if (s.itemDrops !== undefined && !ITEM_DROP_COUNTS.includes(s.itemDrops)) errs.push(`${p}.itemDrops deve ser 0 ou 1`);
    if (s.hpMult !== undefined && !isPosNum(s.hpMult)) errs.push(`${p}.hpMult deve ser número > 0`);
    if (s.spawn !== undefined) {
      const sp = s.spawn;
      if (!(isPosNum(sp.firstSpawnSec) && isPosNum(sp.startIntervalSec) && isPosNum(sp.endIntervalSec) && isPosNum(sp.rampSec))) {
        errs.push(`${p}.spawn: números devem ser > 0`);
      } else if (sp.endIntervalSec > sp.startIntervalSec) errs.push(`${p}.spawn: endIntervalSec > startIntervalSec`);
    }
    // Cadeia de liberação sem ciclo.
    const seen = new Set<string>([key]);
    for (let cur = s.unlockAfter; cur !== null && stages[cur]; cur = stages[cur]!.unlockAfter) {
      if (seen.has(cur)) { errs.push(`${p}.unlockAfter: ciclo na liberação`); break; }
      seen.add(cur);
    }
  }
  if (!stages[LEGACY_STAGE_ID]) errs.push(`stages: falta "${LEGACY_STAGE_ID}" (alias ${LEGACY_CHAPTER_ID})`);
  return errs;
}

const isNonNegIntV = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0;

const isHex = (v: unknown): boolean => typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v);

/** Confere o catálogo de itens: 6 espaços × 3 escolas, números crescentes, runa da escola, efeitos únicos. */
export function validateItems(data: GameData): string[] {
  const errs: string[] = [];
  const { rules, items } = data.items ?? ({} as ItemsData);
  if (!rules || !items) return ['items: faltam rules/items'];
  if (rules.slots.join() !== ITEM_SLOTS.join()) errs.push('items.rules.slots difere de ITEM_SLOTS');
  if (rules.rarities.map((r) => r.id).join() !== ITEM_RARITIES.join()) errs.push('items.rules.rarities fora de ordem');
  for (const r of rules.rarities) if (!isHex(r.color)) errs.push(`items.rules.rarities.${r.id}: cor inválida`);
  if (!Number.isInteger(rules.fuseCount) || rules.fuseCount < 2) errs.push('items.rules.fuseCount inválido');
  for (const src of ['miniboss', 'boss', 'chest'] as const) {
    const o = rules.dropOdds?.[src];
    if (!o) { errs.push(`items.rules.dropOdds.${src} ausente`); continue; }
    const vs = [o.common, o.uncommon, o.rare];
    if (vs.some((v) => !isNum(v) || v < 0)) errs.push(`items.rules.dropOdds.${src}: chance inválida`);
    else if (Math.abs(vs.reduce((a, b) => a + b, 0) - 1) > 1e-9) errs.push(`items.rules.dropOdds.${src}: soma ≠ 1`);
    else if (!(o.common > o.uncommon && o.uncommon > o.rare)) errs.push(`items.rules.dropOdds.${src}: deve ser Comum > Incomum > Raro`);
  }
  const b = rules.bossDrops;
  if (!(Number.isInteger(b?.base) && b.base >= 1 && Number.isInteger(b.extra) && b.extra >= 0 && isNum(b.extraChance) && b.extraChance >= 0 && b.extraChance <= 1)) {
    errs.push('items.rules.bossDrops inválido');
  }
  if (!Number.isInteger(rules.chest?.priceGold) || rules.chest.priceGold <= 0) errs.push('items.rules.chest.priceGold inválido');

  const effectIds = new Set<string>();
  for (const slot of ITEM_SLOTS) for (const school of ITEM_SCHOOLS) {
    if (!items[`${slot}_${school}`]) errs.push(`items: falta "${slot}_${school}"`);
  }
  for (const [key, it] of Object.entries(items)) {
    const p = `items.${key}`;
    if (it.id !== key) errs.push(`${p}: id "${it.id}" difere da chave`);
    if (!ITEM_SLOTS.includes(it.slot) || !ITEM_SCHOOLS.includes(it.school)) errs.push(`${p}: espaço/escola inválidos`);
    else if (key !== `${it.slot}_${it.school}`) errs.push(`${p}: id deve ser <espaço>_<escola>`);
    if (!it.name || !it.legendaryName || !it.iconKey) errs.push(`${p}: name/legendaryName/iconKey vazios`);
    else if (it.name === it.id) errs.push(`${p}: name ainda é o id`);
    if (!ITEM_STATS.includes(it.stat)) errs.push(`${p}: stat inválido "${it.stat}"`);
    const v = it.values;
    if (!(isPosNum(v?.common) && isPosNum(v.uncommon) && isPosNum(v.rare) && v.common < v.uncommon && v.uncommon < v.rare)) {
      errs.push(`${p}.values devem ser > 0 e crescentes`);
    } else if ((v.epic !== undefined || v.legendary !== undefined) && !(isPosNum(v.epic) && isPosNum(v.legendary) && v.rare < v.epic && v.epic < v.legendary)) {
      errs.push(`${p}.values epic/legendary devem vir juntos e crescentes`);
    }
    if (it.stat === 'cdr' && Object.values(v ?? {}).some((x) => !(isNum(x) && x < 1))) errs.push(`${p}.values de cdr devem ser < 1`);
    const rune = data.perks[it.epicRune];
    if (!rune) errs.push(`${p}.epicRune "${it.epicRune}" inexistente`);
    else if (rune.synergy !== it.school) errs.push(`${p}.epicRune "${it.epicRune}" não é da escola ${it.school}`);
    const lg = it.legendary;
    if (!lg?.effectId || !lg.desc) errs.push(`${p}.legendary: effectId/desc vazios`);
    else if (effectIds.has(lg.effectId)) errs.push(`${p}.legendary.effectId "${lg.effectId}" repetido`);
    else effectIds.add(lg.effectId);
    if (!PERK_TRIGGERS.includes(lg?.trigger)) errs.push(`${p}.legendary: gatilho inválido "${lg?.trigger}"`);
    for (const [k, pv] of Object.entries(lg?.params ?? {})) {
      if (typeof pv === 'number' ? !Number.isFinite(pv) : typeof pv !== 'string') errs.push(`${p}.legendary.params.${k} inválido`);
    }
  }
  return errs;
}

/** Protótipo da partida em tempo real (T-091, `?modo=tempo`): números em `realtime.json`, todos ajustáveis. */
export interface RealtimeDef {
  /** Duração da run (s de jogo): aos `bossAtSec` para de nascer inimigo comum e entra o chefe. */
  readonly durationSec: number;
  readonly minibossAtSec: number;
  readonly bossAtSec: number;
  /** Duração equivalente de um turno (s): velocidade = advancePx / secondsPerTurn; recargas em turnos × isto. */
  readonly secondsPerTurn: number;
  /** Fator de velocidade dos inimigos normais e dos chefes/mini-chefes (`isBoss`) (decisão 115). Ausente = 1. */
  readonly enemySpeedMult?: number;
  readonly bossSpeedMult?: number;
  /** Onda equivalente = 1 + floor(t / secondsPerWave) (mistura de `poolByWave` e HP), até totalWaves − 1 antes do chefe. */
  readonly secondsPerWave: number;
  /** Intervalo entre nascimentos: de startIntervalSec a endIntervalSec, linear em rampSec; o 1º em firstSpawnSec. */
  readonly spawn: { readonly firstSpawnSec: number; readonly startIntervalSec: number; readonly endIntervalSec: number; readonly rampSec: number };
  /** Disparo: recarga base (s, × cooldownMult) e orbes por disparo (+ orbes ganhos acima de runStart.orbs). */
  readonly fire: { readonly cooldownSec: number; readonly baseOrbs: number };
  /** XP por abate = ouro do inimigo × perGold; custo do nível n = firstLevel + perLevel·(n − 1). */
  readonly xp: { readonly perGold: number; readonly firstLevel: number; readonly perLevel: number };
  /** Queimadura (ignite/hit_burn): um tick a cada burnTickSec. */
  readonly burnTickSec: number;
}

/**
 * Habilidade do piloto automático (T-146/T-157, decisões 121 e 129).
 * - `aimErrorDeg`: desvio-padrão (normal) do erro do ângulo, em graus.
 * - `reactionSec` ± `reactionJitterSec`: demora (uniforme) entre a recarga pronta e o disparo (s de jogo).
 * - `powerVar`: a potência perde até essa fração do bônus de puxada (uniforme em [1 − powerVar, 1]).
 */
export interface AutoplaySkillDef {
  readonly aimErrorDeg: number;
  readonly reactionSec: number;
  readonly reactionJitterSec: number;
  readonly powerVar: number;
}

/**
 * Draft esperto (T-150, decisão 123): nota = `value` × `repeatDecay`^(cópias já tidas), quase zero a partir de
 * `maxUseful`, + `synergy` (se já tem alguma de `withAny`) + `lowHp` (barreira abaixo de `belowFrac`).
 */
export interface AutoplayDraftDef {
  readonly value: Readonly<Record<string, number>>;
  readonly repeatDecay: number;
  readonly maxUseful: Readonly<Record<string, number>>;
  readonly synergy: readonly { readonly perk: string; readonly withAny: readonly string[]; readonly bonus: number }[];
  readonly lowHp: readonly { readonly perk: string; readonly belowFrac: number; readonly bonus: number }[];
}

/** Auto-play (T-157, decisões 129 e 132): `autoplay.json`. `draft`: 'random' = sorteio uniforme; objeto = Draft esperto. */
export interface AutoplayDef {
  readonly skill: AutoplaySkillDef;
  readonly draft: 'random' | AutoplayDraftDef;
}

/** Carrega e valida `autoplay.json`. Lança Error se inválido. */
export function loadAutoplayDef(raw: unknown = autoplayJson): AutoplayDef {
  const r = raw as Partial<AutoplayDef>;
  const errs: string[] = [];
  const sk = r.skill;
  for (const f of ['aimErrorDeg', 'reactionSec', 'reactionJitterSec', 'powerVar'] as const) {
    if (!sk || !isNum(sk[f]) || sk[f] < 0) errs.push(`skill.${f} deve ser número ≥ 0`);
  }
  const d = r.draft;
  const smart = typeof d === 'object' && d !== null;
  if (d !== 'random' && (!smart || typeof d.value !== 'object' || !isNum(d.repeatDecay))) {
    errs.push("draft deve ser 'random' ou { value, repeatDecay, ... }");
  }
  if (errs.length > 0) throw new Error(`autoplay.json inválido:\n- ${errs.join('\n- ')}`);
  return {
    skill: sk!,
    draft: smart ? { value: d.value, repeatDecay: d.repeatDecay, maxUseful: d.maxUseful ?? {}, synergy: d.synergy ?? [], lowHp: d.lowHp ?? [] } : 'random',
  };
}
