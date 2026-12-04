/**
 * RunController: liga a Match ao `gameBus` (TS puro, sem Phaser). A BattleScene só desenha e repassa a mira.
 * Emite `run:state` (só quando algo do HUD muda), `run:intro`/`run:introEnd` (tempo real), `run:banner`, `draft:open`, `run:itemDrop` e `run:ended`;
 * ouve `ui:toggleSpeed`, `ui:recall`, `ui:pickPerk`, `ui:pause` e `ui:toggleAuto`.
 * Auto-play (T-157, decisão 129): com o AUTO ligado o piloto (`autoplay.ts`) atira e escolhe o Draft
 * (`run:autoPick`, sem `draft:open`); `run:auto` ao ligar/desligar.
 */
import type { EventBus } from '../core/EventBus';
import type { GameEvents, ItemDrop, RunPhase as UiPhase, RunSpeed, RunState as UiRunState } from '../core/events';
import { loadAutoplayDef, type AutoplayDef, type GameData, type RealtimeDef, type StageContentDef } from '../data/types';
import { loadedProfile, type PlayerProfile, type RunResult } from '../meta/profile';
import { t } from '../ui/strings';
import { aimConfigFromRules } from './aim';
import { AutoPilot } from './autoplay';
import type { RunItems } from './loadout';
import { Match } from './Match';
import { introSec, orbsPerShot, realtimeTiming } from './realtime';
import { Rng, type RandomSource } from './rng';
import { finalGold, type RunPhase, type RunState, type TalentBonus } from './RunState';

export function uiPhase(phase: RunPhase): UiPhase {
  return phase === 'won' || phase === 'lost' ? 'ended' : phase;
}

/** Ouro mostrado no HUD: ouro bruto × multiplicador (sem o bônus de vitória). */
export function hudGold(state: RunState): number {
  return Math.round(state.gold * state.goldMult);
}

/**
 * Snapshot `run:state` a partir do estado da run. Tempo real (`realtime` + orbes voando): relógio/XP,
 * orbes por disparo e fase 'flight' enquanto há orbes (Recolher ativo).
 */
export function toUiRunState(
  state: RunState,
  totalWaves: number,
  speed: RunSpeed,
  realtime?: { cfg: RealtimeDef; data: GameData; orbsFlying: boolean },
): UiRunState {
  const rt = state.realtime;
  if (rt && realtime) {
    return {
      ...toUiRunState(state, totalWaves, speed),
      orbs: orbsPerShot(state, realtime.data, realtime.cfg),
      phase: state.phase === 'aim' && realtime.orbsFlying ? 'flight' : uiPhase(state.phase),
      clock: Math.floor(rt.clock),
      level: rt.level,
      xp: rt.xp,
      xpNext: rt.xpNext,
    };
  }
  return {
    hp: state.hp,
    maxHp: state.maxHp,
    atk: state.atk,
    orbs: state.orbs,
    crit: state.critChance,
    perks: [...state.perkOrder],
    wave: state.wave,
    totalWaves,
    gold: hudGold(state),
    speed,
    phase: uiPhase(state.phase),
  };
}

/** Texto do banner da onda: chefe/mini-chefe pelo nome do JSON; senão "ONDA n/total". */
export function waveBanner(data: GameData, chapter: StageContentDef, wave: number): string {
  const fixed = chapter.fixedSpawns[String(wave)];
  const bossId = fixed?.find((id) => data.enemies[id]?.isBoss);
  if (bossId) {
    const name = data.enemies[bossId]!.name.toUpperCase();
    return t(wave >= chapter.totalWaves ? 'run.bannerBoss' : 'run.bannerMiniBoss', { name });
  }
  return t('run.bannerWave', { wave, total: chapter.totalWaves });
}

/** Guarda os campos do último `run:state` emitido para saber se mudou (sem alocar por frame). */
export class HudTracker {
  private hp = NaN;
  private maxHp = NaN;
  private atk = NaN;
  private orbs = NaN;
  private crit = NaN;
  private perkCount = -1;
  private wave = NaN;
  private gold = NaN;
  private speed = NaN;
  private phase = '';
  private clock = NaN;
  private xp = NaN;
  private level = NaN;
  private flying = false;

