/**
 * Protótipo da partida em tempo real (T-091, `?modo=tempo`; decisões 80, 81 e 83). TS puro, RNG injetado.
 * Fórmulas de tempo (nascimento, recarga, XP) e o diretor de nascimentos. Números em `src/data/realtime.json`.
 */
import realtimeJson from '../data/realtime.json';
import type { ChapterDef, EnemyDef, GameData, RealtimeDef } from '../data/types';
import type { RandomSource } from './rng';
import { addEnemy, type RealtimeProgress, type RunState } from './RunState';
import { pickWeighted, poolForWave } from './waves';

const FREE_X_ATTEMPTS = 25;

export function loadRealtimeDef(): RealtimeDef {
  return realtimeJson as unknown as RealtimeDef;
}

/** Onda equivalente no instante `t` (mistura de `poolByWave` e HP): 1 + floor(t / secondsPerWave), até totalWaves − 1. */
export function realtimeWave(cfg: RealtimeDef, chapter: ChapterDef, t: number): number {
  return Math.max(1, Math.min(chapter.totalWaves - 1, 1 + Math.floor(t / cfg.secondsPerWave)));
}

/** Intervalo entre nascimentos no instante `t`: linear de startIntervalSec a endIntervalSec em rampSec. */
export function spawnInterval(cfg: RealtimeDef, t: number): number {
  const sp = cfg.spawn;
  const k = sp.rampSec > 0 ? Math.max(0, Math.min(1, t / sp.rampSec)) : 1;
  return sp.startIntervalSec + (sp.endIntervalSec - sp.startIntervalSec) * k;
}

/** Velocidade de descida (px/s): o avanço por turno espalhado em secondsPerTurn. */
export function enemySpeed(def: EnemyDef, cfg: RealtimeDef): number {
  return def.advancePx / cfg.secondsPerTurn;
}

/** Custo do nível `level` → `level + 1` (nível começa em 1). */
export function xpCost(cfg: RealtimeDef, level: number): number {
  return cfg.xp.firstLevel + cfg.xp.perLevel * (level - 1);
}

export function killXp(def: EnemyDef, cfg: RealtimeDef): number {
  return def.gold * cfg.xp.perGold;
}

/** Recarga do disparo (s) com o multiplicador de CDR da run. */
export function fireCooldown(cfg: RealtimeDef, cooldownMult: number): number {
  return cfg.fire.cooldownSec * cooldownMult;
}

/**
 * Segundos sem acerto que zeram o combo com orbes ainda em voo (T-093). Lido do JSON sem tipo em
 * `types.ts` (fora do escopo do BRF-085); ausente ou ≤ 0 = desligado (combo só fecha quando os orbes voltam).
 */
export function comboIdleSec(cfg: RealtimeDef): number {
  const v = (cfg as RealtimeDef & { comboIdleSec?: number }).comboIdleSec;
  return typeof v === 'number' && v > 0 ? v : 0;
}

/** Campos do T-097 lidos do JSON sem tipo em `types.ts` (fora do escopo do BRF-089). */
interface RealtimeExtras {
  burnTicks?: number;
  shockSec?: number;
  timers?: { stormCloakSec?: number; healerSec?: number; shooterSec?: number; summonSec?: number };
  dropRevealHoldSec?: number;
}

/** Tempos do tempo real resolvidos (T-097). Sem o campo no JSON: o comportamento antigo (1 tick, ciclos em secondsPerTurn). */
export interface RealtimeTiming {
  /** Ticks de queimadura por aplicação (um a cada burnTickSec). */
  burnTicks: number;
  /** Duração do Choque (s). */
  shockSec: number;
  /** Pulso da Capa de Tormenta (turn_end_bolt_shooter), s. */
  stormCloakSec: number;
  /** Pulso de cura do Clérigo, s. */
  healerSec: number;
  /** Ciclo do tiro de atirador, s. */
  shooterSec: number;
  /** Ciclo de invocação, s. */
  summonSec: number;
  /** Pausa máxima da revelação de drop se a UI não avisar o fechamento (s reais). */
  dropRevealHoldSec: number;
}

function pos(v: number | undefined, fallback: number): number {
  return typeof v === 'number' && v > 0 ? v : fallback;
}

export function realtimeTiming(cfg: RealtimeDef): RealtimeTiming {
  const x = cfg as RealtimeDef & RealtimeExtras;
  const t = x.timers ?? {};
  const turn = cfg.secondsPerTurn;
  return {
    burnTicks: Math.max(1, Math.round(pos(x.burnTicks, 1))),
    shockSec: pos(x.shockSec, cfg.fire.cooldownSec),
    stormCloakSec: pos(t.stormCloakSec, turn),
    healerSec: pos(t.healerSec, turn),
    shooterSec: pos(t.shooterSec, turn),
    summonSec: pos(t.summonSec, turn),
    dropRevealHoldSec: pos(x.dropRevealHoldSec, 0),
  };
}

