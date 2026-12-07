/**
 * Comportamentos de inimigo só do tempo real (T-128, decisão 110), em TS puro e determinísticos:
 * - `holds_range` (Cogumelo Espinhoso): para a `holdRange.barrierGapPx` acima da barreira e só atira parado;
 * - `shoot.intervalSec`: ciclo próprio do tiro (em vez de `timers.shooterSec`);
 * - `ring_summon` (Cogumelo-Avô): anel de `spawnId` à volta a cada `intervalSec` s (não brota após o tempo, decisão 112);
 * - `spore_cloud` (Cogumelo-Avô): nuvem de esporos uma vez por limiar de HP, fere os inimigos ao redor (como o `explode`).
 * - Cap. 2 (T-165): `zigzag` (oscila em x), `burrow` (enterra: estacionado fora da arena, sem física/dano, e reaparece
 *   `forwardPx` à frente), `charge` (para, telegrafa e investe) e `pack_howl` (uiva, chama lobos e acelera os `spawnId`).
 *   Sinais para VFX/UI em `cues` (nomes de `EnemyCueEvents`).
 * - velocidade (decisão 115): o CombatResolver anda advancePx / secondsPerTurn; aqui soma o resto até × speedMult.
 * O CombatResolver move e atira; aqui só se corrige o ciclo/velocidade antes e se prende/invoca/explode depois.
 */
import type { CombatEvent, CombatResolver } from '../core/CombatResolver';
import type { EnemyCue } from '../core/events';
import { ENEMY_BEHAVIOR_DEFAULTS as DEF, type GameData, type RealtimeDef, type StageContentDef } from '../data/types';
import { speedMult } from './realtime';
import { addEnemy, enemyRadius, type EnemyState, type RunState } from './RunState';

/** Raios tentados (× `radiusPx`) quando o anel não cabe na volta do chefe. */
const RING_RADIUS_MULTS = [1, 1.5, 2] as const;
const NO_CUES: readonly EnemyCue[] = [];
/** Onde o enterrado fica estacionado (longe de orbes, áreas e da barreira). */
export const BURROW_PARK = -1e5;
/** Folga mínima até a barreira ao reaparecer (px), para não tocar nela no mesmo frame. */
const SURFACE_GAP_PX = 1;

interface BurrowState {
  left: number;
  x: number;
  y: number;
}
/** charge: 0 andando, 1 telegrafando, 2 investindo. */
interface ChargeState {
  mode: 0 | 1 | 2;
  left: number;
  moved: number;
}

export class EnemyRealtimeBehaviors {
  /** Segundos até o próximo anel, por id de inimigo. */
  private readonly ringLeft = new Map<number, number>();
  /** Limiares de esporos já disparados, por id de inimigo. */
  private readonly sporeDone = new Map<number, number>();
  /** Nuvens de esporos do último passo (evento `explosion`, fonte `golem`), para os efeitos da cena. */
  readonly events: CombatEvent[] = [];
  /** Sinais do Cap. 2 ainda não lidos (esvaziados por `takeCues`). */
  private readonly cues: EnemyCue[] = [];
  private readonly zigT = new Map<number, number>();
  private readonly burrows = new Map<number, BurrowState>();
  private readonly charges = new Map<number, ChargeState>();
  private readonly howlLeft = new Map<number, number>();
  /** Bônus de velocidade do uivo por tipo (`spawnId`): fração e segundos restantes. */
  private readonly howlBuff = new Map<string, { bonus: number; left: number }>();

  constructor(
    private readonly data: GameData,
    private readonly stage: StageContentDef,
    private readonly barrierY: number,
    /** Sem cfg (ou sem os fatores): velocidade base, × 1. */
    private readonly cfg: RealtimeDef | null = null,
  ) {}

