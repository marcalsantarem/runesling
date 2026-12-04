/**
 * CombatResolver (GDD §2.1 passo 5, §3.3, §4, §4.5). TS puro, sem Phaser, RNG injetado.
 * Consome os PhysicsEvent do step(), aplica dano/perks/mortes e o fim de turno, e escreve
 * eventos de saída num buffer reutilizado (sem alocação em regime).
 */
import type { EnemyBehavior, GameData, ItemSchool, PerkId, PerkParamsById, StageContentDef } from '../data/types';
import type { PhysicsEngine } from './PhysicsEngine';
import type { RandomSource } from '../match/rng';
import { cooldownMultAfterArcaneFlow, emptyRunItems, num, str, type LegendaryEffectId, type LegendaryParams, type RunItems } from '../match/loadout';
import { addEnemy, hasPerk, type EnemyState, type RunState } from '../match/RunState';

export type CombatEventType =
  | 'damage'
  | 'blocked'
  | 'kill'
  | 'explosion'
  | 'chain'
  | 'barrierHit'
  | 'shot'
  | 'heal'
  | 'goldGain';

export type CombatSource = 'orb' | 'splash' | 'chain' | 'shock' | 'golem' | 'supernova' | 'ignite' | 'enemy' | 'none';

/** Fontes de dano de área (T-152): sofrem a `aoeResist` do alvo. Orbe direto e queimadura (ignite) não. */
export function isAreaSource(source: CombatSource): boolean {
  return source === 'splash' || source === 'chain' || source === 'shock' || source === 'golem' || source === 'supernova';
}

/**
 * Evento de saída (objeto reutilizado: copie antes da próxima limpeza do buffer).
 * - damage: enemyId, amount, crit, source, x/y do alvo.
 * - blocked: enemyId (escudo frontal), x/y.
 * - kill: enemyId, typeId, x/y.
 * - explosion: x/y, radius, source (golem/supernova/splash/shock).
 * - chain: enemyId (alvo), x/y → x2/y2.
 * - blocked também com enemyId -1: tiro de atirador anulado na barreira (shotBlockChance), x/y na barreira.
 * - barrierHit: enemyId, amount (dano na barreira), x/y.
 * - shot: enemyId (atirador), amount, x/y → x2/y2 (ponto de lançamento).
 * - heal: enemyId (aliado), amount, x/y (clérigo) → x2/y2 (aliado).
 * - goldGain: enemyId, amount (ouro bruto), x/y.
 */
export interface CombatEvent {
  type: CombatEventType;
  enemyId: number;
  typeId: string;
  amount: number;
  crit: boolean;
  source: CombatSource;
  x: number;
  y: number;
  x2: number;
  y2: number;
  radius: number;
}

export type TurnOutcome = 'continue' | 'won' | 'lost';

function makeEvent(): CombatEvent {
  return { type: 'damage', enemyId: -1, typeId: '', amount: 0, crit: false, source: 'none', x: 0, y: 0, x2: 0, y2: 0, radius: 0 };
}

const INITIAL_EVENTS = 128;

/** Tempos do tempo real usados por `advanceRealtime` (de `realtime.json`). */
export interface RealtimeTimers {
  /** Só o movimento: velocidade = advancePx / secondsPerTurn. */
  readonly secondsPerTurn: number;
  /** Ciclo completo do tiro de atirador (s). */
  readonly shooterSec: number;
  /** Ciclo completo da invocação (s). */
  readonly summonSec: number;
}

export class CombatResolver {
  readonly state: RunState;
  private readonly data: GameData;
  private readonly chapter: StageContentDef;
  private readonly rng: RandomSource;
  private readonly events: CombatEvent[] = [];
  private eventCount = 0;
  /** Buffer de inimigos gerados durante a cadeia de mortes (reutilizado). */
  private readonly pendingSpawns: { typeId: string; x: number; y: number }[] = [];
  private pendingCount = 0;
  /** Itens da run (T-078): dano por escola, bloqueio de tiro, Lendários. */
  readonly items: RunItems;
  private readonly lg: RunItems['legendary'];
  /** Tipos de mini-chefe do capítulo (chefes das ondas fixas antes da última). */
  private readonly minibossIds: ReadonlySet<string>;
  /** Quiques e impactos por orbe (id) no voo atual; zerados no lançamento. */
  private readonly orbBounces = new Map<number, number>();
  private readonly orbHits = new Map<number, number>();
  /** Contexto do impacto de orbe em resolução (para onDamageCalc/onEnemyHit). */
  private curBounces = 0;
  private curHits = 0;
  private bumperHeals = 0;
  private ceilingHeals = 0;
  /** Tempo real (T-097): duração da queimadura (ticks) e do Choque (s). null = modo por ondas. */
  private rtStatus: { burnTicks: number; shockSec: number } | null = null;