  /** Verdadeiro se algum campo mudou desde a última chamada (e memoriza os novos valores). */
  update(state: RunState, speed: RunSpeed, orbsFlying = false): boolean {
    const gold = hudGold(state);
    const phase = uiPhase(state.phase);
    const rt = state.realtime;
    const clock = rt ? Math.floor(rt.clock) : 0;
    const xp = rt ? rt.xp : 0;
    const level = rt ? rt.level : 0;
    if (
      clock === this.clock &&
      xp === this.xp &&
      level === this.level &&
      orbsFlying === this.flying &&
      state.hp === this.hp &&
      state.maxHp === this.maxHp &&
      state.atk === this.atk &&
      state.orbs === this.orbs &&
      state.critChance === this.crit &&
      state.perkOrder.length === this.perkCount &&
      state.wave === this.wave &&
      gold === this.gold &&
      speed === this.speed &&
      phase === this.phase
    ) {
      return false;
    }
    this.hp = state.hp;
    this.maxHp = state.maxHp;
    this.atk = state.atk;
    this.orbs = state.orbs;
    this.crit = state.critChance;
    this.perkCount = state.perkOrder.length;
    this.wave = state.wave;
    this.gold = gold;
    this.speed = speed;
    this.phase = phase;
    this.clock = clock;
    this.xp = xp;
    this.level = level;
    this.flying = orbsFlying;
    return true;
  }
}

export interface RunControllerOptions {
  data: GameData;
  /**
   * Fase da run (`data.stages`, contrato M10). No tempo real o `RunResult` leva o `stageId` (vitória marca a fase);
   * no modo por ondas (`?modo=ondas`, Cripta antiga) não, e as fases do perfil ficam intactas.
   */
  stageId: string;
  rng: RandomSource;
  bus: EventBus<GameEvents>;
  bonus?: TalentBonus;
  /** Itens equipados (T-078). */
  items?: RunItems;
  /** Grava o resultado no perfil (ex.: `profile.recordRun`). */
  recordRun: (result: RunResult) => Promise<void>;
  /** Soma os drops da run ao inventário (ex.: `profile.addItems`); chamado junto com `recordRun`. */
  addItems?: (items: ItemDrop[]) => Promise<void>;
  /**
   * Onde ler/gravar a velocidade (T-090): a run começa em `settings.runSpeed` e grava ao alternar.
   * Omitido → o perfil único, se já carregou; null → sem perfil (começa em 1×, não grava).
   */
  profile?: SpeedProfile | null;
  /** Modo tempo real (T-091): padrão do jogo; omitido = modo por ondas (`?modo=ondas`). */
  realtime?: RealtimeDef | undefined;
  /** `cooldownMult` inicial da run (`runCooldownMult` de talento + Botas); omitido = 1. */
  cooldownMult?: number | undefined;
  /** Auto-play (T-157, decisão 129): a run aceita o AUTO (fase já vencida). Omitido = false. */
  autoAllowed?: boolean;
  /** AUTO ligado no início (só vale com `autoAllowed`). */
  autoOn?: boolean;
  /** Números do piloto; omitido = `autoplay.json`. */
  autoplay?: AutoplayDef;
  /** Acaso do piloto (separado do Rng do jogo); omitido = semente aleatória. */
  autoRng?: RandomSource;
  /**
   * Maior velocidade liberada nesta run (decisão 131): o botão cicla só até ela e a velocidade
   * lembrada acima dela cai para ela. Omitido = 4 (todas).
   */
  maxSpeed?: RunSpeed;
}

/** Velocidades do botão, na ordem do ciclo (decisão 130); o índice casa com `rules.speed.multipliers`. */
export const RUN_SPEEDS: readonly RunSpeed[] = [1, 2, 4];

/** Valor salvo → velocidade válida limitada a `max` (save antigo ou inválido → 1×). */
export function clampRunSpeed(v: unknown, max: RunSpeed): RunSpeed {
  const s: RunSpeed = v === 4 || v === 2 ? v : 1;
  return s > max ? max : s;
}

/** O que a run usa do perfil para a velocidade salva. */
export type SpeedProfile = Pick<PlayerProfile, 'data' | 'updateSettings'>;