  /**
   * Antes de `advanceRealtime`: compensa o ciclo do tiro (intervalo próprio; parado só a partir do alcance) e soma
   * a parte extra da descida (speedMult − 1); `holds_range` é preso depois, em afterAdvance.
   */
  beforeAdvance(state: RunState, dt: number, shooterSec: number, secondsPerTurn = this.cfg?.secondsPerTurn ?? 0): void {
    this.events.length = 0;
    const list = state.enemies;
    const cfg = this.cfg;
    for (let i = 0; i < list.length; i++) {
      const en = list[i]!;
      if (en.hp <= 0 || en.burrowed) continue;
      const sh = en.def.shoot;
      if (sh) this.shootCycle(en, sh, dt, shooterSec);
      if (secondsPerTurn <= 0) continue;
      const base = (en.def.advancePx / secondsPerTurn) * dt; // o que advanceRealtime vai somar
      const ch = en.def.charge ? this.charges.get(en.id) : undefined;
      if (ch && ch.mode !== 0) {
        en.y -= base; // parado no telégrafo; na investida só vale a investida
        continue;
      }
      const buff = this.howlBuff.get(en.typeId);
      const mult = (cfg ? speedMult(en.def, cfg) : 1) * (buff && buff.left > 0 ? 1 + buff.bonus : 1);
      if (mult !== 1) en.y += base * (mult - 1);
    }
  }

  /** Sinais do Cap. 2 desde a última chamada (para o bus); esvazia. */
  takeCues(): readonly EnemyCue[] {
    return this.cues.length === 0 ? NO_CUES : this.cues.splice(0, this.cues.length);
  }

  private shootCycle(en: EnemyState, sh: NonNullable<EnemyState['def']['shoot']>, dt: number, shooterSec: number): void {
    const base = (dt * sh.cooldown) / shooterSec; // o que advanceRealtime vai descontar
    if (en.def.holdRange && !this.holding(en)) {
      en.shootCd += base; // ainda descendo: não carrega
      return;
    }
    if (sh.intervalSec) en.shootCd -= (dt * sh.cooldown) / sh.intervalSec - base;
  }

  /** Depois de `advanceRealtime`: prende quem segura distância, brota anéis e solta nuvens. `over` = tempo esgotado. */
  afterAdvance(state: RunState, dt: number, over: boolean, combat: CombatResolver): void {
    const list = state.enemies;
    const n = list.length;
    let clouds = false;
    for (const b of this.howlBuff.values()) b.left = Math.max(0, b.left - dt);
    for (let i = 0; i < n; i++) {
      const en = list[i]!;
      if (en.hp <= 0 || en.dead) continue;
      const def = en.def;
      if (def.behaviors.includes('burrow') && this.burrow(en, dt)) continue;
      if (def.behaviors.includes('zigzag')) this.zigzag(en, dt);
      if (def.behaviors.includes('charge')) this.charge(en, dt);
      if (def.behaviors.includes('pack_howl')) this.howl(state, en, dt, over);
      if (def.holdRange) {
        const maxY = this.barrierY - def.holdRange.barrierGapPx - en.r;
        if (en.y > maxY) en.y = maxY;
      }
      const ring = def.ringSummon;
      if (ring) {
        let left = (this.ringLeft.get(en.id) ?? ring.intervalSec) - dt;
        if (left <= 1e-9) {
          left += ring.intervalSec;
          if (!over) this.spawnRing(state, en);
        }
        this.ringLeft.set(en.id, left);
      }
      if (def.sporeCloud && this.sporeCloud(state, en, combat)) clouds = true;
    }
    if (clouds) combat.processDeaths();
  }

  /** Desloca x pela diferença do seno (a oscilação não acumula erro); ids ímpares começam para o outro lado. */
  private zigzag(en: EnemyState, dt: number): void {
    const z = en.def.zigzag;
    const amp = z?.amplitudePx ?? DEF.zigzag.amplitudePx;
    const w = (2 * Math.PI) / (z?.periodSec ?? DEF.zigzag.periodSec);
    const t0 = this.zigT.get(en.id) ?? 0;
    const t1 = t0 + dt;
    this.zigT.set(en.id, t1);
    const sign = en.id % 2 === 0 ? 1 : -1;
    const L = this.stage.spawnLayout;
    const x = en.x + sign * amp * (Math.sin(w * t1) - Math.sin(w * t0));
    en.x = Math.max(L.minX, Math.min(L.maxX, x));
  }

