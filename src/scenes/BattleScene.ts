import Phaser from 'phaser';
import { audio } from '../audio';
import { gameBus } from '../core/events';
import { loadGameData, type GameData } from '../data/types';
import { getProfile, loadedProfile, type PlayerProfile } from '../meta/profile';
import { isWon } from '../meta/stages';
import { aimAngle, aimConfigFromRules, type Aim, type AimConfig } from '../match/aim';
import { Rng } from '../match/rng';
import { RunController } from '../match/RunController';
import { loadRealtimeDef } from '../match/realtime';
import { itemStatBonus, mergeBonus, runCooldownMult, runItemsFrom } from '../match/loadout';
import { talentBonuses } from '../match/RunState';
import { BATTLE_SCENE, WORLD_HEIGHT, WORLD_WIDTH } from './BootScene';
import type { FxTargets } from './fx/FxDirector';
import { FxLayer } from './fx/FxLayer';
import { SQUASH_KICK } from './fx/fxMath';
import { battleStageId, matchModeFrom, type MatchMode } from './matchMode';
import { MatchSfx } from './matchSfx';
import { sceneSettings } from './sceneSettings';
import { requestedRunStage } from '../ui/runStage';
import { stageMaxSpeed } from '../ui/runSpeed';
import { t } from '../ui/strings';
import { AimView } from './views/AimView';
import { ArenaView } from './views/ArenaView';
import { BumperView } from './views/BumperView';
import { WallSegmentView } from './views/WallSegmentView';
import { CrateView } from './views/CrateView';
import { ObstacleView } from './views/ObstacleView';
import { PortalView } from './views/PortalView';
import { EnemyView } from './views/EnemyView';
import { LauncherView } from './views/LauncherView';
import { OrbView } from './views/OrbView';
import { DEFAULT_ENEMY_PALETTE, ENEMY_PALETTES } from './views/palette';
import { PillarView } from './views/PillarView';
import { RingView } from './views/RingView';

/** Passo lógico fixo (a física do slice é por frame a 60 Hz). */
const FRAME_MS = 1000 / 60;
/** Teto de frames lógicos por update (evita espiral após travadas/aba em segundo plano). */
const MAX_FRAMES_PER_UPDATE = 4;
/** Partículas espectrais no rastro do Orbe Fantasma: uma rajada a cada N frames de voo. */
const SPECTRAL_TRAIL_FRAMES = 10;

interface Drag {
  sx: number;
  sy: number;
  cx: number;
  cy: number;
}

/** Partida: desenha o estado da Match (views em ./views, efeitos em ./fx) e repassa a mira. Regras e bus ficam no RunController. */
export class BattleScene extends Phaser.Scene implements FxTargets {
  private gameData!: GameData;
  private aimCfg!: AimConfig;
  private run: RunController | null = null;
  private drag: Drag | null = null;
  private readonly aim: Aim = { angle: 0, power: 0 };
  private acc = 0;
  private res = 1;
  private sweep = 0;
  private alive = false;
  /** Fase desta run (perfil `selectedStageId`; `?modo=ondas` = Cripta antiga). */
  private stageId = '';
  private mode: MatchMode = 'realtime';

  private aimView!: AimView;
  private orbView!: OrbView;
  private launcher!: LauncherView;
  private arena!: ArenaView;
  private bumpers: BumperView[] = [];
  private pillars: PillarView[] = [];
  private rings: RingView[] = [];
  private walls: WallSegmentView[] = [];
  private crates: CrateView[] = [];
  private obstacles: ObstacleView[] = [];
  private portals: PortalView[] = [];
  private enemies = new Map<number, EnemyView>();
  private fxLayer!: FxLayer;
  /** Turno já lido do buffer de combate (detecta o Recolher, que encerra o turno fora do laço). */
  private lastTurn = 0;
  private readonly rimCache = new Map<string, number>();
  private sfx!: MatchSfx;
  private reducedMotion = false;
  private flightFrames = 0;
  private offBus: (() => void)[] = [];

  constructor() {
    super(BATTLE_SCENE);
  }

  create(): void {
    // A cena é reaproveitada entre runs: todo estado é recriado aqui.
    this.alive = true;
    this.run = null;
    this.drag = null;
    this.acc = 0;
    this.bumpers = [];
    this.pillars = [];
    this.rings = [];
    this.walls = [];
    this.crates = [];
    this.obstacles = [];
    this.portals = [];
    this.enemies = new Map();
    this.gameData = loadGameData();
    this.aimCfg = aimConfigFromRules(this.gameData);

    this.res = this.scale.gameSize.width / WORLD_WIDTH;
    this.cameras.main.setZoom(this.res).centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);

