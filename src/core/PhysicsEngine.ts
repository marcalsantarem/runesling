/**
 * PhysicsEngine: física vetorial própria com sub-passos (GDD §2.3, §3.4). TS puro, sem Phaser.
 * Não calcula dano: emite eventos por sub-passo para o CombatResolver consumir.
 * Sem alocação no laço: orbes e eventos vêm de pools pré-alocados.
 */
import { fanAngle } from '../match/aim';
import {
  boostSpeedCap,
  DEFAULT_PHYSICS_CONFIG,
  type Arena,
  type Ball,
  type PhysicsConfig,
  type PhysicsEvent,
  type PhysicsEventType,
  type WallCloneConfig,
  type WallSegment,
} from '../match/physicsTypes';
import type { RandomSource } from '../match/rng';

const EPS_CIRCLE = 0.001;
const EPS_AABB = 0.0001;
const INITIAL_EVENT_CAPACITY = 256;
/** Slots de cooldown por orbe perfurante (inimigos distintos atravessados em 14 frames). */
export const PIERCE_SLOTS = 16;

function makeBall(): Ball {
  return {
    id: -1, x: 0, y: 0, vx: 0, vy: 0, r: 0, bounced: false, temp: false, ringUsed: false, ceilingHit: false, multiplied: false, portalCd: 0,
    pierce: false, hitCdIds: new Int32Array(PIERCE_SLOTS).fill(-1), hitCdFrames: new Int32Array(PIERCE_SLOTS), age: 0,
  };
}

function makeEvent(): PhysicsEvent {
  return { type: 'wallHit', ballId: -1, index: -1, enemyId: -1, cloneId: -1, segment: -1, blocked: false, x: 0, y: 0, bounced: false, temp: false };
}

export class PhysicsEngine {
  readonly config: Readonly<PhysicsConfig>;
  private arena: Arena;
  private readonly rng: RandomSource;

  /** Pool fixo de orbes; os `ballCount` primeiros estão ativos. */
  private readonly pool: Ball[];
  private ballCount = 0;
  private nextBallId = 0;

  private readonly eventPool: PhysicsEvent[] = [];
  private eventCount = 0;

  /** Frames lógicos desde o lançamento (um por ciclo de N sub-passos). */
  flightTicks = 0;

  /** Eco do Teto ativo (null = desligado). */
  private wallClone: WallCloneConfig | null = null;

  /** Ciclos desde a criação do motor (relógio da partida para o bumper que se move; não zera no lançamento). */
  clockTicks = 0;
  /** Posição-base (x, y) de cada bumper, capturada em setArena. */
  private bumperBase = new Float64Array(0);
  private hasMovingBumpers = false;
  /** Clones gerados por trecho multiplicador no tiro atual (zera em launch/launchAppend). */
  private segSpawned = new Int32Array(0);
  private readonly boostCap: number;
  /** Obstáculo girado (T-172): cos/sen do ângulo por índice; freio por sub-passo do arbusto. */
  private obsCos = new Float64Array(0);
  private obsSin = new Float64Array(0);
  private obsBrake = new Float64Array(0);
  /** Recarga de cada par de portais, em ciclos. */
  private portalCdTicks = new Int32Array(0);
  /** Rascunho do contato com retângulo (sem alocação). */
  private cnx = 0;
  private cny = 0;
  private cpx = 0;
  private cpy = 0;

  constructor(arena: Arena, rng: RandomSource, config: Partial<PhysicsConfig> = {}) {
    this.config = Object.freeze({ ...DEFAULT_PHYSICS_CONFIG, ...config });
    this.boostCap = boostSpeedCap(this.config);
    this.arena = arena;
    this.rng = rng;
    this.pool = [];
    for (let i = 0; i < this.config.maxBalls; i++) this.pool.push(makeBall());
    for (let i = 0; i < INITIAL_EVENT_CAPACITY; i++) this.eventPool.push(makeEvent());
    this.setArena(arena);
  }

