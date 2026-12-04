/**
 * Protótipo da partida em tempo real (T-091, `?modo=tempo`; decisões 80, 81 e 83). TS puro, RNG injetado.
 * Fórmulas de tempo (nascimento, recarga, XP) e o diretor de nascimentos. Números em `src/data/realtime.json`.
 */
import realtimeJson from '../data/realtime.json';
import type { EnemyDef, GameData, RealtimeDef, StageContentDef, StageSpawn, StageTiming } from '../data/types';
import type { RandomSource } from './rng';
import { addEnemy, enemyRadius, type RealtimeProgress, type RunState } from './RunState';
import { pickWeighted, poolForWave } from './waves';

const FREE_X_ATTEMPTS = 25;

export function loadRealtimeDef(): RealtimeDef {
  return realtimeJson as unknown as RealtimeDef;
}

/**
 * Conteúdo da run aceito pela partida: a fase (`StageDef`, contrato M10) ou o formato antigo sem
 * `timing`/`hpMult`/`spawn` (aí valem os números de `realtime.json` e HP × 1).
 */
export type MatchStage = StageContentDef & {
  readonly timing?: StageTiming;
  readonly hpMult?: number;
  readonly spawn?: StageSpawn;
};

/** Tempos e ritmo de nascimento resolvidos de uma fase (null = mini-chefe/chefe não nasce, decisão 95). */
export interface StageClock {
  readonly durationSec: number;
  readonly minibossAtSec: number | null;
  readonly bossAtSec: number | null;
  readonly spawn: StageSpawn;
}

export function stageClock(cfg: RealtimeDef, stage: MatchStage): StageClock {
  const t = stage.timing;
  return {
    durationSec: t ? t.durationSec : cfg.durationSec,
    minibossAtSec: t ? t.minibossAtSec : cfg.minibossAtSec,
    bossAtSec: t ? t.bossAtSec : cfg.bossAtSec,
    spawn: stage.spawn ?? cfg.spawn,
  };
}

/** Onda equivalente no instante `t` (mistura de `poolByWave` e HP): 1 + floor(t / secondsPerWave), até totalWaves − 1. */
export function realtimeWave(cfg: RealtimeDef, chapter: StageContentDef, t: number): number {
  return Math.max(1, Math.min(chapter.totalWaves - 1, 1 + Math.floor(t / cfg.secondsPerWave)));
}

/** Intervalo entre nascimentos no instante `t`: linear de startIntervalSec a endIntervalSec em rampSec (`sp` da fase). */
export function spawnInterval(cfg: RealtimeDef, t: number, sp: StageSpawn = cfg.spawn): number {
  const k = sp.rampSec > 0 ? Math.max(0, Math.min(1, t / sp.rampSec)) : 1;
  return sp.startIntervalSec + (sp.endIntervalSec - sp.startIntervalSec) * k;
}

/** Fator de velocidade do tempo real (decisão 115): `bossSpeedMult` p/ chefe e mini-chefe, `enemySpeedMult` p/ o resto. */
export function speedMult(def: EnemyDef, cfg: RealtimeDef): number {
  return (def.isBoss ? cfg.bossSpeedMult : cfg.enemySpeedMult) ?? 1;
}