  constructor(state: RunState, data: GameData, chapter: StageContentDef, rng: RandomSource, items: RunItems = emptyRunItems()) {
    this.state = state;
    this.data = data;
    this.chapter = chapter;
    this.rng = rng;
    this.items = items;
    this.lg = items.legendary;
    const mini = new Set<string>();
    for (const [wave, ids] of Object.entries(chapter.fixedSpawns)) {
      if (Number(wave) >= chapter.totalWaves) continue;
      for (const id of ids) if (data.enemies[id]?.isBoss) mini.add(id);
    }
    this.minibossIds = mini;
    for (let i = 0; i < INITIAL_EVENTS; i++) this.events.push(makeEvent());
  }

  /** Params do Lendário ativo (undefined se não equipado). */
  legendary(id: LegendaryEffectId): LegendaryParams | undefined {
    return this.lg[id];
  }

  /** Multiplicador do dano dos efeitos das runas da escola (1 + schoolDamage). */
  schoolMult(school: ItemSchool): number {
    return 1 + (this.items.schoolDamage[school] ?? 0);
  }

  /** Cura a barreira até o máximo; devolve o quanto curou. */
  private healBarrier(amount: number): number {
    const s = this.state;
    const before = s.hp;
    s.hp = Math.min(s.maxHp, s.hp + amount);
    return s.hp - before;
  }

  /** Orbes extras do lançamento (Lendário launch_extra_orb). Consome RNG só se equipado. */
  launchBonusOrbs(): number {
    const p = this.lg.launch_extra_orb;
    if (!p) return 0;
    return this.rng.next() < num(p, 'chance') ? num(p, 'orbBonus') : 0;
  }

  // ---------- Buffer de saída ----------
  get eventsCount(): number {
    return this.eventCount;
  }

  getEvent(i: number): CombatEvent {
    return this.events[i]!;
  }

  clearEvents(): void {
    this.eventCount = 0;
  }

  private emit(type: CombatEventType, x: number, y: number): CombatEvent {
    if (this.eventCount >= this.events.length) {
      const n = this.events.length;
      for (let i = 0; i < n; i++) this.events.push(makeEvent());
    }
    const e = this.events[this.eventCount++]!;
    e.type = type;
    e.enemyId = -1;
    e.typeId = '';
    e.amount = 0;
    e.crit = false;
    e.source = 'none';
    e.x = x;
    e.y = y;
    e.x2 = x;
    e.y2 = y;
    e.radius = 0;
    return e;
  }

  private params<K extends PerkId>(id: K): Readonly<PerkParamsById[K]> {
    return this.data.perks[id].params;
  }

  findEnemy(id: number): EnemyState | null {
    const list = this.state.enemies;
    for (let i = 0; i < list.length; i++) if (list[i]!.id === id) return list[i]!;
    return null;
  }

  // ---------- Perks: onAcquire ----------
  /** Registra a runa e aplica efeitos onAcquire. */
  acquirePerk(id: PerkId): void {
    const s = this.state;
    s.perks[id] = (s.perks[id] ?? 0) + 1;
    s.perkOrder.push(id);
    switch (id) {
      case 'storm_orb': {
        const p = this.params('storm_orb');
        s.orbs += p.orbBonus;
        s.chainChanceBonus += p.chainChanceBonus;
        break;
      }
      case 'molten_core':
        s.atk += this.params('molten_core').atkBonus;
        break;
      case 'arcane_sight': {
        const p = this.params('arcane_sight');
        s.critChance += p.critChanceBonus;
        s.previewBounces = Math.max(s.previewBounces, p.previewBounces);
        break;
      }
      case 'extra_orb':
        s.orbs += this.params('extra_orb').orbBonus;
        break;
      case 'power_surge':
        s.atk += this.params('power_surge').atkBonus;
        break;
      case 'arcane_flow':
        s.cooldownMult = cooldownMultAfterArcaneFlow(s.cooldownMult, this.data);
        break;
      case 'bastion_heal': {
        const p = this.params('bastion_heal');
        s.maxHp += p.maxHpBonus;
        s.hp = Math.min(s.maxHp, s.hp + p.healHp);
        break;
      }
      default:
        break;
    }
  }

