/**
 * Tipos puros da física (sem Phaser, sem src/data/). Mundo lógico 360×520.
 */

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** AABB com (x, y) no canto superior esquerdo. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FrontShield {
  /** Impacto com normal n_y > minNormalY (orbe vindo de baixo) é bloqueado. */
  minNormalY: number;
}

export interface EnemyShape extends Circle {
  id: number;
  frontShield?: FrontShield;
}

/** Trajeto do bumper que se move (T-171): base + amplitude·sen(2π(t/periodSec + phase)), t = relógio da física. */
export interface BumperMove {
  axis: 'x' | 'y';
  amplitude: number;
  periodSec: number;
  /** Fase inicial em fração do período (0–1). */
  phase: number;
}

/** Bumper; com `move`, (x, y) é a posição atual, atualizada pelo motor a cada ciclo. */
export interface BumperShape extends Circle {
  move?: BumperMove;
}

/**
 * Trecho especial de parede lateral (T-171): faixa [from, to] em y na parede `side`.
 * - bumper: quica como bumper e emite `bumperHit` (index -1) — ativa a Sobrecarga Rúnica.
 * - multiply: o 1º toque de cada orbe principal gera `count` clones temporários (até `maxPerShot` por tiro).
 * - boost: velocidade × `factor` no quique, até `maxSpeed` (e nunca acima do teto anti-túnel do motor).
 */
export type WallSegment =
  | { kind: 'bumper'; side: 'left' | 'right'; from: number; to: number }
  | { kind: 'multiply'; side: 'left' | 'right'; from: number; to: number; count: number; maxPerShot: number }
  | { kind: 'boost'; side: 'left' | 'right'; from: number; to: number; factor: number; maxSpeed: number };

/** Caixote quebrável (T-172): AABB como o pilar; `hp` golpes restantes (0 = quebrado, não colide). */
export interface CrateShape extends Rect {
  hits: number;
  hp: number;
}

/**
 * Obstáculo do cenário (T-172). Sólidos refletem como o pilar (emitem `obstacleHit`);
 * círculo com `brake` só freia o orbe dentro dele (sem quique e sem evento).
 */
export type ObstacleShape =
  | { kind: string; shape: 'circle'; x: number; y: number; r: number; brake?: number }
  | { kind: string; shape: 'capsule'; x1: number; y1: number; x2: number; y2: number; r: number }
  | { kind: string; shape: 'box'; x: number; y: number; w: number; h: number; angleDeg: number };

/** Par de portais (T-172). */
export interface PortalShape {
  a: Circle;
  b: Circle;
  cooldownSec: number;
}

/** Arena: paredes laterais e teto são implícitos (largura/altura da config). */
export interface Arena {
  bumpers: BumperShape[];
  pillars: Rect[];
  rings: Circle[];
  /** Trechos especiais das paredes laterais (T-171); omitido = paredes comuns. */
  walls?: WallSegment[];
  /** Caixotes quebráveis (T-172); omitido = nenhum. */
  crates?: CrateShape[];
  /** Obstáculos do cenário (T-172); omitido = nenhum. */
  obstacles?: ObstacleShape[];
  /** Pares de portais (T-172); omitido = nenhum. */
  portals?: PortalShape[];
  /** Apenas inimigos vivos; o combate remove os mortos (ou usa PhysicsEngine.removeEnemy). */
  enemies: EnemyShape[];
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Já quicou em parede, teto, bumper ou pilar. */
  bounced: boolean;
  /** Clone temporário (anel). */
  temp: boolean;
  /** Já gerou (ou é) clone de anel. */
  ringUsed: boolean;
  /** Já tocou o teto. */
  ceilingHit: boolean;
  /** Já gerou clones numa parede multiplicadora (um toque por orbe, T-171). */
  multiplied: boolean;
  /** Ciclos de recarga de portal restantes (T-172). */
  portalCd: number;
  /** Orbe Fantasma: atravessa inimigos não bloqueados pelo escudo. */
  pierce: boolean;
  /** Cooldown de acerto por inimigo do orbe perfurante (slots fixos, sem alocação). */
  hitCdIds: Int32Array;
  hitCdFrames: Int32Array;
  /** Ciclos de física vividos (amortecimento por orbe no tempo real, T-091). */
  age: number;
}

/** Eco do Teto (wall_clone): parâmetros do clone criado no 1º quique no teto de cada orbe principal. */
export interface WallCloneConfig {
  radius: number;
  /** vx do clone = vx do orbe (já refletido) × vxMult. */
  vxMult: number;
  offsetY: number;
}