    this.mode = matchModeFrom(window.location.search);
    this.stageId = battleStageId(this.gameData, this.mode, requestedRunStage() ?? loadedProfile()?.data().selectedStageId);
    const stage = this.gameData.stages[this.stageId]!;
    const arenaDef = this.gameData.arenas[stage.arenaId]!;
    const fxRng = new Rng(Date.now() ^ 0x5bd1e995);
    this.arena = new ArenaView(this, WORLD_WIDTH, WORLD_HEIGHT, arenaDef.barrierY, this.res, fxRng, stage.theme.floorTile);
    for (const r of arenaDef.rings) this.rings.push(new RingView(this, r, this.res));
    for (const p of arenaDef.pillars) this.pillars.push(new PillarView(this, p));
    for (const b of arenaDef.bumpers) this.bumpers.push(new BumperView(this, b, this.res));
    for (const w of arenaDef.walls ?? []) this.walls.push(new WallSegmentView(this, w, WORLD_WIDTH));
    for (const o of arenaDef.obstacles ?? []) this.obstacles.push(new ObstacleView(this, o));
    for (const c of arenaDef.crates ?? []) this.crates.push(new CrateView(this, c));
    (arenaDef.portals ?? []).forEach((pt, i) => this.portals.push(new PortalView(this, pt, i)));
    this.launcher = new LauncherView(this, arenaDef.launch, this.res);
    this.aimView = new AimView(this, this.aimCfg);
    this.orbView = new OrbView(this, this.gameData.rules.maxActiveOrbs, this.res);
    this.fxLayer = new FxLayer(this, new Rng(Date.now() ^ 0x2545f491), this.res);
    this.sfx = new MatchSfx(audio, WORLD_WIDTH);
    this.flightFrames = 0;
    this.applyReducedMotion(sceneSettings.reducedMotion);
    this.offBus = [
      gameBus.on('settings:changed', (st) => this.applyReducedMotion(st.reducedMotion)),
      gameBus.on('run:banner', ({ text }) => {
        this.sfx.waveStart();
        // Banner fixo do fim do tempo (decisão 112): o combo fica abaixo da faixa até o fim da run.
        this.fxLayer.fx.bannerShown(text === t('run.bannerClearRest') ? Number.POSITIVE_INFINITY : undefined);
      }),
    ];
    // Diagnóstico só no dev (QA de áudio): log de chaves tocadas e a cena.
    if (import.meta.env.DEV) (globalThis as { __runeslingSfx?: unknown }).__runeslingSfx = { sfx: this.sfx, scene: this };

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.teardown, this);

    void this.startRun();
  }

  /** Talentos (BRF-016) e itens equipados (T-078) do perfil entram na criação da run. */
  private async startRun(): Promise<void> {
    let profile: PlayerProfile | null = null;
    try {
      profile = await getProfile();
    } catch (e) {
      console.warn('[battle] perfil indisponível; run sem talentos e sem gravar', e);
    }
    if (!this.alive) return;
    let loadout = null;
    try {
      loadout = profile ? profile.runLoadout() : null;
    } catch (e) {
      console.warn('[battle] itens indisponíveis; run sem itens', e);
    }
    const talents = profile ? talentBonuses(profile.data().talents, this.gameData) : {};
    const run = new RunController({
      data: this.gameData,
      stageId: this.stageId,
      rng: new Rng(Date.now() >>> 0),
      bus: gameBus,
      bonus: mergeBonus(talents, itemStatBonus(loadout)),
      items: runItemsFrom(loadout, profile?.data().items.equipped, this.gameData),
      recordRun: (r) => (profile ? profile.recordRun(r) : Promise.resolve()),
      addItems: (items) => (profile ? profile.addItems(items) : Promise.resolve()),
      realtime: this.mode === 'realtime' ? loadRealtimeDef() : undefined,
      cooldownMult: runCooldownMult(talents, loadout),
      // Auto-play (T-157, decisão 129): só em fase já vencida; o estado ligado fica lembrado no perfil.
      autoAllowed: profile ? isWon(this.stageId, profile.data().stages) : false,
      autoOn: profile?.data().settings.autoPlay === true,
      // Decisão 131 (T-160): 2× em fase vencida; 4× com o capítulo concluído.
      maxSpeed: profile ? stageMaxSpeed(this.stageId, profile.data().stages, this.gameData) : 1,
    });
    this.run = run;
    this.lastTurn = run.state.turn;
    this.syncEnemies(0);
  }

  private teardown(): void {
    this.alive = false;
    for (const off of this.offBus) off();
    this.offBus = [];
    this.run?.dispose();
    this.run = null;
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
  }

  // ---------- Mira: arrasto em qualquer ponto do canvas ----------
  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.run?.canAim()) return;
    this.drag = { sx: p.worldX, sy: p.worldY, cx: p.worldX, cy: p.worldY };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.drag) return;
    this.drag.cx = p.worldX;
    this.drag.cy = p.worldY;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.aimView.hide();
    const run = this.run;
    if (!run?.canAim()) return;
    d.cx = p.worldX;
    d.cy = p.worldY;
    const aim = aimAngle(d.sx, d.sy, d.cx, d.cy, this.aimCfg, this.aim);
    if (!aim) return; // puxão curto cancela
    if (run.launch(aim.angle, aim.power) && !run.realtime) {
      this.orbView.reset();
      this.flightFrames = 0;
    }
  }

  /** "Reduzir movimento" (T-049): fx, squash dos inimigos e dos orbes. */
  private applyReducedMotion(on: boolean): void {
    this.reducedMotion = on;
    this.fxLayer.fx.setReducedMotion(on);
    this.orbView.setReducedMotion(on);
    for (const v of this.enemies.values()) v.setReducedMotion(on);
  }

  // ---------- Laço ----------
  override update(time: number, delta: number): void {
    const run = this.run;
    let frames = 0;
    if (run && run.state.turn !== this.lastTurn) {
      this.sfx.beginFrame();
      this.readCombat(); // Recolher (fora do laço)
    }
    if (run && !run.paused) {
      this.acc += delta;
      while (this.acc >= FRAME_MS && frames < MAX_FRAMES_PER_UPDATE) {
        this.acc -= FRAME_MS;
        frames++;
        // Fora do voo frame() não roda step(): os buffers são do último passo e não podem ser relidos.
        const flying = run.simulating;
        run.frame();
        this.sfx.beginFrame();
        if (flying) {
          this.readPhysicsHits();
          this.readCombat();
        }
      }
      if (frames === MAX_FRAMES_PER_UPDATE) this.acc = 0;
    } else {
      this.acc = 0;
    }

    this.arena.update(time, frames);
    for (const r of this.rings) r.update(time, frames);
    for (const b of this.bumpers) b.update(frames);
    for (const w of this.walls) w.update(frames);
    for (const o of this.obstacles) o.update(frames);
    for (const p of this.portals) p.update(time, frames);
    if (run) {
      const live = run.match.engine.getArena();
      for (let i = 0; i < this.bumpers.length; i++) {
        const bp = live.bumpers[i];
        if (bp?.move) this.bumpers[i]!.setPosition(bp.x, bp.y);
      }
      const crates = live.crates;
      if (crates) for (let i = 0; i < this.crates.length; i++) this.crates[i]!.sync(crates[i]?.hp ?? 0);
    }
    for (const c of this.crates) c.update(frames);
    for (const p of this.pillars) p.update(frames);
    this.updateFx(frames);
    if (!run) return;

    this.syncEnemies(frames);
    this.orbView.update(run.match.engine, frames);
    const rt = run.state.realtime;
    this.launcher.setLoaded(rt ? run.canFire() : run.state.phase === 'aim');
    if (rt) this.launcher.setCooldown(rt.fireCdMax > 0 ? rt.fireCd / rt.fireCdMax : 0);

    const d = this.drag;
    if (d && run.canAim()) {
      const aim = aimAngle(d.sx, d.sy, d.cx, d.cy, this.aimCfg, this.aim);
      if (aim) {
        const l = run.match.arenaDef.launch;
        const bounces = run.state.previewBounces >= 2 ? 2 : 1;
        this.aimView.show(l.x, l.y, aim.angle, bounces, d.sx, d.sy, time, run.match.engine.getArena());
      } else {
        this.aimView.hide();
      }
    } else {
      if (d) this.drag = null; // pausa/draft durante o arrasto cancela a mira
      this.aimView.hide();
    }
  }

  /** Último frame lógico: acende bumpers/pilar/anel, squash dos orbes, sons e partículas espectrais. */
  private readPhysicsHits(): void {
    const run = this.run;
    if (!run) return;
    const engine = run.match.engine;
    const fx = this.fxLayer.fx;
    const combo = run.state.turnCombo;
    for (let i = 0; i < engine.eventsCount; i++) {
      const ev = engine.getEvent(i);
      let ghost = false;
      switch (ev.type) {
        case 'bumperHit':
          if (ev.segment >= 0) this.walls[ev.segment]?.flash();
          else this.bumpers[ev.index]?.flash();
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'pillarHit':
          this.pillars[ev.index]?.flash();
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'wallHit':
          if (ev.segment >= 0) this.walls[ev.segment]?.flash();
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'floorHit':
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'crateHit':
        case 'crateBreak':
          this.crates[ev.index]?.flash();
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'obstacleHit':
          this.obstacles[ev.index]?.flash();
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'portalPass':
          this.portals[ev.index]?.flash();
          break;
        case 'ceilingHit':
          this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          if (ev.cloneId >= 0) fx.onSpectral(ev.x, ev.y); // clone do Eco do Teto
          break;
        case 'enemyHit':
          ghost = this.isPierce(ev.ballId);
          if (ghost && !ev.blocked) fx.onSpectral(ev.x, ev.y);
          else this.orbView.impact(ev.ballId, SQUASH_KICK.orb);
          break;
        case 'ringPass': {
          const ring = this.rings[ev.index];
          if (ring) ring.flash();
          const def = run.match.arenaDef.rings[ev.index];
          if (def) fx.onRingPass(def.x, def.y);
          break;
        }
      }
      this.sfx.physics(ev, combo, ghost);
    }
    // Rastro espectral do Orbe Fantasma.
    if (++this.flightFrames % SPECTRAL_TRAIL_FRAMES === 0) {
      for (let i = 0; i < engine.activeCount; i++) {
        const b = engine.getBall(i);
        if (b.pierce) fx.onSpectral(b.x, b.y);
      }
    }
  }

  private isPierce(ballId: number): boolean {
    const engine = this.run!.match.engine;
    for (let i = 0; i < engine.activeCount; i++) {
      const b = engine.getBall(i);
      if (b.id === ballId) return b.pierce;
    }
    return false;
  }

  /** Eventos de saída do CombatResolver → efeitos (decisão 21). */
  private readCombat(): void {
    const run = this.run;
    if (!run) return;
    const ended = run.state.turn !== this.lastTurn;
    this.lastTurn = run.state.turn;
    const combat = run.match.combat;
    const fx = this.fxLayer.fx;
    const combo = run.state.turnCombo;
    for (let i = 0; i < combat.eventsCount; i++) {
      const ev = combat.getEvent(i);
      fx.onCombat(ev, this);
      this.sfx.combat(ev, combo);
    }
    // Nuvem de esporos do Cogumelo-Avô (T-128): explosão extra fora do buffer do CombatResolver.
    for (const ev of run.match.extraEvents) {
      fx.onCombat(ev, this);
      this.sfx.combat(ev, combo);
    }
    // Contador de combo (T-048, pontos do AG09): cobre o fim do voo e o Recolher.
    fx.combo(run.state.turnCombo);
    if (ended) fx.comboEnd();
  }

  /** Avança e desenha os efeitos; a tremida desloca a câmera em torno do centro do mundo. */
  private updateFx(frames: number): void {
    const fx = this.fxLayer.fx;
    const wasShaking = fx.shake.active;
    fx.step(frames);
    this.fxLayer.render();
    if (wasShaking || fx.shake.active) {
      this.cameras.main.centerOn(WORLD_WIDTH / 2 + fx.shake.ox, WORLD_HEIGHT / 2 + fx.shake.oy);
    }
  }

  // ---------- FxTargets ----------
  radius(enemyId: number): number {
    return this.enemies.get(enemyId)?.radius ?? 0;
  }

  hit(enemyId: number, squash: boolean): void {
    this.enemies.get(enemyId)?.hit(squash);
  }

  impact(enemyId: number, strength: number): void {
    this.enemies.get(enemyId)?.impact(strength);
  }

  rimColor(typeId: string): number {
    let c = this.rimCache.get(typeId);
    if (c === undefined) {
      const def = this.gameData.enemies[typeId];
      const pal = (def && ENEMY_PALETTES[def.spriteKey]) || DEFAULT_ENEMY_PALETTE;
      c = parseInt(pal.rim.slice(1), 16);
      this.rimCache.set(typeId, c);
    }
    return c;
  }

  /** Cria/atualiza/descarta as views pelos ids dos inimigos vivos (varredura por marca, sem alocar). */
  private syncEnemies(frames: number): void {
    const run = this.run;
    if (!run) return;
    const mark = ++this.sweep;
    for (const en of run.state.enemies) {
      let v = this.enemies.get(en.id);
      if (!v) {
        v = new EnemyView(this, en, this.res, this.reducedMotion, run.realtime !== null);
        this.enemies.set(en.id, v);
      } else {
        v.update(en, frames);
      }
      v.seen = mark;
    }
    if (this.enemies.size === run.state.enemies.length) return;
    for (const [id, v] of this.enemies) {
      if (v.seen !== mark) {
        v.destroy();
        this.enemies.delete(id);
      }
    }
  }
}