  // ---------- Lançamento (onLaunch) ----------
  /** Início do voo: zera combo e Choque; configura ghost_ball e wall_clone no motor. */
  beginTurn(engine: PhysicsEngine): void {
    const s = this.state;
    s.turnCombo = 0;
    s.turnKills = 0;
    this.orbBounces.clear();
    this.orbHits.clear();
    this.bumperHeals = 0;
    this.ceilingHeals = 0;
    for (const en of s.enemies) en.shocked = false;
    if (hasPerk(s, 'ghost_ball')) {
      const p = this.params('ghost_ball');
      if (p.orbIndex < engine.activeCount) engine.getBall(p.orbIndex).pierce = true;
    }
    if (hasPerk(s, 'wall_clone')) {
      const p = this.params('wall_clone');
      engine.setWallClone({ radius: p.cloneRadius, vxMult: p.cloneVxMult, offsetY: p.cloneOffsetYPx });
    } else engine.setWallClone(null);
  }

  // ---------- Eventos de física ----------
  /** Consome os eventos do último engine.step() em ordem, depois resolve mortes. */
  processPhysics(engine: PhysicsEngine): void {
    const n = engine.eventsCount;
    const dmg = this.data.rules.damage;
    for (let i = 0; i < n; i++) {
      const ev = engine.getEvent(i);
      switch (ev.type) {
        case 'enemyHit': {
          const en = this.findEnemy(ev.enemyId);
          if (!en || en.hp <= 0) continue;
          if (ev.blocked) {
            const b = this.emit('blocked', en.x, en.y);
            b.enemyId = en.id;
            continue;
          }
          const bounces = Math.max(this.orbBounces.get(ev.ballId) ?? 0, ev.bounced ? 1 : 0);
          const hits = this.orbHits.get(ev.ballId) ?? 0;
          this.orbHits.set(ev.ballId, hits + 1);
          this.curBounces = bounces;
          this.curHits = hits;
          const ricochet = hasPerk(this.state, 'ricochet_crit') && ev.bounced;
          const table = ricochet ? dmg.ricochetMult * this.schoolMult('spectral') : 1;
          const temp = ev.temp ? dmg.tempCloneMult : 1;
          let raw = this.state.atk * table * temp;
          const fh = this.lg.first_hit_mult;
          if (fh && hits < num(fh, 'hitsPerOrb')) raw *= num(fh, 'damageMult');
          const bm = this.lg.bounce_mult;
          if (bm) raw *= 1 + Math.min(num(bm, 'maxBonus'), num(bm, 'perBounce') * bounces);
          this.applyDamage(en, raw, 'orb');
          break;
        }
        case 'bumperHit': {
          this.countBounce(ev.ballId);
          const bh = this.lg.bumper_heal;
          if (bh && this.bumperHeals < num(bh, 'maxPerTurn')) {
            this.bumperHeals++;
            this.healBarrier(num(bh, 'healHp'));
          }
          if (hasPerk(this.state, 'bumper_shock')) {
            // Parede-bumper (T-171): index -1, o choque sai do ponto de contato.
            const bp = ev.index >= 0 ? engine.getArena().bumpers[ev.index] : undefined;
            if (bp) this.bumperShock(bp.x, bp.y);
            else if (ev.segment >= 0) this.bumperShock(ev.x, ev.y);
          }
          break;
        }
        case 'ceilingHit': {
          const n = this.countBounce(ev.ballId);
          if (ev.cloneId >= 0) this.orbBounces.set(ev.cloneId, n);
          const ch = this.lg.ceiling_heal;
          if (ch && this.ceilingHeals < num(ch, 'maxPerTurn')) {
            this.ceilingHeals++;
            this.healBarrier(num(ch, 'healHp'));
          }
          break;
        }
        case 'wallHit':
        case 'pillarHit':
        case 'crateHit':
        case 'crateBreak':
        case 'obstacleHit':
          this.countBounce(ev.ballId);
          break;
        default:
          break;
      }
    }
    this.processDeaths();
    this.syncArena(engine);
  }

  /** Soma um quique ao orbe; devolve o total. */
  private countBounce(ballId: number): number {
    const n = (this.orbBounces.get(ballId) ?? 0) + 1;
    this.orbBounces.set(ballId, n);
    return n;
  }