/** Orbes por disparo: baseOrbs + orbes ganhos acima do início (extra_orb, storm_orb, talentos, itens). */
export function orbsPerShot(state: RunState, data: GameData, cfg: RealtimeDef): number {
  return Math.max(1, cfg.fire.baseOrbs + state.orbs - data.rules.runStart.orbs);
}

export function createRealtimeProgress(cfg: RealtimeDef): RealtimeProgress {
  return {
    clock: 0,
    fireCd: 0,
    fireCdMax: fireCooldown(cfg, 1),
    level: 1,
    xp: 0,
    xpNext: xpCost(cfg, 1),
    minibossSpawned: false,
    bossSpawned: false,
  };
}

/** Soma XP; devolve quantos níveis subiram (a barra guarda a sobra). */
export function addXp(rt: RealtimeProgress, cfg: RealtimeDef, amount: number): number {
  rt.xp += amount;
  let ups = 0;
  while (rt.xp >= rt.xpNext) {
    rt.xp -= rt.xpNext;
    rt.level++;
    rt.xpNext = xpCost(cfg, rt.level);
    ups++;
  }
  return ups;
}

export type RealtimeArrival = 'miniboss' | 'boss' | null;

/** Diretor de nascimentos: inimigos comuns no topo com ritmo crescente, mini-chefe e chefe por tempo. */
export class RealtimeSpawner {
  private nextSpawn: number;
  private readonly minibossId: string | null;
  private readonly bossId: string | null;

  constructor(
    private readonly data: GameData,
    private readonly chapter: ChapterDef,
    private readonly cfg: RealtimeDef,
  ) {
    this.nextSpawn = cfg.spawn.firstSpawnSec;
    let mini: string | null = null;
    let boss: string | null = null;
    for (const [wave, ids] of Object.entries(chapter.fixedSpawns)) {
      for (const id of ids) {
        if (!data.enemies[id]?.isBoss) continue;
        if (Number(wave) >= chapter.totalWaves) boss = id;
        else mini = id;
      }
    }
    this.minibossId = mini;
    this.bossId = boss;
  }

  /** Chama após avançar `rt.clock`. Gera o que venceu e devolve a chegada de chefe (para o banner), se houve. */
  update(state: RunState, rng: RandomSource): RealtimeArrival {
    const rt = state.realtime!;
    const cfg = this.cfg;
    const t = rt.clock;
    let arrival: RealtimeArrival = null;
    if (!rt.bossSpawned) state.wave = realtimeWave(cfg, this.chapter, t);
    while (!rt.bossSpawned && this.nextSpawn <= t && this.nextSpawn < cfg.bossAtSec) {
      const type = pickWeighted(poolForWave(this.chapter, realtimeWave(cfg, this.chapter, this.nextSpawn)), rng);
      this.spawnTop(state, type, rng);
      this.nextSpawn += spawnInterval(cfg, this.nextSpawn);
    }
    if (!rt.minibossSpawned && t >= cfg.minibossAtSec) {
      rt.minibossSpawned = true;
      if (this.minibossId) {
        this.spawnFixed(state, this.minibossId);
        arrival = 'miniboss';
      }
    }
    if (!rt.bossSpawned && t >= cfg.bossAtSec) {
      rt.bossSpawned = true;
      state.wave = this.chapter.totalWaves;
      if (this.bossId) {
        this.spawnFixed(state, this.bossId);
        arrival = 'boss';
      }
    }
    return arrival;
  }

  /** Id do chefe (ou mini-chefe) do capítulo, para o banner. */
  bossOf(kind: 'miniboss' | 'boss'): string | null {
    return kind === 'boss' ? this.bossId : this.minibossId;
  }

  private spawnFixed(state: RunState, id: string): void {
    const pos = this.chapter.spawnLayout.fixedSpawnPos[id];
    const def = this.data.enemies[id]!;
    addEnemy(state, this.data, id, pos ? pos.x : this.data.rules.world.width / 2, -def.radius);
  }

  /** Nasce logo acima do topo, num x livre de quem ainda está entrando. */
  private spawnTop(state: RunState, type: string, rng: RandomSource): void {
    const L = this.chapter.spawnLayout;
    const r = this.data.enemies[type]!.radius;
    const y = -r;
    let x = L.minX + rng.next() * (L.maxX - L.minX);
    for (let a = 0; a < FREE_X_ATTEMPTS; a++) {
      let free = true;
      for (const e of state.enemies) {
        if (Math.hypot(e.x - x, e.y - y) < e.r + r + L.minGapPx) {
          free = false;
          break;
        }
      }
      if (free) break;
      x = L.minX + rng.next() * (L.maxX - L.minX);
    }
    addEnemy(state, this.data, type, x, y);
  }
}