export class RunController {
  readonly match: Match;
  readonly chapter: StageContentDef;
  readonly realtime: RealtimeDef | null;
  readonly stageId: string;
  speed: RunSpeed = 1;
  /** Decisão 131: teto do ciclo de velocidade nesta run. */
  readonly maxSpeed: RunSpeed;
  paused = false;
  /** Auto-play: a run aceita o AUTO / o AUTO está ligado. */
  readonly autoAllowed: boolean;
  autoOn = false;
  private readonly pilot: AutoPilot | null = null;
  private readonly autoplay: AutoplayDef | null = null;
  private readonly data: GameData;
  private readonly bus: EventBus<GameEvents>;
  private readonly recordRun: (result: RunResult) => Promise<void>;
  private readonly addItems: ((items: ItemDrop[]) => Promise<void>) | undefined;
  private readonly profile: SpeedProfile | null;
  private readonly hud = new HudTracker();
  private readonly offs: (() => void)[] = [];
  private lastWave = 0;
  /** Banner "Derrote os inimigos restantes" já emitido (decisão 112). */
  private clearRestShown = false;
  private draftOpened = false;
  private ending = false;
  private disposed = false;
  /** Tempo real: frames (60 Hz) que a revelação de drop ainda segura a simulação (T-097). */
  private dropHoldFrames = 0;
  private readonly dropHoldMax: number;
  /**
   * Tempo real: frames (60 Hz, s reais) que a abertura da fase ainda segura a partida (T-155, decisão 128).
   * A Match não anda: relógio, nascimentos, tiro, recarga e XP parados. A pausa também segura.
   */
  private introFrames = 0;
  /** Resolve quando `run:ended` foi emitido (ou a run foi descartada). */
  ended: Promise<void> = Promise.resolve();

  constructor(opts: RunControllerOptions) {
    this.data = opts.data;
    this.bus = opts.bus;
    this.recordRun = opts.recordRun;
    this.addItems = opts.addItems;
    this.profile = opts.profile === undefined ? loadedProfile() : opts.profile;
    this.maxSpeed = opts.maxSpeed === 1 || opts.maxSpeed === 2 ? opts.maxSpeed : 4;
    this.speed = clampRunSpeed(this.profile?.data().settings.runSpeed, this.maxSpeed);
    this.stageId = opts.stageId;
    this.realtime = opts.realtime ?? null;
    this.dropHoldMax = this.realtime ? Math.round(realtimeTiming(this.realtime).dropRevealHoldSec * 60) : 0;
    this.match = new Match(opts.data, opts.stageId, opts.rng, opts.bonus ?? {}, opts.items, {
      ...(this.realtime ? { realtime: this.realtime } : {}),
      ...(opts.cooldownMult !== undefined ? { cooldownMult: opts.cooldownMult } : {}),
    });
    this.chapter = this.match.stage;
    this.autoAllowed = opts.autoAllowed === true;
    if (this.autoAllowed) {
      this.autoplay = opts.autoplay ?? loadAutoplayDef();
      const hand = opts.autoRng ?? new Rng((Math.random() * 0x100000000) >>> 0);
      this.pilot = new AutoPilot(this.autoplay.skill, hand, aimConfigFromRules(opts.data));
      this.autoOn = opts.autoOn === true;
    }
    const bus = opts.bus;
    this.offs.push(
      bus.on('ui:toggleSpeed', () => this.toggleSpeed()),
      bus.on('ui:recall', () => this.recall()),
      bus.on('ui:pickPerk', ({ perkId }) => {
        if (this.paused || !this.match.pickPerk(perkId)) return;
        this.draftOpened = false;
        this.sync();
      }),
      bus.on('ui:pause', ({ paused }) => {
        this.paused = paused;
        if (!paused && this.autoOn) this.sync(); // Draft que ficou para depois da pausa
      }),
      bus.on('ui:toggleAuto', ({ on }) => this.setAuto(on)),
      bus.on('ui:dropClosed', () => {
        this.dropHoldFrames = 0;
      }),
    );
    // Estado inicial do AUTO para a UI (T-157): o botão acende certo.
    if (this.autoAllowed) this.bus.emit('run:auto', { on: this.autoOn });
    this.sync();
    if (this.realtime) {
      const sec = introSec(this.realtime);
      this.introFrames = Math.round(sec * 60);
      if (this.introFrames > 0) {
        const boss = this.match.arrivalEnemy('boss') !== null || this.match.arrivalEnemy('miniboss') !== null;
        this.bus.emit('run:intro', { stageId: this.stageId, boss, durationSec: sec });
      }
    }
  }

