/**
 * Match: orquestra física + combate + ondas numa run (TS puro, sem Phaser).
 * Fluxo: aim → launch() → flight (step() por frame; recall()) → fim de turno → próxima onda / draft / won / lost.
 * Buffer de eventos do combate: válido até a próxima chamada de launch/step/recall/pickPerk.
 */
import { CombatResolver, type CombatEvent, type RealtimeTimers, type TurnOutcome } from '../core/CombatResolver';
import { PhysicsEngine } from '../core/PhysicsEngine';
import type { ItemDropSource as MatchDropSource } from '../core/events';
import type { ArenaDef, GameData, PerkId, RealtimeDef } from '../data/types';
import { rollDrop, type ItemRef } from '../meta/items';
import { EnemyRealtimeBehaviors } from './enemyRealtime';
import type { EnemyCue } from '../core/events';
import { emptyRunItems, type RunItems } from './loadout';
import type { Arena, PhysicsConfig } from './physicsTypes';
import {
  addXp,
  comboIdleSec,
  createRealtimeProgress,
  fireCooldown,
  killXp,
  orbsPerShot,
  RealtimeSpawner,
  type MatchStage,
  realtimeTiming,
  type RealtimeArrival,
  type RealtimeTiming,
} from './realtime';
import type { RandomSource } from './rng';
import { createRunState, hasPerk, type RunState, type TalentBonus } from './RunState';
import { isDraftWave, rollDraft, spawnWave } from './waves';

export function physicsConfigFromRules(data: GameData): Partial<PhysicsConfig> {
  const r = data.rules;
  const p = r.physics;
  return {
    worldWidth: r.world.width,
    worldHeight: r.world.height,
    subSteps: p.subSteps,
    dampEarly: p.dampingEarly,
    dampLate: p.dampingLate,
    dampSwitchTick: p.dampingSwitchTicks,
    wallRestitution: p.wallRestitution,
    ceilingRestitution: p.ceilingRestitution,
    floorRestitution: p.floorRestitution,
    pierceCooldownFrames: data.perks.ghost_ball.params.hitCooldownFrames,
    bumperBoost: p.bumper.speedMult,
    bumperMinSpeed: p.bumper.minSpeed,
    bumperMaxSpeed: p.bumper.maxSpeed,
    antiLoopMaxVy: p.antiLoop.maxAbsVy,
    antiLoopMinVx: p.antiLoop.minAbsVx,
    antiLoopNudge: p.antiLoop.nudge,
    maxBalls: r.maxActiveOrbs,
    stopSpeed: p.stopSpeed,
    ballRadius: p.orbRadius,
    cloneRadius: p.ring.cloneRadius,
    cloneAngle: p.ring.cloneAngleRad,
    cycleSec: FRAME_SEC / r.speed.multipliers[0],
  };
}

/** Frame lógico (s) na velocidade 1× (decisão 27: rules.speed.multipliers[0] ciclos por frame a 60 Hz). */
const FRAME_SEC = 1 / 60;
const NO_CUES: readonly EnemyCue[] = [];
const NO_EVENTS: readonly CombatEvent[] = [];

export interface MatchOptions {
  /** Modo tempo real (T-091, `?modo=tempo`): sem turnos, sem ondas de draft. Omitido = modo por ondas. */
  realtime?: RealtimeDef;
  /** `cooldownMult` inicial (talento `cdr` + Botas, `runCooldownMult`); omitido = 1. */
  cooldownMult?: number;
}

export class Match {
  readonly state: RunState;
  readonly engine: PhysicsEngine;
  readonly combat: CombatResolver;
  readonly arenaDef: ArenaDef;
  private readonly data: GameData;
  private readonly chapter: MatchStage;
  /** Conteúdo da fase em uso. */
  get stage(): MatchStage {
    return this.chapter;
  }
  /** Fase da run (contrato M10). */
  readonly stageId: string;
  private readonly rng: RandomSource;
  /** Todos os itens que caíram na run (vão para o inventário no fim, decisão 63). */
  readonly itemDrops: ItemRef[] = [];
  private readonly pendingDrops: { source: MatchDropSource; items: ItemRef[] }[] = [];
  private minibossDropped = false;
  private bossDropped = false;
  /** Tempo real (T-091); null no modo por ondas. */
  readonly realtime: RealtimeDef | null;
  private readonly spawner: RealtimeSpawner | null = null;
  /** Tempos próprios do tempo real (T-097). */
  private readonly timing: RealtimeTiming | null = null;
  private readonly timers: RealtimeTimers | null = null;
  /** Timers após o fim do tempo em fase sem chefe: sem invocações (decisão 112). */
  private readonly timersOver: RealtimeTimers | null = null;
  /** holds_range, intervalo de tiro, ring_summon e spore_cloud (T-128); null no modo por ondas. */
  private readonly behaviors: EnemyRealtimeBehaviors | null = null;
  private burnAcc = 0;
  private stormAcc = 0;
  private healAcc = 0;
  /** Tiro guardado: mira solta durante a recarga dispara quando ela acaba (1 na fila, o último vale). */
  private queued = false;
  private queuedAngle = 0;
  private queuedPower = 0;
  /** Combo por inatividade (T-093): último combo visto e segundos sem acerto. */
  private comboSeen = 0;
  private comboIdle = 0;
  private pendingLevels = 0;
  private arrival: RealtimeArrival = null;