  setArena(arena: Arena): void {
    this.arena = arena;
    const bs = arena.bumpers;
    this.bumperBase = new Float64Array(bs.length * 2);
    this.hasMovingBumpers = false;
    for (let k = 0; k < bs.length; k++) {
      this.bumperBase[2 * k] = bs[k]!.x;
      this.bumperBase[2 * k + 1] = bs[k]!.y;
      if (bs[k]!.move) this.hasMovingBumpers = true;
    }
    this.segSpawned = new Int32Array(arena.walls?.length ?? 0);
    const obs = arena.obstacles ?? [];
    this.obsCos = new Float64Array(obs.length);
    this.obsSin = new Float64Array(obs.length);
    this.obsBrake = new Float64Array(obs.length);
    for (let k = 0; k < obs.length; k++) {
      const o = obs[k]!;
      if (o.shape === 'box') {
        const a = (o.angleDeg * Math.PI) / 180;
        this.obsCos[k] = Math.cos(a);
        this.obsSin[k] = Math.sin(a);
      } else if (o.shape === 'circle' && o.brake !== undefined) {
        this.obsBrake[k] = Math.pow(o.brake, 1 / this.config.subSteps);
      }
    }
    const portals = arena.portals ?? [];
    this.portalCdTicks = new Int32Array(portals.length);
    for (let k = 0; k < portals.length; k++) this.portalCdTicks[k] = Math.max(1, Math.ceil(portals[k]!.cooldownSec / this.config.cycleSec));
    this.updateMovingBumpers();
  }

  getArena(): Arena {
    return this.arena;
  }

  /** Liga/desliga o Eco do Teto (wall_clone). */
  setWallClone(cfg: WallCloneConfig | null): void {
    this.wallClone = cfg;
  }

  /** Remove um inimigo morto da arena (por id). */
  removeEnemy(enemyId: number): void {
    const list = this.arena.enemies;
    for (let i = 0; i < list.length; i++) {
      if (list[i]!.id === enemyId) {
        list.splice(i, 1);
        return;
      }
    }
  }

  get activeCount(): number {
    return this.ballCount;
  }

  /** Orbe ativo i (0 ≤ i < activeCount). Referência viva do pool. */
  getBall(i: number): Ball {
    return this.pool[i]!;
  }

  get eventsCount(): number {
    return this.eventCount;
  }

  /** Evento i do último step(). Objeto reutilizado: copie se precisar guardar. */
  getEvent(i: number): PhysicsEvent {
    return this.eventPool[i]!;
  }

  /**
   * Adiciona um orbe. Retorna o orbe ou null se o teto de orbes foi atingido.
   */
  spawnBall(x: number, y: number, vx: number, vy: number, r: number = this.config.ballRadius, temp = false): Ball | null {
    if (this.ballCount >= this.config.maxBalls) return null;
    const b = this.pool[this.ballCount++]!;
    b.id = this.nextBallId++;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.r = r;
    b.bounced = false;
    b.temp = temp;
    b.ringUsed = temp;
    b.ceilingHit = false;
    b.multiplied = false;
    b.portalCd = 0;
    b.pierce = false;
    b.hitCdIds.fill(-1);
    b.hitCdFrames.fill(0);
    b.age = 0;
    return b;
  }

  /**
   * Tempo real (T-091): soma `count` orbes em leque sem tirar os que já voam nem zerar os ticks.
   * Retorna o índice do primeiro orbe novo (os novos ocupam [retorno, activeCount)).
   */
  launchAppend(x: number, y: number, angle: number, power: number, count: number, spread?: number): number {
    const first = this.ballCount;
    this.segSpawned.fill(0);
    for (let i = 0; i < count; i++) {
      const a = spread === undefined ? fanAngle(angle, i, count) : fanAngle(angle, i, count, spread);
      this.spawnBall(x, y, Math.cos(a) * power, Math.sin(a) * power);
    }
    return first;
  }