  /** Ciclo de enterrar; devolve true se o inimigo está enterrado neste frame (pula os outros comportamentos). */
  private burrow(en: EnemyState, dt: number): boolean {
    const p = en.def.burrow;
    let b = this.burrows.get(en.id);
    if (!b) {
      b = { left: p?.intervalSec ?? DEF.burrow.intervalSec, x: 0, y: 0 };
      this.burrows.set(en.id, b);
    }
    b.left -= dt;
    if (!en.burrowed) {
      if (b.left > 1e-9) return false;
      b.left += p?.durationSec ?? DEF.burrow.durationSec;
      b.x = en.x;
      b.y = en.y;
      en.burrowed = true;
      this.cues.push({ name: 'enemy:burrow', payload: { enemyId: en.id, typeId: en.typeId, x: b.x, y: b.y } });
    }
    if (b.left > 1e-9) {
      // Debaixo da terra apaga o fogo e o Choque (a queimadura feriria sem colisão).
      en.burning = false;
      en.burnLeft = 0;
      en.shocked = false;
      en.shockLeft = 0;
      en.x = BURROW_PARK;
      en.y = BURROW_PARK;
      return true;
    }
    b.left += p?.intervalSec ?? DEF.burrow.intervalSec;
    en.burrowed = false;
    en.x = b.x;
    en.y = Math.max(b.y, Math.min(b.y + (p?.forwardPx ?? DEF.burrow.forwardPx), this.barrierY - en.r - SURFACE_GAP_PX));
    this.cues.push({ name: 'enemy:surface', payload: { enemyId: en.id, typeId: en.typeId, x: en.x, y: en.y } });
    return false;
  }

  /** Andando → telegrafa (`en.telegraph`) → investe `distancePx` a `speedPxSec`; a descida normal é anulada antes. */
  private charge(en: EnemyState, dt: number): void {
    const p = en.def.charge;
    let c = this.charges.get(en.id);
    if (!c) {
      c = { mode: 0, left: p?.intervalSec ?? DEF.charge.intervalSec, moved: 0 };
      this.charges.set(en.id, c);
    }
    if (c.mode === 0) {
      c.left -= dt;
      if (c.left > 1e-9) return;
      const sec = p?.telegraphSec ?? DEF.charge.telegraphSec;
      c.mode = 1;
      c.left = sec;
      en.telegraph = sec;
      this.cues.push({ name: 'enemy:chargeTelegraph', payload: { enemyId: en.id, typeId: en.typeId, x: en.x, y: en.y, durationSec: sec } });
      return;
    }
    const dist = p?.distancePx ?? DEF.charge.distancePx;
    if (c.mode === 1) {
      c.left -= dt;
      en.telegraph = Math.max(0, c.left);
      if (c.left > 1e-9) return;
      c.mode = 2;
      c.moved = 0;
      en.telegraph = 0;
      this.cues.push({ name: 'enemy:charge', payload: { enemyId: en.id, typeId: en.typeId, x: en.x, y: en.y, distancePx: dist } });
      return; // a investida anda a partir do próximo frame (este já foi anulado como parado)
    }
    const step = Math.min((p?.speedPxSec ?? DEF.charge.speedPxSec) * dt, dist - c.moved);
    en.y += step;
    c.moved += step;
    if (c.moved >= dist - 1e-9) {
      c.mode = 0;
      c.left = p?.intervalSec ?? DEF.charge.intervalSec;
    }
  }

  /** Uivo: chama a matilha à volta (até o limite) e acelera os `spawnId` por `durationSec`. Não uiva após o tempo. */
  private howl(state: RunState, en: EnemyState, dt: number, over: boolean): void {
    const p = en.def.packHowl;
    const interval = p?.intervalSec ?? DEF.packHowl.intervalSec;
    let left = (this.howlLeft.get(en.id) ?? interval) - dt;
    if (left <= 1e-9) {
      left += interval;
      if (!over) {
        const spawnId = p?.spawnId ?? DEF.packHowl.spawnId;
        const count = p?.count ?? DEF.packHowl.count;
        const cap = p?.maxArenaCount ?? DEF.packHowl.maxArenaCount;
        const bonus = p?.speedBonus ?? DEF.packHowl.speedBonus;
        const sec = p?.durationSec ?? DEF.packHowl.durationSec;
        const spawned = this.spawnAround(state, en, spawnId, count, cap, en.r + enemyRadius(this.data.enemies[spawnId]!, this.data) + 6);
        const b = this.howlBuff.get(spawnId);
        if (b) {
          b.bonus = bonus;
          b.left = sec;
        } else this.howlBuff.set(spawnId, { bonus, left: sec });
        this.cues.push({
          name: 'enemy:howl',
          payload: { enemyId: en.id, typeId: en.typeId, x: en.x, y: en.y, spawnId, spawned, speedBonus: bonus, durationSec: sec },
        });
      }
    }
    this.howlLeft.set(en.id, left);
  }

