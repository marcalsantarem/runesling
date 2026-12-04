import { EventBus } from './EventBus';
import type { ItemRarity, PerkId } from '../data/types';

/** Item ganho na run (contrato M8 de itens). */
export interface ItemDrop {
  itemId: string;
  rarity: ItemRarity;
}

/** Payload vazio (`{}`). */
export type Empty = Record<string, never>;

export type RunSpeed = 1 | 2 | 4;
export type RunPhase = 'aim' | 'flight' | 'resolving' | 'draft' | 'ended';

/** Snapshot do estado da run para o HUD. */
export interface RunState {
  hp: number;
  maxHp: number;
  atk: number;
  orbs: number;
  /** Chance de crítico (0..1). */
  crit: number;
  /** Runas adquiridas na run, na ordem de escolha (repetíveis repetem). */
  perks: PerkId[];
  wave: number;
  totalWaves: number;
  gold: number;
  speed: RunSpeed;
  phase: RunPhase;
  /** Tempo real (T-091): segundos de jogo, nível e barra de XP. Ausentes no modo por ondas. */
  clock?: number;
  level?: number;
  xp?: number;
  xpNext?: number;
}

/**
 * Contrato único entre o jogo (Phaser) e a UI HTML (BRF-014).
 * `app:*`, `run:*` e `draft:*`: jogo → UI. `ui:*`: UI → jogo.
 */
/** Origem do drop na partida (T-142): `stage` = vitória em fase sem chefe (revelação "FASE CONCLUÍDA"). */
export type ItemDropSource = 'miniboss' | 'boss' | 'stage';

/**
 * Sinais dos comportamentos do Cap. 2 (T-165), jogo → VFX/UI/áudio. Coordenadas no mundo lógico.
 * `enemy:burrow`/`enemy:surface`: enterrou/reapareceu (`x`,`y` = onde); `enemy:chargeTelegraph`: começou a telegrafar a
 * investida (`durationSec`); `enemy:charge`: investiu (`distancePx` para baixo); `enemy:howl`: uivou, chamou `spawned`
 * `spawnId` e acelerou os `spawnId` em +`speedBonus` por `durationSec` s.
 */
export type EnemyCueEvents = {
  'enemy:burrow': { enemyId: number; typeId: string; x: number; y: number };
  'enemy:surface': { enemyId: number; typeId: string; x: number; y: number };
  'enemy:chargeTelegraph': { enemyId: number; typeId: string; x: number; y: number; durationSec: number };
  'enemy:charge': { enemyId: number; typeId: string; x: number; y: number; distancePx: number };
  'enemy:howl': {
    enemyId: number;
    typeId: string;
    x: number;
    y: number;
    spawnId: string;
    spawned: number;
    speedBonus: number;
    durationSec: number;
  };
};

/** Um sinal de `EnemyCueEvents` com o nome (fila da Match, repassada ao bus pelo RunController). */
export type EnemyCue = { [K in keyof EnemyCueEvents]: { name: K; payload: EnemyCueEvents[K] } }[keyof EnemyCueEvents];

export type GameEvents = EnemyCueEvents & {
  // Jogo → UI
  'app:ready': Empty;
  'run:state': RunState;
  'run:banner': { text: string };
  // Tempo real (T-155, decisão 128): abertura da fase. `boss` = a fase tem mini-chefe ou chefe. Relógio, nascimentos,
  // tiro, recarga e XP ficam parados por `durationSec` (s reais; a pausa também segura); `run:introEnd` no fim.
  'run:intro': { stageId: string; boss: boolean; durationSec: number };
  'run:introEnd': Empty;
  // Auto-play (T-157/T-158, decisão 129): estado efetivo do AUTO (no início da run, se permitido, e ao mudar) e runa que o bot escolheu
  // no Draft (sem `draft:open`, o modal não abre).
  'run:auto': { on: boolean };
  'run:autoPick': { perkId: PerkId };
  'draft:open': { choices: PerkId[] };
  // Mini-chefe, vitória sobre o chefe (`boss`) ou vitória em fase sem chefe (`stage`, T-142); emitido pela T-078.
  'run:itemDrop': { items: ItemDrop[]; source: ItemDropSource };
  // `items`: o que entra no inventário (todos os drops da run; vazio = nenhum).
  // Contrato M9 (T-097): `timeSec` = segundos sobrevividos (inteiro; 0 no modo por ondas), `level` (1 no modo
  // por ondas), `kills` = abates da run, `bossDefeated` = venceu o chefe final. `wave` segue (onda equivalente).
  'run:ended': {
    won: boolean;
    wave: number;
    goldEarned: number;
    items: ItemDrop[];
    timeSec: number;
    level: number;
    kills: number;
    bossDefeated: boolean;
  };
  // UI → todos (T-049): ajustes efetivos, emitidos no início e a cada mudança. `reducedMotion` já é o valor efetivo.
  'settings:changed': { muted: boolean; sfxVolume: number; reducedMotion: boolean };
  // UI → Jogo
  'ui:startRun': Empty;
  'ui:toggleSpeed': Empty;
  // Auto-play (decisão 129): liga/desliga o AUTO (botão ou arrasto para mirar → `on: false`); ignorado sem `autoAllowed`.
  'ui:toggleAuto': { on: boolean };
  // Só no modo por ondas (decisão 88); ignorado no tempo real.
  'ui:recall': Empty;
  // Tempo real (T-097): a revelação do drop fechou; a simulação volta (sem ele, volta após dropRevealHoldSec).
  'ui:dropClosed': Empty;
  'ui:pickPerk': { perkId: PerkId };
  'ui:pause': { paused: boolean };
  'ui:quitRun': Empty;
};

export type GameEventName = keyof GameEvents;

/** Bus único do app. */
export const gameBus = new EventBus<GameEvents>();