/** Velocidade de descida (px/s): o avanço por turno espalhado em secondsPerTurn, × speedMult. */
export function enemySpeed(def: EnemyDef, cfg: RealtimeDef): number {
  return (def.advancePx / cfg.secondsPerTurn) * speedMult(def, cfg);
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

/**
 * Duração da abertura da fase (s reais; T-155, decisão 128). Lido do JSON sem tipo em `types.ts` (fora do escopo
 * do BRF-146); ausente ou ≤ 0 = sem abertura.
 */
export function introSec(cfg: RealtimeDef): number {
  const v = (cfg as RealtimeDef & { introSec?: number }).introSec;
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

/**
 * Diretor de nascimentos: inimigos comuns no topo com ritmo crescente, mini-chefe e chefe por tempo (`timing` da
 * fase). Sem chefe (`bossAtSec` null), nascem até `durationSec`; depois disso nada mais nasce e a fase acaba
 * quando não restar inimigo vivo (decisão 112, revê a 95).
 */
export class RealtimeSpawner {
  private nextSpawn: number;
  private readonly minibossId: string | null;
  private readonly bossId: string | null;
  readonly clock: StageClock;

  constructor(
    private readonly data: GameData,
    private readonly chapter: MatchStage,
    private readonly cfg: RealtimeDef,
  ) {
    this.clock = stageClock(cfg, chapter);
    this.nextSpawn = this.clock.spawn.firstSpawnSec;
    let mini: string | null = null;
    let boss: string | null = null;
    for (const [wave, ids] of Object.entries(chapter.fixedSpawns)) {
      for (const id of ids) {
        if (!data.enemies[id]?.isBoss) continue;
        if (Number(wave) >= chapter.totalWaves) boss = id;
        else mini = id;
      }
    }
    this.minibossId = this.clock.minibossAtSec === null ? null : mini;
    this.bossId = this.clock.bossAtSec === null ? null : boss;
  }

  /** A fase tem chefe no fim (vitória só ao vencê-lo). */
  get hasBoss(): boolean {
    return this.bossId !== null;
  }

  /** Fase sem chefe: o tempo acabou (param os nascimentos; vitória ao limpar a arena, decisão 112). */
  timeUp(t: number): boolean {
    return this.clock.bossAtSec === null && t >= this.clock.durationSec;
  }

  /** Chama após avançar `rt.clock`. Gera o que venceu e devolve a chegada de chefe (para o banner), se houve. */
  update(state: RunState, rng: RandomSource): RealtimeArrival {
    const rt = state.realtime!;
    const cfg = this.cfg;
    const ck = this.clock;
    const t = rt.clock;
    const spawnEnd = ck.bossAtSec ?? ck.durationSec;
    let arrival: RealtimeArrival = null;
    if (this.timeUp(t)) return null; // decisão 112: inclusive os nascimentos atrasados deste frame
    if (!rt.bossSpawned) state.wave = realtimeWave(cfg, this.chapter, t);
    while (!rt.bossSpawned && this.nextSpawn <= t && this.nextSpawn < spawnEnd) {
      const type = pickWeighted(poolForWave(this.chapter, realtimeWave(cfg, this.chapter, this.nextSpawn)), rng);
      // Decisão 116 + T-113: todos nascem já dentro da arena (abaixo do HUD), visíveis; nenhum sob a faixa do topo.
      this.spawnTop(state, type, rng);
      this.nextSpawn += spawnInterval(cfg, this.nextSpawn, ck.spawn);
    }
    if (!rt.minibossSpawned && ck.minibossAtSec !== null && t >= ck.minibossAtSec) {
      rt.minibossSpawned = true;
      if (this.minibossId) {
        this.spawnFixed(state, this.minibossId);
        arrival = 'miniboss';
      }
    }
    if (!rt.bossSpawned && ck.bossAtSec !== null && t >= ck.bossAtSec) {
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
    // T-113: nasce na posição fixa da fase (ou na borda de cima da área válida), visível e abaixo do HUD.
    const L = this.chapter.spawnLayout;
    const pos = L.fixedSpawnPos[id];
    addEnemy(state, this.data, id, pos ? pos.x : this.data.rules.world.width / 2, pos ? pos.y : L.normalY[0]);
  }

  /**
   * Nasce na borda de cima da área válida (`normalY[0]`, abaixo do HUD), já visível (decisão 116; T-113: todos,
   * não só o 1º), num x livre de quem ainda está perto do topo.
   */
  private spawnTop(state: RunState, type: string, rng: RandomSource): void {
    const L = this.chapter.spawnLayout;
    const r = enemyRadius(this.data.enemies[type]!, this.data);
    const y = L.normalY[0];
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