  /** Segundos restantes do uivo para o tipo (0 = sem bônus). Para testes e HUD. */
  howlBuffLeft(typeId: string): number {
    return this.howlBuff.get(typeId)?.left ?? 0;
  }

  private holding(en: EnemyState): boolean {
    return en.y + en.r >= this.barrierY - en.def.holdRange!.barrierGapPx - 1e-6;
  }

  /**
   * Anel de `count` à volta (diagonais primeiro), dentro da arena e abaixo do HUD, sem sobrepor ninguém, até o limite.
   * Posição fora da área válida (chefe no alto ou no canto) gira em volta do chefe até caber; sem lugar no raio,
   * tenta raios maiores. Só pula quando não acha lugar livre (QA M10, achado 3).
   */
  private spawnRing(state: RunState, en: EnemyState): void {
    const ring = en.def.ringSummon!;
    this.spawnAround(state, en, ring.spawnId, ring.count, ring.maxArenaCount, ring.radiusPx);
  }

  /** `count` `spawnId` em anel de raio `R` à volta de `en` (ring_summon e pack_howl); devolve quantos nasceram. */
  private spawnAround(state: RunState, en: EnemyState, spawnId: string, count: number, cap: number, R: number): number {
    const L = this.stage.spawnLayout;
    const child = this.data.enemies[spawnId]!;
    const r = enemyRadius(child, this.data);
    const minY = L.normalY[0];
    const maxY = this.barrierY - R;
    let live = 0;
    let spawned = 0;
    for (const o of state.enemies) if (o.hp > 0 && !o.dead) live++;
    for (let k = 0; k < count && live < cap; k++) {
      const a = ((k + 0.5) * 2 * Math.PI) / count;
      const spot = this.ringSpot(state, en, a, R, r, L.minX, L.maxX, minY, maxY);
      if (!spot) continue;
      addEnemy(state, this.data, spawnId, spot.x, spot.y);
      live++;
      spawned++;
    }
    return spawned;
  }

  /** 1º ponto válido e livre: ângulo `a0`, depois ±passos até meia volta; no raio do anel e em raios maiores. */
  private ringSpot(state: RunState, en: EnemyState, a0: number, R: number, r: number, minX: number, maxX: number, minY: number, maxY: number): { x: number; y: number } | null {
    const steps = 36;
    for (const mult of RING_RADIUS_MULTS) {
      for (let j = 0; j <= steps; j++) {
        for (const sign of j === 0 ? [1] : [1, -1]) {
          const a = a0 + (sign * j * Math.PI) / steps;
          const x = en.x + Math.cos(a) * R * mult;
          const y = en.y + Math.sin(a) * R * mult;
          if (x < minX - 1e-6 || x > maxX + 1e-6 || y < minY - 1e-6 || y > maxY + 1e-6) continue;
          if (this.isFree(state, x, y, r)) return { x, y };
        }
      }
    }
    return null;
  }

  private isFree(state: RunState, x: number, y: number, r: number): boolean {
    for (const o of state.enemies) if (o.hp > 0 && !o.dead && Math.hypot(o.x - x, o.y - y) < o.r + r) return false;
    return true;
  }

  /** Dispara os limiares cruzados; devolve se houve nuvem (mortes resolvidas depois, em cadeia). */
  private sporeCloud(state: RunState, en: EnemyState, combat: CombatResolver): boolean {
    const c = en.def.sporeCloud!;
    let done = this.sporeDone.get(en.id) ?? 0;
    let fired = false;
    while (done < c.atHpRatios.length && en.hp <= en.maxHp * c.atHpRatios[done]!) {
      done++;
      fired = true;
      this.events.push({
        type: 'explosion', enemyId: en.id, typeId: en.typeId, amount: 0, crit: false, source: 'golem',
        x: en.x, y: en.y, x2: 0, y2: 0, radius: c.radiusPx,
      });
      const list = state.enemies;
      for (let j = 0; j < list.length; j++) {
        const o = list[j]!;
        if (o !== en && o.hp > 0 && Math.hypot(o.x - en.x, o.y - en.y) < c.radiusPx + o.r) {
          combat.applyDamage(o, state.atk * c.atkRatio, 'golem');
        }
      }
    }
    if (fired) this.sporeDone.set(en.id, done);
    return fired;
  }
}
