/**
 * Comportamentos de inimigo só do tempo real (T-128, decisão 110), em TS puro e determinísticos:
 * - `holds_range` (Cogumelo Espinhoso): para a `holdRange.barrierGapPx` acima da barreira e só atira parado;
 * - `shoot.intervalSec`: ciclo próprio do tiro (em vez de `timers.shooterSec`);
 * - `ring_summon` (Cogumelo-Avô): anel de `spawnId` à volta a cada `intervalSec` s (não brota após o tempo, decisão 112);
 * - `spore_cloud` (Cogumelo-Avô): nuvem de esporos uma vez por limiar de HP, fere os inimigos ao redor (como o `explode`).
 * - velocidade (decisão 115): o CombatResolver anda advancePx / secondsPerTurn; aqui soma o resto até × speedMult.
 * O CombatResolver move e atira; aqui só se corrige o ciclo/velocidade antes e se prende/invoca/explode depois.
 */
import type { CombatEvent, CombatResolver } from '../core/CombatResolver';
import type { GameData, RealtimeDef, StageContentDef } from '../data/types';
import { speedMult } from './realtime';
import { addEnemy, enemyRadius, type EnemyState, type RunState } from './RunState';

/** Raios tentados (× `radiusPx`) quando o anel não cabe na volta do chefe. */
const RING_RADIUS_MULTS = [1, 1.5, 2] as const;

export class EnemyRealtimeBehaviors {
  /** Segundos até o próximo anel, por id de inimigo. */
  private readonly ringLeft = new Map<number, number>();
  /** Limiares de esporos já disparados, por id de inimigo. */
  private readonly sporeDone = new Map<number, number>();
  /** Nuvens de esporos do último passo (evento `explosion`, fonte `golem`), para os efeitos da cena. */
  readonly events: CombatEvent[] = [];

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
  beforeAdvance(state: RunState, dt: number, shooterSec: number): void {
    this.events.length = 0;
    const list = state.enemies;
    const cfg = this.cfg;
    for (let i = 0; i < list.length; i++) {
      const en = list[i]!;
      if (en.hp <= 0) continue;
      const sh = en.def.shoot;
      if (sh) this.shootCycle(en, sh, dt, shooterSec);
      if (cfg) en.y += (en.def.advancePx / cfg.secondsPerTurn) * (speedMult(en.def, cfg) - 1) * dt; // o resto vem de advanceRealtime
    }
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
    for (let i = 0; i < n; i++) {
      const en = list[i]!;
      if (en.hp <= 0 || en.dead) continue;
      const def = en.def;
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
    const L = this.stage.spawnLayout;
    const child = this.data.enemies[ring.spawnId]!;
    const r = enemyRadius(child, this.data);
    const minY = L.normalY[0];
    const maxY = this.barrierY - ring.radiusPx;
    let live = 0;
    for (const o of state.enemies) if (o.hp > 0 && !o.dead) live++;
    for (let k = 0; k < ring.count && live < ring.maxArenaCount; k++) {
      const a = ((k + 0.5) * 2 * Math.PI) / ring.count;
      const spot = this.ringSpot(state, en, a, r, L.minX, L.maxX, minY, maxY);
      if (!spot) continue;
      addEnemy(state, this.data, ring.spawnId, spot.x, spot.y);
      live++;
    }
  }

  /** 1º ponto válido e livre: ângulo `a0`, depois ±passos até meia volta; no raio do anel e em raios maiores. */
  private ringSpot(state: RunState, en: EnemyState, a0: number, r: number, minX: number, maxX: number, minY: number, maxY: number): { x: number; y: number } | null {
    const R = en.def.ringSummon!.radiusPx;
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