  get state(): RunState {
    return this.match.state;
  }

  get isEnded(): boolean {
    return this.ending;
  }

  /** Pode começar/continuar a mirar. */
  canAim(): boolean {
    return (
      !this.paused &&
      !this.disposed &&
      this.introFrames === 0 &&
      this.dropHoldFrames === 0 &&
      this.match.state.phase === 'aim'
    );
  }

  /** Tempo real: a abertura da fase está segurando a partida (T-155). */
  get inIntro(): boolean {
    return this.introFrames > 0;
  }

  /** Tempo real: a revelação de drop está segurando a simulação. */
  get holdingForDrop(): boolean {
    return this.dropHoldFrames > 0;
  }

  launch(angle: number, power: number): boolean {
    if (!this.canAim() || !this.match.launch(angle, power)) return false;
    this.sync();
    return true;
  }

  /** Tempo real: a simulação corre (fora do Draft, da pausa e do fim). Por ondas: em voo. */
  get simulating(): boolean {
    return (
      !this.paused &&
      !this.disposed &&
      this.introFrames === 0 &&
      this.dropHoldFrames === 0 &&
      this.match.state.phase === (this.realtime ? 'aim' : 'flight')
    );
  }

  /** Disparo pronto agora (tempo real: recarga zerada). */
  canFire(): boolean {
    return this.canAim() && this.match.canFire();
  }

  /** Um frame lógico (60 Hz). No-op fora do voo (tempo real: fora da fase de jogo) ou em pausa. */
  frame(): void {
    if (this.introFrames > 0) {
      if (this.paused || this.disposed) return;
      this.introFrames--;
      if (this.introFrames === 0) this.bus.emit('run:introEnd', {});
      return;
    }
    if (this.dropHoldFrames > 0 && !this.paused && !this.disposed) {
      this.dropHoldFrames--;
      return;
    }
    if (!this.simulating) return;
    const mults = this.data.rules.speed.multipliers;
    const k = mults[RUN_SPEEDS.indexOf(this.speed)]!;
    const pilot = this.autoOn ? this.pilot : null;
    if (pilot && this.canFire()) {
      const shot = pilot.decide(this.match.state.enemies, this.match.arenaDef.launch);
      if (shot) this.launch(shot.angle, shot.power);
    }
    const inAim = this.match.state.phase === 'aim';
    this.match.step(k);
    // Sinais do Cap. 2 (T-165) para VFX/UI/áudio.
    for (const c of this.match.takeEnemyCues()) this.bus.emit(c.name, c.payload as never);
    // Relógio do piloto em tempo de jogo: a 2× a reação passa em metade do tempo real (a 4×, em 1/4).
    if (pilot && inAim) pilot.tick(k / mults[0]! / 60);
    this.sync();
  }

  /** Liga/desliga o AUTO (ignorado sem `autoAllowed`); emite `run:auto` ao mudar. */
  setAuto(on: boolean): void {
    if (!this.autoAllowed || this.disposed || on === this.autoOn) return;
    this.autoOn = on;
    this.pilot?.reset();
    this.bus.emit('run:auto', { on });
    if (on) this.sync(); // Draft já aberto: o piloto escolhe agora
  }

  /** Recolher: só no modo por ondas (decisão 88). */
  recall(): void {
    if (this.realtime || this.paused || this.disposed || this.match.state.phase !== 'flight') return;
    this.match.recall();
    this.sync();
  }