  /** Tempo real (T-091): tira os orbes parados (abaixo de stopSpeed), compactando o pool. Retorna quantos saíram. */
  removeSettled(): number {
    const stop = this.config.stopSpeed;
    let w = 0;
    const n = this.ballCount;
    for (let r = 0; r < n; r++) {
      const b = this.pool[r]!;
      if (Math.hypot(b.vx, b.vy) <= stop) continue;
      if (w !== r) {
        this.pool[r] = this.pool[w]!;
        this.pool[w] = b;
      }
      w++;
    }
    this.ballCount = w;
    return n - w;
  }

  /** Lança `count` orbes em leque simétrico; zera orbes anteriores e o contador de ticks. */
  launch(x: number, y: number, angle: number, power: number, count: number, spread?: number): number {
    this.clear();
    this.flightTicks = 0;
    this.segSpawned.fill(0);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const a = spread === undefined ? fanAngle(angle, i, count) : fanAngle(angle, i, count, spread);
      if (this.spawnBall(x, y, Math.cos(a) * power, Math.sin(a) * power)) n++;
    }
    return n;
  }

  /** Remove todos os orbes. */
  clear(): void {
    this.ballCount = 0;
    this.eventCount = 0;
  }

  /** Botão Recolher (GDD §2.1): remove todos os orbes; o voo fica encerrado (isSettled). */
  recall(): void {
    this.clear();
  }

  /** Verdadeiro quando não há orbes ou todos estão abaixo de stopSpeed. */
  isSettled(): boolean {
    const stop = this.config.stopSpeed;
    for (let i = 0; i < this.ballCount; i++) {
      const b = this.pool[i]!;
      if (Math.hypot(b.vx, b.vy) > stop) return false;
    }
    return true;
  }

  /**
   * Avança um frame. speedMultiplier 2 = 2 ciclos de N sub-passos.
   * Retorna o número de eventos emitidos (ler com getEvent).
   */
  step(speedMultiplier = 1): number {
    this.eventCount = 0;
    const cycles = Math.max(1, Math.round(speedMultiplier));
    for (let c = 0; c < cycles; c++) this.cycle();
    return this.eventCount;
  }

  private cycle(): void {
    const cfg = this.config;
    this.flightTicks++;
    this.clockTicks++;
    if (this.hasMovingBumpers) this.updateMovingBumpers();
    const damp = this.flightTicks > cfg.dampSwitchTick ? cfg.dampLate : cfg.dampEarly;
    const N = cfg.subSteps;
    const subDamp = Math.pow(damp, 1 / N);
    const perBall = cfg.perBallDamping;
    const subEarly = perBall ? Math.pow(cfg.dampEarly, 1 / N) : subDamp;
    const subLate = perBall ? Math.pow(cfg.dampLate, 1 / N) : subDamp;
    // Clones criados neste ciclo entram no fim do pool e só se movem no próximo ciclo.
    const count = this.ballCount;

    for (let i = 0; i < count; i++) {
      const b = this.pool[i]!;
      b.age++;
      const sd = perBall ? (b.age > cfg.dampSwitchTick ? subLate : subEarly) : subDamp;
      if (b.pierce) this.tickPierce(b);
      if (b.portalCd > 0) b.portalCd--;
      for (let s = 0; s < N; s++) this.subStep(b, sd, N);
    }
  }

  /** Posição dos bumpers que se movem pelo relógio da física (determinístico, sem RNG). */
  private updateMovingBumpers(): void {
    const bs = this.arena.bumpers;
    const t = this.clockTicks * this.config.cycleSec;
    for (let k = 0; k < bs.length; k++) {
      const bp = bs[k]!;
      const mv = bp.move;
      if (!mv) continue;
      const off = mv.amplitude * Math.sin(2 * Math.PI * (t / mv.periodSec + mv.phase));
      bp.x = this.bumperBase[2 * k]! + (mv.axis === 'x' ? off : 0);
      bp.y = this.bumperBase[2 * k + 1]! + (mv.axis === 'y' ? off : 0);
    }
  }

  private tickPierce(b: Ball): void {
    const ids = b.hitCdIds;
    const fr = b.hitCdFrames;
    for (let k = 0; k < PIERCE_SLOTS; k++) {
      if (ids[k] === -1) continue;
      if (fr[k]! <= 1) ids[k] = -1;
      else fr[k] = fr[k]! - 1;
    }
  }

  /** Um sub-passo de um orbe. O chão reflete (restituição do chão); orbes só saem por recall(). */
  private subStep(b: Ball, subDamp: number, N: number): void {
    const cfg = this.config;
    const W = cfg.worldWidth;
    const H = cfg.worldHeight;

    b.x += b.vx / N;
    b.y += b.vy / N;
    b.vx *= subDamp;
    b.vy *= subDamp;

    // Anti-loop horizontal
    if (Math.abs(b.vy) < cfg.antiLoopMaxVy && Math.abs(b.vx) > cfg.antiLoopMinVx) {
      b.vy += b.y < H / 2 ? cfg.antiLoopNudge : -cfg.antiLoopNudge;
    }

    // Paredes laterais (normal ±x; reflete só se v·n < 0)
    if (b.x < b.r) {
      b.x = b.r;
      this.sideWall(b, 'left', b.vx < 0);
    } else if (b.x > W - b.r) {
      b.x = W - b.r;
      this.sideWall(b, 'right', b.vx > 0);
    }

    // Teto
    if (b.y < b.r) {
      b.y = b.r;
      if (b.vy < 0) b.vy = -b.vy * cfg.ceilingRestitution;
      b.bounced = true;
      let cloneId = -1;
      const wc = this.wallClone;
      if (wc && !b.ceilingHit && !b.temp) {
        const c = this.spawnBall(b.x, b.y + wc.offsetY, b.vx * wc.vxMult, b.vy, wc.radius, true);
        if (c) {
          c.bounced = true;
          c.ceilingHit = true;
          c.age = b.age;
          cloneId = c.id;
        }
      }
      b.ceilingHit = true;
      this.emit('ceilingHit', b).cloneId = cloneId;
    } else if (b.y > H - b.r) {
      // Chão: quica (GDD/slice), não remove o orbe.
      b.y = H - b.r;
      if (b.vy > 0) b.vy = -b.vy * cfg.floorRestitution;
      // Decisão 16: o chão não ativa a Tabela Letal (não marca `bounced`).
      this.emit('floorHit', b);
    }

    this.collideRings(b);
    this.collideBumpers(b);
    this.collidePillars(b);
    if (this.arena.crates) this.collideCrates(b);
    if (this.arena.obstacles) this.collideObstacles(b);
    if (this.arena.portals) this.collidePortals(b);
    this.collideEnemies(b);
  }

  /**
   * Contato do círculo (lx, ly, r) com o AABB [x0, x0+w]×[y0, y0+h] (mesma regra do pilar).
   * Preenche cnx/cny (normal) e cpx/cpy (ponto de contato); false = sem contato.
   */
  private contactRect(lx: number, ly: number, r: number, x0: number, y0: number, w: number, h: number): boolean {
    const cx = Math.max(x0, Math.min(lx, x0 + w));
    const cy = Math.max(y0, Math.min(ly, y0 + h));
    const pdx = lx - cx;
    const pdy = ly - cy;
    const pdist = Math.hypot(pdx, pdy);
    if (pdist > EPS_AABB) {
      if (pdist >= r) return false;
      this.cnx = pdx / pdist;
      this.cny = pdy / pdist;
      this.cpx = cx;
      this.cpy = cy;
      return true;
    }
    const dl = lx - x0;
    const dr = x0 + w - lx;
    const dt = ly - y0;
    const db = y0 + h - ly;
    const m = Math.min(dl, dr, dt, db);
    this.cnx = 0;
    this.cny = 0;
    this.cpx = lx;
    this.cpy = ly;
    if (m === dl) {
      this.cnx = -1;
      this.cpx = x0;
    } else if (m === dr) {
      this.cnx = 1;
      this.cpx = x0 + w;
    } else if (m === dt) {
      this.cny = -1;
      this.cpy = y0;
    } else {
      this.cny = 1;
      this.cpy = y0 + h;
    }
    return true;
  }

  /** Reflete pela normal (cnx, cny) se v·n < 0 e reposiciona o orbe a `dist` do ponto (cpx, cpy). true = refletiu. */
  private resolveContact(b: Ball, dist: number): boolean {
    const nx = this.cnx;
    const ny = this.cny;
    const dot = b.vx * nx + b.vy * ny;
    b.x = this.cpx + nx * dist;
    b.y = this.cpy + ny * dist;
    if (dot >= 0) return false;
    b.vx -= 2 * dot * nx;
    b.vy -= 2 * dot * ny;
    b.bounced = true;
    return true;
  }

  /** Caixote quebrável (T-172): bloqueia como pilar; cada golpe (quique) tira 1 de hp; 0 = quebrado. */
  private collideCrates(b: Ball): void {
    const crates = this.arena.crates!;
    const gap = this.config.pillarGap;
    for (let k = 0; k < crates.length; k++) {
      const c = crates[k]!;
      if (c.hp <= 0) continue;
      if (!this.contactRect(b.x, b.y, b.r, c.x, c.y, c.w, c.h)) continue;
      if (!this.resolveContact(b, b.r + gap)) continue;
      c.hp--;
      this.emit(c.hp > 0 ? 'crateHit' : 'crateBreak', b).index = k;
    }
  }

  /** Obstáculos do cenário (T-172): círculo, cápsula, retângulo girado; arbusto só freia. */
  private collideObstacles(b: Ball): void {
    const obs = this.arena.obstacles!;
    const gap = this.config.pillarGap;
    for (let k = 0; k < obs.length; k++) {
      const o = obs[k]!;
      let hit = false;
      if (o.shape === 'box') {
        const cs = this.obsCos[k]!;
        const sn = this.obsSin[k]!;
        const dx = b.x - o.x;
        const dy = b.y - o.y;
        // Para o referencial local (rotação -θ).
        const lx = dx * cs + dy * sn;
        const ly = -dx * sn + dy * cs;
        if (!this.contactRect(lx, ly, b.r, -o.w / 2, -o.h / 2, o.w, o.h)) continue;
        // De volta ao mundo (rotação +θ).
        const nx = this.cnx * cs - this.cny * sn;
        const ny = this.cnx * sn + this.cny * cs;
        const px = o.x + this.cpx * cs - this.cpy * sn;
        const py = o.y + this.cpx * sn + this.cpy * cs;
        this.cnx = nx;
        this.cny = ny;
        this.cpx = px;
        this.cpy = py;
        hit = this.resolveContact(b, b.r + gap);
      } else {
        // Círculo (centro) ou cápsula (ponto mais próximo do segmento).
        let qx: number;
        let qy: number;
        let tx = 0;
        let ty = 0;
        if (o.shape === 'circle') {
          qx = o.x;
          qy = o.y;
        } else {
          const sx = o.x2 - o.x1;
          const sy = o.y2 - o.y1;
          const len2 = sx * sx + sy * sy;
          const t = len2 > 0 ? Math.max(0, Math.min(1, ((b.x - o.x1) * sx + (b.y - o.y1) * sy) / len2)) : 0;
          qx = o.x1 + sx * t;
          qy = o.y1 + sy * t;
          tx = sx;
          ty = sy;
        }
        const dx = b.x - qx;
        const dy = b.y - qy;
        const dist = Math.hypot(dx, dy);
        if (dist >= b.r + o.r) continue;
        if (o.shape === 'circle' && o.brake !== undefined) {
          const f = this.obsBrake[k]!;
          b.vx *= f;
          b.vy *= f;
          continue;
        }
        if (dist > EPS_CIRCLE) {
          this.cnx = dx / dist;
          this.cny = dy / dist;
        } else {
          // Centro sobre o eixo: sai pela perpendicular da cápsula (ou para cima no círculo).
          const tl = Math.hypot(tx, ty);
          this.cnx = tl > 0 ? -ty / tl : 0;
          this.cny = tl > 0 ? tx / tl : -1;
        }
        this.cpx = qx;
        this.cpy = qy;
        hit = this.resolveContact(b, b.r + o.r + gap);
      }
      if (hit) this.emit('obstacleHit', b).index = k;
    }
  }

  /** Portais (T-172): entra no centro de uma ponta, sai na borda da outra com a mesma velocidade; recarga por orbe. */
  private collidePortals(b: Ball): void {
    if (b.portalCd > 0) return;
    const portals = this.arena.portals!;
    for (let k = 0; k < portals.length; k++) {
      const pt = portals[k]!;
      let from = pt.a;
      let to = pt.b;
      if (Math.hypot(b.x - from.x, b.y - from.y) >= from.r) {
        from = pt.b;
        to = pt.a;
        if (Math.hypot(b.x - from.x, b.y - from.y) >= from.r) continue;
      }
      const sp = Math.hypot(b.vx, b.vy);
      const out = to.r + this.config.pillarGap;
      b.x = to.x + (sp > EPS_CIRCLE ? (b.vx / sp) * out : 0);
      b.y = to.y + (sp > EPS_CIRCLE ? (b.vy / sp) * out : 0);
      b.portalCd = this.portalCdTicks[k]!;
      this.emit('portalPass', b).index = k;
      return;
    }
  }

  /** Índice do trecho especial que contém o orbe nesta parede, ou -1. */
  private segmentAt(side: 'left' | 'right', y: number): number {
    const walls = this.arena.walls;
    if (!walls) return -1;
    for (let k = 0; k < walls.length; k++) {
      const w = walls[k]!;
      if (w.side === side && y >= w.from && y <= w.to) return k;
    }
    return -1;
  }

  /** Quique na parede lateral (já reposicionado); `approaching` = v·n < 0. Trechos especiais: T-171. */
  private sideWall(b: Ball, side: 'left' | 'right', approaching: boolean): void {
    const cfg = this.config;
    b.bounced = true;
    const k = this.segmentAt(side, b.y);
    const w: WallSegment | undefined = k >= 0 ? this.arena.walls![k] : undefined;
    if (!w || !approaching) {
      if (approaching) b.vx = -b.vx * cfg.wallRestitution;
      this.emit('wallHit', b).segment = k;
      return;
    }
    if (w.kind === 'bumper') {
      b.vx = -b.vx;
      const sp = Math.hypot(b.vx, b.vy);
      const spd = Math.min(cfg.bumperMaxSpeed, Math.max(cfg.bumperMinSpeed, sp * cfg.bumperBoost));
      if (sp > EPS_CIRCLE) {
        b.vx = (b.vx / sp) * spd;
        b.vy = (b.vy / sp) * spd;
      }
      b.x += side === 'left' ? cfg.bumperGap : -cfg.bumperGap;
      const e = this.emit('bumperHit', b);
      e.segment = k;
      return;
    }
    b.vx = -b.vx * cfg.wallRestitution;
    if (w.kind === 'boost') {
      const sp = Math.hypot(b.vx, b.vy);
      const target = Math.max(sp, Math.min(sp * w.factor, w.maxSpeed, this.boostCap));
      if (sp > EPS_CIRCLE && target > sp) {
        b.vx = (b.vx / sp) * target;
        b.vy = (b.vy / sp) * target;
      }
      this.emit('wallHit', b).segment = k;
      return;
    }
    // multiply: só orbes principais, um toque por orbe, até maxPerShot clones do trecho por tiro.
    let cloneId = -1;
    if (!b.temp && !b.multiplied) {
      b.multiplied = true;
      const n = Math.min(w.count, w.maxPerShot - this.segSpawned[k]!);
      const base = Math.atan2(b.vy, b.vx);
      const spd = Math.hypot(b.vx, b.vy);
      for (let j = 0; j < n; j++) {
        const off = cfg.cloneAngle * ((j >> 1) + 1) * (j % 2 === 0 ? 1 : -1);
        const c = this.spawnBall(b.x, b.y, Math.cos(base + off) * spd, Math.sin(base + off) * spd, cfg.cloneRadius, true);
        if (!c) break;
        c.bounced = true;
        c.age = b.age;
        this.segSpawned[k] = this.segSpawned[k]! + 1;
        if (cloneId < 0) cloneId = c.id;
      }
    }
    const e = this.emit('wallHit', b);
    e.segment = k;
    e.cloneId = cloneId;
  }

  private collideRings(b: Ball): void {
    if (b.ringUsed) return;
    const rings = this.arena.rings;
    const cfg = this.config;
    for (let k = 0; k < rings.length; k++) {
      const rg = rings[k]!;
      if (Math.hypot(b.x - rg.x, b.y - rg.y) >= rg.r) continue;
      b.ringUsed = true;
      let cloneId = -1;
      if (this.ballCount < cfg.maxBalls) {
        const ang = Math.atan2(b.vy, b.vx) + (this.rng.next() > 0.5 ? cfg.cloneAngle : -cfg.cloneAngle);
        const spd = Math.hypot(b.vx, b.vy);
        const c = this.spawnBall(b.x, b.y, Math.cos(ang) * spd, Math.sin(ang) * spd, cfg.cloneRadius, true);
        if (c) {
          c.bounced = b.bounced;
          c.age = b.age;
          cloneId = c.id;
        }
      }
      const e = this.emit('ringPass', b);
      e.index = k;
      e.cloneId = cloneId;
      return;
    }
  }

  private collideBumpers(b: Ball): void {
    const bumpers = this.arena.bumpers;
    const cfg = this.config;
    for (let k = 0; k < bumpers.length; k++) {
      const bp = bumpers[k]!;
      const dx = b.x - bp.x;
      const dy = b.y - bp.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= b.r + bp.r || dist <= EPS_CIRCLE) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const spd = Math.min(cfg.bumperMaxSpeed, Math.max(cfg.bumperMinSpeed, Math.hypot(b.vx, b.vy) * cfg.bumperBoost));
      b.vx = nx * spd;
      b.vy = ny * spd;
      b.x = bp.x + nx * (b.r + bp.r + cfg.bumperGap);
      b.y = bp.y + ny * (b.r + bp.r + cfg.bumperGap);
      b.bounced = true;
      this.emit('bumperHit', b).index = k;
    }
  }

  private collidePillars(b: Ball): void {
    const pillars = this.arena.pillars;
    const gap = this.config.pillarGap;
    for (let k = 0; k < pillars.length; k++) {
      const pl = pillars[k]!;
      const cx = Math.max(pl.x, Math.min(b.x, pl.x + pl.w));
      const cy = Math.max(pl.y, Math.min(b.y, pl.y + pl.h));
      let nx: number;
      let ny: number;
      let px: number;
      let py: number;
      const pdx = b.x - cx;
      const pdy = b.y - cy;
      const pdist = Math.hypot(pdx, pdy);
      if (pdist > EPS_AABB) {
        if (pdist >= b.r) continue;
        nx = pdx / pdist;
        ny = pdy / pdist;
        px = cx;
        py = cy;
      } else {
        // Centro dentro do AABB: sai pela face mais próxima.
        const dl = b.x - pl.x;
        const dr = pl.x + pl.w - b.x;
        const dt = b.y - pl.y;
        const db = pl.y + pl.h - b.y;
        const m = Math.min(dl, dr, dt, db);
        nx = 0;
        ny = 0;
        px = b.x;
        py = b.y;
        if (m === dl) {
          nx = -1;
          px = pl.x;
        } else if (m === dr) {
          nx = 1;
          px = pl.x + pl.w;
        } else if (m === dt) {
          ny = -1;
          py = pl.y;
        } else {
          ny = 1;
          py = pl.y + pl.h;
        }
      }
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.bounced = true;
        this.emit('pillarHit', b).index = k;
      }
      b.x = px + nx * (b.r + gap);
      b.y = py + ny * (b.r + gap);
    }
  }

  private collideEnemies(b: Ball): void {
    const enemies = this.arena.enemies;
    const gap = this.config.enemyGap;
    for (let k = 0; k < enemies.length; k++) {
      const en = enemies[k]!;
      const dx = b.x - en.x;
      const dy = b.y - en.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= b.r + en.r || dist <= EPS_CIRCLE) continue;
      // Orbe Fantasma já atravessando este inimigo (cooldown ativo): segue sem empurrão nem
      // `blocked` falso ao sair pelo lado do escudo (QA M2-02).
      if (b.pierce && this.pierceActive(b, en.id)) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const blocked = en.frontShield !== undefined && ny > en.frontShield.minNormalY;
      if (b.pierce && !blocked) {
        // Orbe Fantasma: atravessa; um acerto por inimigo a cada pierceCooldownFrames.
        if (!this.pierceReady(b, en.id)) continue;
      } else {
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
        }
        b.x = en.x + nx * (b.r + en.r + gap);
        b.y = en.y + ny * (b.r + en.r + gap);
      }
      const e = this.emit('enemyHit', b);
      e.enemyId = en.id;
      e.blocked = blocked;
    }
  }

  /** true se o orbe perfurante está em cooldown para este inimigo (não altera estado). */
  private pierceActive(b: Ball, enemyId: number): boolean {
    const ids = b.hitCdIds;
    for (let k = 0; k < PIERCE_SLOTS; k++) if (ids[k] === enemyId) return true;
    return false;
  }

  /** true (e registra o cooldown) se o orbe perfurante pode acertar este inimigo agora. */
  private pierceReady(b: Ball, enemyId: number): boolean {
    const ids = b.hitCdIds;
    const fr = b.hitCdFrames;
    let free = -1;
    let oldest = 0;
    for (let k = 0; k < PIERCE_SLOTS; k++) {
      if (ids[k] === enemyId) return false;
      if (ids[k] === -1) {
        if (free === -1) free = k;
      } else if (fr[k]! < fr[oldest]!) oldest = k;
    }
    const slot = free === -1 ? oldest : free;
    ids[slot] = enemyId;
    fr[slot] = this.config.pierceCooldownFrames;
    return true;
  }

  private emit(type: PhysicsEventType, b: Ball): PhysicsEvent {
    if (this.eventCount >= this.eventPool.length) {
      // Cresce só quando a capacidade é excedida (raro); não aloca em regime.
      const n = this.eventPool.length;
      for (let i = 0; i < n; i++) this.eventPool.push(makeEvent());
    }
    const e = this.eventPool[this.eventCount++]!;
    e.type = type;
    e.ballId = b.id;
    e.index = -1;
    e.enemyId = -1;
    e.cloneId = -1;
    e.segment = -1;
    e.blocked = false;
    e.x = b.x;
    e.y = b.y;
    e.bounced = b.bounced;
    e.temp = b.temp;
    return e;
  }
}