  private bumperShock(x: number, y: number): void {
    const p = this.params('bumper_shock');
    const fx = this.emit('explosion', x, y);
    fx.radius = p.radiusPx;
    fx.source = 'shock';
    const list = this.state.enemies;
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const en = list[i]!;
      if (en.hp > 0 && Math.hypot(en.x - x, en.y - y) < p.radiusPx + en.r) {
        this.shock(en);
        this.applyDamage(en, this.state.atk * p.damageRatio * this.schoolMult('lightning'), 'shock');
      }
    }
  }

  /**
   * GDD §4.5: Dano = max(1, round(raw · M_crit · M_choque)), com raw já contendo ATK · M_tabela · M_temp.
   * Crítico só em acerto direto de orbe (slice). Efeitos onEnemyHit (splash, cadeia, ignite) só de orbe.
   */
  applyDamage(en: EnemyState, raw: number, source: CombatSource): number {
    if (en.hp <= 0) return 0;
    const s = this.state;
    const R = this.data.rules.damage;
    const fromOrb = source === 'orb';
    const lg = this.lg;
    let d = raw;
    let crit = false;
    if (fromOrb) {
      let cc = s.critChance;
      const sc = lg.shock_crit;
      if (sc && hasStatus(en, str(sc, 'requiresStatus'))) cc += num(sc, 'critChanceBonus');
      const bc = lg.bounce_crit;
      if (bc && this.curBounces >= num(bc, 'minBounces')) cc += num(bc, 'critChanceBonus');
      if (this.rng.next() < cc) {
        d *= R.critMult;
        crit = true;
      }
    }
    if (en.shocked && hasPerk(s, 'static_crit')) d *= R.shockMult;
    const ar = en.def.aoeResist;
    if (ar && isAreaSource(source)) d *= 1 - Math.min(1, Math.max(0, ar));
    const sm = lg.shooter_mult;
    if (sm && hasBehavior(en, str(sm, 'targetBehavior'))) d *= num(sm, 'damageMult');
    const dealt = Math.max(R.minDamage, Math.round(d));
    en.hp -= dealt;
    en.killBounces = fromOrb ? this.curBounces : -1;
    const e = this.emit('damage', en.x, en.y);
    e.enemyId = en.id;
    e.amount = dealt;
    e.crit = crit;
    e.source = source;

    if (!fromOrb) return dealt;
    const hits = this.curHits;
    s.turnCombo++;
    if (s.turnCombo > s.bestCombo) s.bestCombo = s.turnCombo;
    if (hasPerk(s, 'ignite') || lg.hit_burn) this.ignite(en);
    const fs = lg.first_hit_shock;
    if (fs && hits < num(fs, 'hitsPerOrb')) this.shock(en);

    if (hasPerk(s, 'fire_splash')) {
      const p = this.params('fire_splash');
      const rad = hasPerk(s, 'molten_core') ? p.radiusPxWithMoltenCore : p.radiusPx;
      const fx = this.emit('explosion', en.x, en.y);
      fx.radius = rad;
      fx.source = 'splash';
      const list = s.enemies;
      const n = list.length;
      for (let i = 0; i < n; i++) {
        const o = list[i]!;
        if (o !== en && o.hp > 0 && Math.hypot(o.x - en.x, o.y - en.y) < rad + o.r) {
          this.applyDamage(o, s.atk * p.damageRatio * this.schoolMult('fire'), 'splash');
        }
      }
    }

    if (hasPerk(s, 'chain_lightning')) {
      const p = this.params('chain_lightning');
      if (this.rng.next() < p.chance + s.chainChanceBonus) {
        const list = s.enemies;
        for (let i = 0; i < list.length; i++) {
          const o = list[i]!;
          if (o === en || o.hp <= 0 || Math.hypot(o.x - en.x, o.y - en.y) >= p.rangePx) continue;
          this.shock(o);
          const c = this.emit('chain', en.x, en.y);
          c.enemyId = o.id;
          c.x2 = o.x;
          c.y2 = o.y;
          this.applyDamage(o, s.atk * p.damageRatio * this.schoolMult('lightning'), 'chain');
          break;
        }
      }
    }

    const cs = lg.crit_splash;
    if (cs && crit) {
      const rad = num(cs, 'radiusPx');
      const fx = this.emit('explosion', en.x, en.y);
      fx.radius = rad;
      fx.source = 'splash';
      const list = s.enemies;
      for (let i = 0; i < list.length; i++) {
        const o = list[i]!;
        if (o !== en && o.hp > 0 && Math.hypot(o.x - en.x, o.y - en.y) < rad + o.r) {
          this.applyDamage(o, s.atk * num(cs, 'damageRatio'), 'splash');
        }
      }
    }
    return dealt;
  }

  /** Raio de item (kill_bolt, turn_end_bolt_shooter): feixe de (x, y) até o alvo, Choque e dano. */
  private itemBolt(x: number, y: number, target: EnemyState, p: LegendaryParams): void {
    if (str(p, 'applyStatus') === 'shocked') this.shock(target);
    const c = this.emit('chain', x, y);
    c.enemyId = target.id;
    c.x2 = target.x;
    c.y2 = target.y;
    this.applyDamage(target, this.state.atk * num(p, 'damageRatio'), 'chain');
  }

  /** Cadeia de mortes: ouro, explosão do Golem / supernova (recursiva) e divisão do Espectro. */
  processDeaths(): void {
    const s = this.state;
    const W = this.data.rules.world.width;
    const fireMult = hasPerk(s, 'molten_core') ? this.params('molten_core').fireRadiusMult : 1;
    let changed = true;
    while (changed) {
      changed = false;
      this.pendingCount = 0;
      const list = s.enemies;
      for (let i = 0; i < list.length; i++) {
        const en = list[i]!;
        if (en.hp > 0 || en.dead) continue;
        changed = true;
        en.dead = true;
        const def = en.def;
        s.kills++;
        s.turnKills++;
        const lg = this.lg;
        let gold = def.gold;
        const skg = lg.shock_kill_gold;
        if (skg && hasStatus(en, str(skg, 'requiresStatus'))) gold += num(skg, 'goldBonus');
        const bkg = lg.bounce_kill_gold;
        if (bkg && en.killBounces >= num(bkg, 'minBounces')) gold += num(bkg, 'goldBonus');
        s.gold += gold;
        const k = this.emit('kill', en.x, en.y);
        k.enemyId = en.id;
        k.typeId = en.typeId;
        const g = this.emit('goldGain', en.x, en.y);
        g.enemyId = en.id;
        g.amount = gold;
        if (def.isBoss && this.minibossIds.has(en.typeId)) s.minibossDefeated = true;
        const skh = lg.shooter_kill_heal;
        if (skh && hasBehavior(en, str(skh, 'targetBehavior'))) this.healBarrier(num(skh, 'healHp'));
        const kb = lg.kill_bolt;
        if (kb && this.rng.next() < num(kb, 'chance')) {
          const range = num(kb, 'rangePx');
          let best: EnemyState | null = null;
          let bestD = Infinity;
          for (let j = 0; j < list.length; j++) {
            const o = list[j]!;
            if (o === en || o.hp <= 0 || o.dead) continue;
            const dist = Math.hypot(o.x - en.x, o.y - en.y);
            if (dist < range && dist < bestD) {
              best = o;
              bestD = dist;
            }
          }
          if (best) this.itemBolt(en.x, en.y, best, kb);
        }

        const golem = def.explode;
        if (golem || hasPerk(s, 'supernova')) {
          const sn = this.params('supernova');
          const rad = (golem ? golem.radiusPx : sn.radiusPx) * fireMult;
          const ratio = golem ? golem.atkRatio : sn.damageRatio;
          const src: CombatSource = golem ? 'golem' : 'supernova';
          const fx = this.emit('explosion', en.x, en.y);
          fx.radius = rad;
          fx.source = src;
          const school = golem ? 1 : this.schoolMult('fire');
          for (let j = 0; j < list.length; j++) {
            const o = list[j]!;
            if (o.hp > 0 && Math.hypot(o.x - en.x, o.y - en.y) < rad + o.r) this.applyDamage(o, s.atk * ratio * school, src);
          }
        }
        const sp = def.split;
        if (sp) {
          for (const ox of sp.offsetsXPx) {
            const nx = Math.max(sp.edgeMarginPx, Math.min(W - sp.edgeMarginPx, en.x + ox));
            this.queueSpawn(sp.spawnId, nx, en.y);
          }
        }
      }
      this.removeDead();
      for (let i = 0; i < this.pendingCount; i++) {
        const p = this.pendingSpawns[i]!;
        addEnemy(s, this.data, p.typeId, p.x, p.y);
      }
    }
  }

  private queueSpawn(typeId: string, x: number, y: number): void {
    if (this.pendingCount >= this.pendingSpawns.length) this.pendingSpawns.push({ typeId, x, y });
    else {
      const p = this.pendingSpawns[this.pendingCount]!;
      p.typeId = typeId;
      p.x = x;
      p.y = y;
    }
    this.pendingCount++;
  }

  /** Remove mortos de state.enemies, preservando a ordem (in place). */
  private removeDead(): void {
    const list = this.state.enemies;
    let w = 0;
    for (let r = 0; r < list.length; r++) {
      const en = list[r]!;
      if (!en.dead) list[w++] = en;
    }
    list.length = w;
  }

  /** A física usa a mesma lista de inimigos do estado. */
  syncArena(engine: PhysicsEngine): void {
    const arena = engine.getArena();
    if (arena.enemies !== this.state.enemies) arena.enemies = this.state.enemies;
  }

  // ---------- Fim de turno (GDD §2.1 passo 5) ----------
  endTurn(launchX: number, barrierY: number, rng: RandomSource = this.rng): TurnOutcome {
    const s = this.state;
    const list = s.enemies;
    const W = this.data.rules.world.width;

    // 0. Ouro por combo (combo_gold)
    this.comboGold();
    // 1. Ignite e queimadura do item (hit_burn)
    this.burnPass();
    // 1b. Raio no atirador (turn_end_bolt_shooter): os mais próximos da barreira, alvos distintos
    this.boltShooterPass(launchX, barrierY);
    this.processDeaths();
    // 1c. Cura por combo de abates (combo_heal)
    this.comboHeal();
    // 2. Cura do Clérigo
    this.healerPass();

    // 3. Invocações
    const L = this.chapter.spawnLayout;
    const startCount = list.length;
    let summoned = 0;
    for (let i = 0; i < startCount; i++) {
      const en = list[i]!;
      const sm = en.def.summon;
      if (!sm || en.hp <= 0) continue;
      en.summonCd--;
      if (en.summonCd <= 0 && startCount + summoned < sm.maxArenaCount) {
        en.summonCd = sm.cooldown;
        const dx = rng.next() > 0.5 ? sm.offsetXPx : -sm.offsetXPx;
        const sx = Math.max(L.minX, Math.min(Math.min(L.maxX, W), en.x + dx));
        addEnemy(s, this.data, sm.spawnId, sx, en.y + sm.offsetYPx);
        summoned++;
      }
    }

    // 4. Avanço
    for (const en of list) en.y += en.def.advancePx;

    // 5. Tiros
    for (const en of list) {
      const sh = en.def.shoot;
      if (!sh) continue;
      en.shootCd--;
      if (en.shootCd <= 0) {
        en.shootCd = sh.cooldown;
        this.fireShot(en, sh.damage, launchX, barrierY, rng);
      }
    }

    // 6. Invasão da barreira (chefe recua)
    this.barrierPass(barrierY);

    // 7. Derrota / vitória
    if (s.hp <= 0) {
      s.hp = 0;
      s.phase = 'lost';
      return 'lost';
    }
    if (this.isFinalWaveCleared()) {
      s.phase = 'won';
      return 'won';
    }
    return 'continue';
  }

  private comboGold(): void {
    const s = this.state;
    const cg = this.lg.combo_gold;
    if (!cg) return;
    const step = num(cg, 'comboStep');
    if (step > 0) s.gold += Math.floor(s.turnCombo / step) * num(cg, 'goldPer');
  }

  private comboHeal(): void {
    const chl = this.lg.combo_heal;
    if (chl && this.state.turnKills >= num(chl, 'minKills')) this.healBarrier(num(chl, 'healHp'));
  }

  /** Aplica Choque (tempo real: renova `shockSec`). */
  private shock(en: EnemyState): void {
    en.shocked = true;
    if (this.rtStatus) en.shockLeft = this.rtStatus.shockSec;
  }

  /** Aplica queimadura (tempo real: renova `burnTicks`). */
  private ignite(en: EnemyState): void {
    en.burning = true;
    if (this.rtStatus) en.burnLeft = this.rtStatus.burnTicks;
  }

  /**
   * Ignite + hit_burn: dano nos que queimam. Por ondas a queimadura apaga depois do tick;
   * no tempo real dura `burnTicks` ticks (renovada a cada acerto de orbe).
   */
  private burnPass(): void {
    const s = this.state;
    const list = s.enemies;
    const lg = this.lg;
    const burnRatio =
      (hasPerk(s, 'ignite') ? this.params('ignite').damageRatio * this.schoolMult('fire') : 0) +
      (lg.hit_burn ? num(lg.hit_burn, 'damageRatio') : 0);
    if (burnRatio > 0) {
      for (let i = 0; i < list.length; i++) {
        const en = list[i]!;
        if (en.burning && en.hp > 0) this.applyDamage(en, s.atk * burnRatio, 'ignite');
      }
    }
    const rt = this.rtStatus !== null;
    for (const en of list) {
      if (!en.burning) continue;
      en.burnLeft = rt ? Math.max(0, en.burnLeft - 1) : 0;
      en.burning = en.burnLeft > 0;
    }
  }

  private boltShooterPass(launchX: number, barrierY: number): void {
    const tb = this.lg.turn_end_bolt_shooter;
    if (!tb) return;
    const list = this.state.enemies;
    const behavior = str(tb, 'targetBehavior');
    const hit: EnemyState[] = [];
    for (let n = num(tb, 'targets'); n > 0; n--) {
      let best: EnemyState | null = null;
      for (let i = 0; i < list.length; i++) {
        const en = list[i]!;
        if (en.hp <= 0 || !hasBehavior(en, behavior) || hit.includes(en)) continue;
        if (!best || en.y > best.y) best = en;
      }
      if (!best) break;
      hit.push(best);
      this.itemBolt(launchX, barrierY, best, tb);
    }
  }

  private healerPass(): void {
    const list = this.state.enemies;
    for (let i = 0; i < list.length; i++) {
      const h = list[i]!;
      const heal = h.def.heal;
      if (!heal || h.hp <= 0) continue;
      let healed = 0;
      for (let j = 0; j < list.length && healed < heal.targets; j++) {
        const o = list[j]!;
        if (o === h || o.hp <= 0 || o.hp >= o.maxHp || Math.hypot(o.x - h.x, o.y - h.y) >= heal.rangePx) continue;
        const amount = Math.max(heal.minHeal, Math.round(o.maxHp * heal.maxHpRatio));
        const before = o.hp;
        o.hp = Math.min(o.maxHp, o.hp + amount);
        const e = this.emit('heal', h.x, h.y);
        e.enemyId = o.id;
        e.amount = o.hp - before;
        e.x2 = o.x;
        e.y2 = o.y;
        healed++;
      }
    }
  }

  /** Tiro de atirador na barreira (com a chance de bloqueio dos itens). */
  private fireShot(en: EnemyState, damage: number, launchX: number, barrierY: number, rng: RandomSource): void {
    const block = this.items.shotBlockChance;
    if (block > 0 && rng.next() < block) {
      const b = this.emit('blocked', launchX, barrierY);
      b.x2 = en.x;
      b.y2 = en.y;
      return;
    }
    this.state.hp -= damage;
    const e = this.emit('shot', en.x, en.y);
    e.enemyId = en.id;
    e.amount = damage;
    e.x2 = launchX;
    e.y2 = barrierY;
  }

  /** Quem tocou a barreira causa o dano e some; o chefe recua. */
  private barrierPass(barrierY: number): void {
    const s = this.state;
    const list = s.enemies;
    let w = 0;
    for (let r = 0; r < list.length; r++) {
      const en = list[r]!;
      if (en.y + en.r >= barrierY) {
        s.hp -= en.def.barrierDmg;
        const e = this.emit('barrierHit', en.x, barrierY);
        e.enemyId = en.id;
        e.amount = en.def.barrierDmg;
        if (en.def.isBoss) en.y -= en.def.barrierRecoilPx ?? 0;
        else continue;
      }
      list[w++] = en;
    }
    list.length = w;
  }

  // ---------- Tempo real (T-091, `?modo=tempo`; T-097) ----------
  /**
   * Liga o tempo real: queimadura por `burnTicks` ticks e Choque por `shockSec` segundos.
   * Gatilhos `onTurnEnd` (ignite, hit_burn, turn_end_bolt_shooter, combo_gold, combo_heal) mantêm o nome
   * no JSON/código; no tempo real disparam por tempo (tick de queimadura, pulso da Capa de Tormenta) ou no
   * fim da leva de orbes (`endVolley`), não num fim de turno.
   */
  enableRealtime(burnTicks: number, shockSec: number): void {
    this.rtStatus = { burnTicks, shockSec };
  }

  /** Novo disparo: ghost_ball no orbe `orbIndex` do disparo, Eco do Teto. O Choque não some (dura `shockSec`). */
  beginShot(engine: PhysicsEngine, firstIndex: number): void {
    const s = this.state;
    if (hasPerk(s, 'ghost_ball')) {
      const i = firstIndex + this.params('ghost_ball').orbIndex;
      if (i < engine.activeCount) engine.getBall(i).pierce = true;
    }
    if (hasPerk(s, 'wall_clone')) {
      const p = this.params('wall_clone');
      engine.setWallClone({ radius: p.cloneRadius, vxMult: p.cloneVxMult, offsetY: p.cloneOffsetYPx });
    } else engine.setWallClone(null);
  }

  /** Leva de orbes fechada (voltaram, ou `comboIdleSec` sem acerto): combo_gold, combo_heal e zera o combo. */
  endVolley(): void {
    const s = this.state;
    this.comboGold();
    this.comboHeal();
    s.turnCombo = 0;
    s.turnKills = 0;
    this.orbBounces.clear();
    this.orbHits.clear();
    this.bumperHeals = 0;
    this.ceilingHeals = 0;
  }

  /** Tick de queimadura (a cada burnTickSec). */
  burnTick(): void {
    this.burnPass();
    this.processDeaths();
  }

  /** Pulso da Capa de Tormenta (turn_end_bolt_shooter), a cada `timers.stormCloakSec`. */
  stormCloakPulse(launchX: number, barrierY: number): void {
    this.boltShooterPass(launchX, barrierY);
    this.processDeaths();
  }

  /** Pulso de cura dos Clérigos, a cada `timers.healerSec`. */
  healerPulse(): void {
    this.healerPass();
  }

  /**
   * Avança `dt` segundos: Choque expira, invocações (ciclo de `summonSec`) e tiros (ciclo de `shooterSec`),
   * movimento contínuo (advancePx / secondsPerTurn px/s) e a barreira. Derrota se a Barreira zerar.
   * `shootCd`/`summonCd` seguem na unidade do JSON (cooldown); cada unidade vale ciclo / cooldown segundos.
   */
  advanceRealtime(dt: number, t: RealtimeTimers, launchX: number, barrierY: number, rng: RandomSource = this.rng): void {
    const s = this.state;
    const list = s.enemies;
    const W = this.data.rules.world.width;
    const L = this.chapter.spawnLayout;
    const startCount = list.length;
    let summoned = 0;
    for (let i = 0; i < startCount; i++) {
      const en = list[i]!;
      if (en.hp <= 0) continue;
      if (en.shocked && en.shockLeft > 0) {
        en.shockLeft -= dt;
        if (en.shockLeft <= 1e-9) {
          en.shockLeft = 0;
          en.shocked = false;
        }
      }
      const sm = en.def.summon;
      if (sm) {
        en.summonCd -= (dt * sm.cooldown) / t.summonSec;
        if (en.summonCd <= 1e-9 && startCount + summoned < sm.maxArenaCount) {
          en.summonCd = sm.cooldown;
          const dx = rng.next() > 0.5 ? sm.offsetXPx : -sm.offsetXPx;
          const sx = Math.max(L.minX, Math.min(Math.min(L.maxX, W), en.x + dx));
          addEnemy(s, this.data, sm.spawnId, sx, en.y + sm.offsetYPx);
          summoned++;
        }
      }
      en.y += (en.def.advancePx / t.secondsPerTurn) * dt;
      const sh = en.def.shoot;
      if (sh) {
        en.shootCd -= (dt * sh.cooldown) / t.shooterSec;
        if (en.shootCd <= 1e-9) {
          en.shootCd = sh.cooldown;
          this.fireShot(en, sh.damage, launchX, barrierY, rng);
        }
      }
    }
    this.barrierPass(barrierY);
    if (s.hp <= 0) {
      s.hp = 0;
      s.phase = 'lost';
    }
  }

  isFinalWaveCleared(): boolean {
    return this.state.wave >= this.chapter.totalWaves && this.state.enemies.length === 0;
  }
}

function hasBehavior(en: EnemyState, behavior: string): boolean {
  return behavior !== '' && en.def.behaviors.includes(behavior as EnemyBehavior);
}

function hasStatus(en: EnemyState, status: string): boolean {
  return status === 'shocked' ? en.shocked : status === 'burning' ? en.burning : false;
}