  toggleSpeed(): void {
    if (this.disposed) return;
    // Ciclo 1 → 2 → 4 → 1 (decisão 130), só até `maxSpeed` (decisão 131).
    const next = RUN_SPEEDS[RUN_SPEEDS.indexOf(this.speed) + 1];
    const speed: RunSpeed = next !== undefined && next <= this.maxSpeed ? next : 1;
    if (speed === this.speed) return;
    this.speed = speed;
    void this.profile?.updateSettings({ runSpeed: this.speed }).catch((e: unknown) => {
      console.warn('[run] falha ao gravar a velocidade', e);
    });
    this.sync();
  }

  /** Remove os ouvintes do bus; eventos pendentes desta run não são mais emitidos. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.offs) off();
    this.offs.length = 0;
  }

  /** Reage às mudanças de fase/onda e emite o que mudou. */
  private sync(): void {
    if (this.disposed) return;
    const s = this.match.state;
    const rt = this.realtime;
    if (s.phase === 'draft' && this.autoOn && !this.paused && this.autoplay) {
      const perkId = this.pilot!.chooseDraft(s.draftOptions, s, this.autoplay.draft); // jogo: sorteio (decisão 132)
      if (this.match.pickPerk(perkId)) {
        this.draftOpened = false;
        this.bus.emit('run:autoPick', { perkId });
      }
    }
    const flying = this.match.engine.activeCount > 0;
    if (this.hud.update(s, this.speed, rt !== null && flying)) {
      const extra = rt ? { cfg: rt, data: this.data, orbsFlying: flying } : undefined;
      this.bus.emit('run:state', toUiRunState(s, this.chapter.totalWaves, this.speed, extra));
    }
    for (const d of this.match.takeDrops()) {
      // Tempo real: a revelação pausa a simulação como o Draft (fim de run não precisa).
      if (rt && s.phase !== 'won' && s.phase !== 'lost') this.dropHoldFrames = this.dropHoldMax;
      this.bus.emit('run:itemDrop', { items: d.items.map((it) => ({ itemId: it.itemId, rarity: it.rarity })), source: d.source });
    }
    if (s.phase === 'draft') {
      if (!this.draftOpened) {
        this.draftOpened = true;
        this.bus.emit('draft:open', { choices: [...s.draftOptions] });
      }
      return; // banner da nova onda só depois da escolha
    }
    if (s.phase === 'won' || s.phase === 'lost') {
      if (!this.ending) this.ended = this.finish();
      return;
    }
    if (rt) {
      const arrival = this.match.takeArrival();
      const id = arrival ? this.match.arrivalEnemy(arrival) : null;
      if (arrival && id) {
        const name = this.data.enemies[id]!.name.toUpperCase();
        this.bus.emit('run:banner', { text: t(arrival === 'boss' ? 'run.bannerBoss' : 'run.bannerMiniBoss', { name }) });
      }
      if (!this.clearRestShown && this.match.timeUp) {
        this.clearRestShown = true;
        this.bus.emit('run:banner', { text: t('run.bannerClearRest') });
      }
      return;
    }
    if (s.phase === 'aim' && s.wave !== this.lastWave) {
      this.lastWave = s.wave;
      this.bus.emit('run:banner', { text: waveBanner(this.data, this.chapter, s.wave) });
    }
  }

  private async finish(): Promise<void> {
    this.ending = true;
    const s = this.match.state;
    const won = s.phase === 'won';
    const rtp = s.realtime;
    const result = {
      wave: s.wave,
      won,
      goldEarned: finalGold(s, this.data),
      timeSec: rtp ? Math.floor(rtp.clock) : 0,
      level: rtp ? rtp.level : 1,
      kills: s.kills,
      bossDefeated: this.match.bossDefeated,
    };
    const stageId = rtp && this.data.stages[this.stageId] ? this.stageId : undefined;
    const items: ItemDrop[] = this.match.itemDrops.map((it) => ({ itemId: it.itemId, rarity: it.rarity }));
    try {
      await this.recordRun(stageId === undefined ? result : { ...result, stageId });
    } catch (e) {
      console.warn('[run] falha ao gravar o resultado', e);
    }
    if (items.length > 0 && this.addItems) {
      try {
        await this.addItems(items);
      } catch (e) {
        console.warn('[run] falha ao gravar os itens', e);
      }
    }
    if (!this.disposed) this.bus.emit('run:ended', { ...result, items });
  }
}