export type PhysicsEventType =
  | 'wallHit'
  | 'ceilingHit'
  | 'bumperHit'
  | 'pillarHit'
  | 'ringPass'
  | 'enemyHit'
  | 'floorHit'
  | 'crateHit'
  | 'crateBreak'
  | 'obstacleHit'
  | 'portalPass';

/**
 * Evento emitido por sub-passo. Objetos vêm de um pool reutilizado a cada step():
 * o consumidor deve copiar o que precisar antes do próximo step().
 * - wallHit/ceilingHit: ballId.
 * - bumperHit/pillarHit/ringPass: ballId, index (posição no array da arena).
 * - ringPass: cloneId = id do clone criado, ou -1 se o teto de orbes impediu.
 * - ceilingHit: cloneId = clone do Eco do Teto, ou -1.
 * - enemyHit: ballId, enemyId, blocked (escudo frontal).
 * - floorHit: ballId (quique no chão).
 * - segment: índice em `arena.walls` do trecho tocado (wallHit/bumperHit), ou -1. bumperHit de parede-bumper tem index -1.
 * - wallHit em parede multiplicadora: cloneId = 1º clone criado, ou -1.
 * - crateHit/crateBreak/obstacleHit: index em `arena.crates`/`arena.obstacles` (crateBreak = golpe que quebrou).
 * - portalPass: index do par em `arena.portals`; x, y = ponto de saída.
 * x, y, bounced, temp: estado do orbe no momento do evento.
 */
export interface PhysicsEvent {
  type: PhysicsEventType;
  ballId: number;
  index: number;
  enemyId: number;
  cloneId: number;
  /** Trecho de parede (T-171), ou -1. */
  segment: number;
  blocked: boolean;
  x: number;
  y: number;
  bounced: boolean;
  temp: boolean;
}

/** Parâmetros numéricos; padrões = GDD §2.3/§3.4 e, onde o GDD é omisso, o vertical slice. */
export interface PhysicsConfig {
  worldWidth: number;
  worldHeight: number;
  subSteps: number;
  dampEarly: number;
  dampLate: number;
  /** Ticks (frames lógicos) com dampEarly; depois dampLate. */
  dampSwitchTick: number;
  /** Restituição em paredes laterais (slice: 0.96). */
  wallRestitution: number;
  ceilingRestitution: number;
  /** Quique no chão (slice: 0.94). */
  floorRestitution: number;
  /** Frames de cooldown por inimigo do orbe perfurante (ghost_ball: 14). */
  pierceCooldownFrames: number;
  bumperBoost: number;
  bumperMaxSpeed: number;
  /** Velocidade mínima após bumper (slice: 7.5). */
  bumperMinSpeed: number;
  bumperGap: number;
  pillarGap: number;
  enemyGap: number;
  antiLoopMaxVy: number;
  antiLoopMinVx: number;
  antiLoopNudge: number;
  maxBalls: number;
  /** Orbe abaixo desta velocidade conta como parado (slice: 0.85). */
  stopSpeed: number;
  ballRadius: number;
  cloneRadius: number;
  cloneAngle: number;
  /** Tempo real (T-091): amortecimento pela idade de cada orbe, não pelos ticks desde o lançamento. */
  perBallDamping: boolean;
  /** Segundos por ciclo de física (relógio do bumper que se move): 1/60 ÷ rules.speed.multipliers[0]. */
  cycleSec: number;
}

/** Teto anti-túnel da parede aceleradora: no máximo um raio de orbe por sub-passo. */
export function boostSpeedCap(cfg: Pick<PhysicsConfig, 'ballRadius' | 'subSteps'>): number {
  return cfg.ballRadius * cfg.subSteps;
}

export const DEFAULT_PHYSICS_CONFIG: Readonly<PhysicsConfig> = Object.freeze({
  worldWidth: 360,
  worldHeight: 520,
  subSteps: 4,
  dampEarly: 0.9935,
  dampLate: 0.962,
  dampSwitchTick: 340,
  wallRestitution: 0.96,
  ceilingRestitution: 0.96,
  floorRestitution: 0.94,
  pierceCooldownFrames: 14,
  bumperBoost: 1.15,
  bumperMaxSpeed: 15.5,
  bumperMinSpeed: 7.5,
  bumperGap: 0.5,
  pillarGap: 0.5,
  enemyGap: 0.6,
  antiLoopMaxVy: 0.25,
  antiLoopMinVx: 1.5,
  antiLoopNudge: 0.04,
  maxBalls: 28,
  stopSpeed: 0.85,
  ballRadius: 7.5,
  cloneRadius: 6.8,
  cloneAngle: 0.22,
  perBallDamping: false,
  cycleSec: 1 / 120,
});