  constructor(
    data: GameData,
    stageId: string,
    rng: RandomSource,
    bonus: TalentBonus = {},
    items: RunItems = emptyRunItems(),
    opts: MatchOptions = {},
  ) {
    // Fase (`data.stages`); o alias antigo `chapters.*` só como reserva (testes antigos, até a T-108).
    const chapter: MatchStage | undefined = data.stages[stageId] ?? data.chapters[stageId];
    if (!chapter) throw new Error(`Fase desconhecida: ${stageId}`);
    this.stageId = stageId;
    const arenaDef = data.arenas[chapter.arenaId]!;
    this.data = data;
    this.chapter = chapter;
    this.arenaDef = arenaDef;
    this.rng = rng;
    this.state = createRunState(data, bonus);
    this.state.hpMult = chapter.hpMult ?? 1;
    if (opts.cooldownMult !== undefined) this.state.cooldownMult = opts.cooldownMult;
    const arena: Arena = {
      bumpers: arenaDef.bumpers.map((c) =>
        c.move
          ? { x: c.x, y: c.y, r: c.r, move: { axis: c.move.axis, amplitude: c.move.amplitude, periodSec: c.move.periodSec, phase: c.move.phase ?? 0 } }
          : { x: c.x, y: c.y, r: c.r },
      ),
      pillars: arenaDef.pillars.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
      rings: arenaDef.rings.map((c) => ({ x: c.x, y: c.y, r: c.r })),
      ...(arenaDef.walls?.length ? { walls: arenaDef.walls.map((w) => ({ ...w })) } : {}),
      ...(arenaDef.crates?.length ? { crates: arenaDef.crates.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, hits: c.hits, hp: c.hits })) } : {}),
      ...(arenaDef.obstacles?.length ? { obstacles: arenaDef.obstacles.map((o) => ({ ...o })) } : {}),
      ...(arenaDef.portals?.length
        ? { portals: arenaDef.portals.map((pt) => ({ a: { ...pt.a }, b: { ...pt.b }, cooldownSec: pt.cooldownSec })) }
        : {}),
      enemies: this.state.enemies,
    };
    this.realtime = opts.realtime ?? null;
    this.engine = new PhysicsEngine(arena, rng, { ...physicsConfigFromRules(data), perBallDamping: this.realtime !== null });
    this.combat = new CombatResolver(this.state, data, chapter, rng, items);
    // Runas dos Épicos/Lendários antes da onda 1; não repetíveis saem do draft (rollDraft).
    for (const id of items.startRunes) if (data.perks[id] && !hasPerk(this.state, id)) this.combat.acquirePerk(id);
    if (this.realtime) {
      this.state.realtime = createRealtimeProgress(this.realtime);
      this.spawner = new RealtimeSpawner(data, chapter, this.realtime);
      this.timing = realtimeTiming(this.realtime);
      this.timers = { secondsPerTurn: this.realtime.secondsPerTurn, shooterSec: this.timing.shooterSec, summonSec: this.timing.summonSec };
      this.timersOver = { ...this.timers, summonSec: Number.POSITIVE_INFINITY };
      this.combat.enableRealtime(this.timing.burnTicks, this.timing.shockSec);
      this.behaviors = new EnemyRealtimeBehaviors(data, chapter, arenaDef.barrierY, this.realtime);
      return;
    }
    spawnWave(this.state, data, chapter, 1, rng);
  }

  /** Disparo pronto (tempo real: recarga zerada; por ondas: fase de mira). */
  canFire(): boolean {
    const s = this.state;
    return s.phase === 'aim' && (s.realtime === null || s.realtime.fireCd <= 0);
  }

  /** Tempo real: há um tiro guardado esperando a recarga. */
  get hasQueuedShot(): boolean {
    return this.queued;
  }

  /**
   * Dispara os orbes (ângulo/potência já travados por aim.ts). Tempo real: durante a recarga o tiro é
   * guardado (1 na fila, substitui o anterior) e sai quando a recarga acaba; devolve true se disparou ou guardou.
   */
  launch(angle: number, power: number): boolean {
    if (this.realtime) return this.fire(angle, power, this.realtime);
    if (this.state.phase !== 'aim') return false;
    this.combat.clearEvents();
    const a = this.arenaDef.launch;
    const orbs = this.state.orbs + this.combat.launchBonusOrbs();
    this.engine.launch(a.x, a.y, angle, power, orbs, this.data.rules.launch.multishotSpreadRad);
    this.combat.beginTurn(this.engine);
    this.state.phase = 'flight';
    return true;
  }

  /**
   * Um frame de voo (`speedMultiplier` = ciclos de física). Encerra o turno quando os orbes param
   * ou, decisão 28, quando não resta inimigo vivo na arena (recolher automático, mesmo fluxo do Recolher).
   */
  step(speedMultiplier = 1): void {
    if (this.realtime) {
      this.stepRealtime(speedMultiplier, this.realtime);
      return;
    }
    if (this.state.phase !== 'flight') return;
    this.combat.clearEvents();
    this.engine.step(speedMultiplier);
    this.combat.processPhysics(this.engine);
    if (this.engine.isSettled() || !this.hasLiveEnemies()) this.finishTurn();
    this.checkDrops();
  }

  /** Drops novos desde a última chamada (para `run:itemDrop`); esvazia a fila. */
  takeDrops(): { source: MatchDropSource; items: ItemRef[] }[] {
    return this.pendingDrops.splice(0, this.pendingDrops.length);
  }

  /**
   * Mini-chefe abatido → 1 drop; vitória sobre o chefe → 1–2 (RNG da run); vitória por tempo em fase sem chefe
   * (`timing.bossAtSec` null) → 1 (decisão 105). Cada um uma vez. Com `stage.itemDrops`, total exato (decisão 106).
   */
  private checkDrops(): void {
    const s = this.state;
    if (s.minibossDefeated && !this.minibossDropped) {
      this.minibossDropped = true;
      this.addDrop('miniboss');
    }
    if (s.phase === 'won' && !this.bossDropped) {
      this.bossDropped = true;
      // T-142: vitória em fase sem chefe é `stage` (mesmas chances do chefe; só muda o rótulo da revelação).
      this.addDrop(this.spawner?.clock.bossAtSec === null ? 'stage' : 'boss');
    }
  }

  /**
   * `stage.itemDrops` (decisão 106): total exato de itens da fase (0 = nenhum, nem do chefe); ausente ou
   * inválido = null (regra da decisão 105). Lido de forma tolerante: o campo é opcional em `StageDef`.
   */
  private get itemDropCap(): number | null {
    const v = (this.chapter as { itemDrops?: unknown }).itemDrops;
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
  }

  private addDrop(source: MatchDropSource): void {
    const cap = this.itemDropCap;
    const left = cap === null ? Infinity : cap - this.itemDrops.length;
    if (left <= 0) return;
    const win = source !== 'miniboss';
    let items = rollDrop(win ? 'boss' : 'miniboss', this.rng, this.data);
    if (cap !== null) {
      // Vitória completa o total da fase; mini-chefe só consome o que couber.
      while (win && items.length < left) items.push(...rollDrop('boss', this.rng, this.data));
      items = items.slice(0, left);
    } else if (source === 'stage') {
      // Sem chefe: mesma tabela de raridade da vitória, mas só 1 item (decisão 105).
      items = items.slice(0, 1);
    }
    if (items.length === 0) return;
    this.itemDrops.push(...items);
    this.pendingDrops.push({ source, items });
  }

  /** Há ao menos um inimigo vivo na arena (invocações futuras não contam). */
  hasLiveEnemies(): boolean {
    const list = this.state.enemies;
    for (let i = 0; i < list.length; i++) {
      const en = list[i]!;
      if (en.hp > 0 && !en.dead) return true;
    }
    return false;
  }

  /** Botão Recolher: remove todos os orbes e encerra o turno. Só no modo por ondas (decisão 88). */
  recall(): void {
    if (this.realtime) return;
    if (this.state.phase !== 'flight') return;
    this.combat.clearEvents();
    this.engine.recall();
    this.finishTurn();
    this.checkDrops();
  }

  /** Escolhe uma das runas oferecidas no draft. */
  pickPerk(id: PerkId): boolean {
    const s = this.state;
    if (s.phase !== 'draft' || !s.draftOptions.includes(id)) return false;
    this.combat.clearEvents();
    this.combat.acquirePerk(id);
    s.draftOptions = [];
    s.phase = 'aim';
    return true;
  }

  /** Chegada de mini-chefe/chefe desde a última chamada (para o banner); esvazia. */
  takeArrival(): RealtimeArrival {
    const a = this.arrival;
    this.arrival = null;
    return a;
  }

  /** Vitória com chefe abatido (tempo real: só se a fase tem chefe; vitória por tempo não conta). */
  get bossDefeated(): boolean {
    if (this.state.phase !== 'won') return false;
    return this.spawner ? this.spawner.hasBoss && this.state.realtime!.bossSpawned : true;
  }

  /** Fase sem chefe com o tempo esgotado: nada mais nasce e falta derrotar os restantes (decisão 112). */
  get timeUp(): boolean {
    const rt = this.state.realtime;
    return this.spawner !== null && rt !== null && this.spawner.timeUp(rt.clock);
  }

  /** Nuvens de esporos do último passo (eventos `explosion` extras para os efeitos; T-128). */
  get extraEvents(): readonly CombatEvent[] {
    return this.behaviors?.events ?? NO_EVENTS;
  }

  /** Sinais do Cap. 2 (enterrar, investida, uivo; T-165) desde a última chamada, para o bus; esvazia. */
  takeEnemyCues(): readonly EnemyCue[] {
    return this.behaviors?.takeCues() ?? NO_CUES;
  }

  /** Segundos restantes do bônus de velocidade do uivo para o tipo (0 = sem bônus; T-165). */
  howlBuffLeft(typeId: string): number {
    return this.behaviors?.howlBuffLeft(typeId) ?? 0;
  }

  /** Id do inimigo de uma chegada (para o banner). */
  arrivalEnemy(kind: 'miniboss' | 'boss'): string | null {
    return this.spawner?.bossOf(kind) ?? null;
  }

  // ---------- Tempo real (T-091) ----------
  private fire(angle: number, power: number, cfg: RealtimeDef): boolean {
    const s = this.state;
    const rt = s.realtime!;
    if (s.phase !== 'aim') return false;
    if (rt.fireCd > 0) {
      this.queued = true;
      this.queuedAngle = angle;
      this.queuedPower = power;
      return true;
    }
    this.queued = false;
    const a = this.arenaDef.launch;
    const n = orbsPerShot(s, this.data, cfg) + this.combat.launchBonusOrbs();
    const first = this.engine.launchAppend(a.x, a.y, angle, power, n, this.data.rules.launch.multishotSpreadRad);
    this.combat.beginShot(this.engine, first);
    rt.fireCdMax = fireCooldown(cfg, s.cooldownMult);
    rt.fireCd = rt.fireCdMax;
    return true;
  }

  /** Um frame em tempo real: física, recarga, inimigos andando, ticks, nascimentos, XP/Draft e fim de run. */
  private stepRealtime(speedMultiplier: number, cfg: RealtimeDef): void {
    const s = this.state;
    if (s.phase !== 'aim') return;
    const rt = s.realtime!;
    const combat = this.combat;
    const engine = this.engine;
    const a = this.arenaDef;
    combat.clearEvents();
    const dt = (FRAME_SEC * speedMultiplier) / this.data.rules.speed.multipliers[0]!;
    const hadOrbs = engine.activeCount > 0;
    engine.step(speedMultiplier);
    combat.processPhysics(engine);
    engine.removeSettled();
    if (hadOrbs && engine.activeCount === 0) this.endVolley();
    this.checkComboIdle(dt, cfg);
    // Sem chefe, o relógio para no limite (decisão 112).
    const ck = this.spawner!.clock;
    rt.clock = ck.bossAtSec === null ? Math.min(rt.clock + dt, Math.max(rt.clock, ck.durationSec)) : rt.clock + dt;
    const over = this.spawner!.timeUp(rt.clock);
    // Tolerância de ponto flutuante: somar dt de 1/60 s deixa resíduo (~1e-15) e atrasava o disparo 1 frame.
    const cd = rt.fireCd - dt;
    rt.fireCd = cd > 1e-9 ? cd : 0;
    if (this.queued && rt.fireCd <= 0) this.fire(this.queuedAngle, this.queuedPower, cfg);
    const tm = this.timing!;
    const timers = over ? this.timersOver! : this.timers!;
    const bh = this.behaviors!;
    bh.beforeAdvance(s, dt, timers.shooterSec, timers.secondsPerTurn);
    combat.advanceRealtime(dt, timers, a.launch.x, a.barrierY);
    bh.afterAdvance(s, dt, over, combat);
    this.burnAcc += dt;
    while (this.burnAcc >= cfg.burnTickSec) {
      this.burnAcc -= cfg.burnTickSec;
      combat.burnTick();
    }
    this.stormAcc += dt;
    while (this.stormAcc >= tm.stormCloakSec) {
      this.stormAcc -= tm.stormCloakSec;
      combat.stormCloakPulse(a.launch.x, a.barrierY);
    }
    this.healAcc += dt;
    while (this.healAcc >= tm.healerSec) {
      this.healAcc -= tm.healerSec;
      combat.healerPulse();
    }
    const arrival = this.spawner!.update(s, this.rng);
    if (arrival) this.arrival = arrival;
    combat.syncArena(engine);
    for (let i = 0; i < combat.eventsCount; i++) {
      const ev = combat.getEvent(i);
      if (ev.type !== 'kill') continue;
      const def = this.data.enemies[ev.typeId];
      if (def) this.pendingLevels += addXp(rt, cfg, killXp(def, cfg));
    }
    // advanceRealtime pode ter mudado a fase (derrota): relê sem o estreitamento do TS.
    const phase = s.phase as RunState['phase'];
    if (phase === 'aim' && (rt.bossSpawned || over) && !this.hasLiveEnemies()) {
      s.phase = 'won';
      engine.recall();
    }
    if (phase === 'lost') engine.recall();
    if (phase === 'lost' || (s.phase as RunState['phase']) === 'won') this.queued = false;
    if (s.phase === 'aim' && this.pendingLevels > 0) {
      this.pendingLevels--;
      s.draftOptions = rollDraft(s, this.data, this.chapter, this.rng);
      if (s.draftOptions.length > 0) s.phase = 'draft';
    }
    this.checkDrops();
  }

  /** Tempo real: com orbes em voo, `comboIdleSec` sem acerto fecha o combo como se a leva tivesse voltado. */
  private checkComboIdle(dt: number, cfg: RealtimeDef): void {
    const s = this.state;
    const limit = comboIdleSec(cfg);
    if (s.turnCombo !== this.comboSeen) {
      this.comboSeen = s.turnCombo;
      this.comboIdle = 0;
    }
    if (limit <= 0 || s.turnCombo === 0) {
      this.comboIdle = 0;
      return;
    }
    this.comboIdle += dt;
    if (this.comboIdle >= limit) {
      this.endVolley();
      this.comboSeen = 0;
      this.comboIdle = 0;
    }
  }

  /** Todos os orbes voltaram (ou Recolher): efeitos de combo e um "turno" a mais (a cena fecha o combo). */
  private endVolley(): void {
    this.combat.endVolley();
    this.state.turn++;
  }

  /** Caixotes com respawn 'wave' voltam inteiros na nova onda (T-172). */
  private respawnCrates(): void {
    const crates = this.engine.getArena().crates;
    const defs = this.arenaDef.crates;
    if (!crates || !defs) return;
    for (let k = 0; k < crates.length; k++) if (defs[k]?.respawn === 'wave') crates[k]!.hp = crates[k]!.hits;
  }

  private finishTurn(): TurnOutcome {
    const s = this.state;
    this.engine.recall();
    s.turn++;
    const out = this.combat.endTurn(this.arenaDef.launch.x, this.arenaDef.barrierY);
    if (out !== 'continue') return out;
    if (s.wave < this.chapter.totalWaves) {
      const draft = isDraftWave(this.chapter, s.wave);
      s.wave++;
      spawnWave(s, this.data, this.chapter, s.wave, this.rng);
      this.respawnCrates();
      if (draft) {
        s.draftOptions = rollDraft(s, this.data, this.chapter, this.rng);
        s.phase = s.draftOptions.length > 0 ? 'draft' : 'aim';
        return out;
      }
    }
    s.phase = 'aim';
    return out;
  }
}
