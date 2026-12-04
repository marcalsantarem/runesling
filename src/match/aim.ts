/**
 * Mira (GDD §2.1/§2.2): ângulo com trava, cancelamento, potência, leque e previsão.
 * TS puro, sem Phaser. A previsão escreve num buffer reutilizável (sem alocação por frame).
 */
import type { GameData } from '../data/types';
import type { Arena } from './physicsTypes';

export interface AimConfig {
  /** Margem da trava: −π + m ≤ θ ≤ −m. */
  angleMargin: number;
  cancelDistance: number;
  basePower: number;
  powerBonus: number;
  powerDistance: number;
  /** Abertura entre orbes do leque (slice: 0.085 rad). */
  fanSpread: number;
  /** Margem das paredes na previsão (slice: 8). */
  previewMargin: number;
  previewStep: number;
  /** Comprimento da linha com 1 e 2 quiques (slice: 310 / 460). */
  previewLength1: number;
  previewLength2: number;
  worldWidth: number;
}

export const DEFAULT_AIM_CONFIG: Readonly<AimConfig> = Object.freeze({
  angleMargin: 0.14,
  cancelDistance: 14,
  basePower: 9.5,
  powerBonus: 3.8,
  powerDistance: 120,
  fanSpread: 0.085,
  previewMargin: 8,
  previewStep: 4,
  previewLength1: 310,
  previewLength2: 460,
  worldWidth: 360,
});

/** Config da mira a partir de `rules.launch`/`rules.world` (números do JSON); o resto do padrão do slice. */
export function aimConfigFromRules(data: GameData): AimConfig {
  const l = data.rules.launch;
  return {
    ...DEFAULT_AIM_CONFIG,
    angleMargin: l.minAngleRad,
    cancelDistance: l.cancelPullPx,
    basePower: l.v0Base,
    powerBonus: l.v0Bonus,
    powerDistance: l.pullForMaxPx,
    fanSpread: l.multishotSpreadRad,
    worldWidth: data.rules.world.width,
  };
}

export interface Aim {
  angle: number;
  power: number;
}

/** Trava o ângulo para sempre apontar para cima. */
export function clampAimAngle(angle: number, cfg: Readonly<AimConfig> = DEFAULT_AIM_CONFIG): number {
  const m = cfg.angleMargin;
  if (angle > -m && angle <= Math.PI / 2) return -m;
  if (angle > Math.PI / 2 || angle < -Math.PI + m) return -Math.PI + m;
  return angle;
}

/** v0 = base + min(1, d/D)·bônus. */
export function aimPower(distance: number, cfg: Readonly<AimConfig> = DEFAULT_AIM_CONFIG): number {
  return cfg.basePower + Math.min(1, distance / cfg.powerDistance) * cfg.powerBonus;
}

/**
 * Ângulo e potência a partir do arrasto (puxar para trás, como estilingue: direção = início − atual).
 * Retorna null abaixo da distância de cancelamento. `out` evita alocação.
 */
export function aimAngle(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  cfg: Readonly<AimConfig> = DEFAULT_AIM_CONFIG,
  out: Aim = { angle: 0, power: 0 },
): Aim | null {
  const dx = startX - currentX;
  const dy = startY - currentY;
  const dist = Math.hypot(dx, dy);
  if (dist < cfg.cancelDistance) return null;
  out.angle = clampAimAngle(Math.atan2(dy, dx), cfg);
  out.power = aimPower(dist, cfg);
  return out;
}

/** Ângulo do orbe i num leque simétrico de `count` orbes. */
export function fanAngle(baseAngle: number, i: number, count: number, spread: number = DEFAULT_AIM_CONFIG.fanSpread): number {
  return baseAngle + (i - (count - 1) / 2) * spread;
}

/**
 * Previsão da trajetória com 1 ou 2 quiques: paredes laterais e teto e, com `arena`, os elementos dela
 * (T-175): bumper (posição atual, inclusive o que se move), pilar, caixote inteiro, obstáculo sólido
 * (pedra, tronco) e trecho de parede-bumper quicam; o arbusto (obstáculo com `brake`) é atravessado;
 * o portal leva a linha para a outra ponta. O raio do orbe na previsão é `previewMargin`.
 * Escreve pares (x, y) em `out` e retorna o número de pontos. O primeiro ponto é a origem;
 * os seguintes são os quiques e o ponto final. Um par (NaN, NaN) separa a entrada e a saída de um portal.
 */
export function predictTrajectory(
  x0: number,
  y0: number,
  angle: number,
  maxBounces: 1 | 2,
  out: Float32Array,
  cfg: Readonly<AimConfig> = DEFAULT_AIM_CONFIG,
  arena?: Readonly<Arena>,
): number {
  const m = cfg.previewMargin;
  const step = cfg.previewStep;
  const right = cfg.worldWidth - m;
  const length = maxBounces === 2 ? cfg.previewLength2 : cfg.previewLength1;
  const cap = out.length >> 1;
  const p = PREVIEW;
  p.vx = Math.cos(angle);
  p.vy = Math.sin(angle);
  p.x = x0;
  p.y = y0;
  let bounces = 0;
  let portals = 0;
  let n = 0;
  n = writePoint(out, n, cap, p.x, p.y);
  for (let s = 0; s < length; s += step) {
    p.x += p.vx * step;
    p.y += p.vy * step;
    if (p.x < m || p.x > right) {
      bounces++;
      if (bounces > maxBounces) break;
      p.vx = -p.vx;
      p.x = Math.max(m, Math.min(right, p.x));
      n = writePoint(out, n, cap, p.x, p.y);
    }
    if (p.y < m) {
      bounces++;
      if (bounces > maxBounces) break;
      p.vy = -p.vy;
      p.y = m;
      n = writePoint(out, n, cap, p.x, p.y);
    }
    if (!arena) continue;
    if (collideElements(p, arena, m)) {
      bounces++;
      if (bounces > maxBounces) break;
      n = writePoint(out, n, cap, p.x, p.y);
    }
    if (arena.portals && portals < MAX_PREVIEW_PORTALS && enterPortal(p, arena)) {
      portals++;
      n = writePoint(out, n, cap, p.ex, p.ey);
      n = writePoint(out, n, cap, Number.NaN, Number.NaN);
      n = writePoint(out, n, cap, p.x, p.y);
    }
  }
  // A ponta final respeita a margem mesmo quando o laço sai por excesso de quiques (QA M2-03).
  p.x = Math.max(m, Math.min(right, p.x));
  if (p.y < m) p.y = m;
  n = writePoint(out, n, cap, p.x, p.y);
  return n;
}

/** Folga da saída do portal (igual à `pillarGap` padrão do motor). */
const PORTAL_GAP = 0.5;

/** Limite de portais seguidos na previsão (evita laço entre as duas pontas). */
const MAX_PREVIEW_PORTALS = 2;

/** Estado do ponto da previsão (reutilizado: sem alocação por frame). ex/ey = entrada do último portal. */
interface PreviewPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ex: number;
  ey: number;
}
const PREVIEW: PreviewPoint = { x: 0, y: 0, vx: 0, vy: 0, ex: 0, ey: 0 };

/** Reflete a direção pela normal (nx, ny) se v·n < 0 e põe o ponto a `dist` de (cx, cy). true = quicou. */
function reflect(p: PreviewPoint, nx: number, ny: number, cx: number, cy: number, dist: number): boolean {
  const dot = p.vx * nx + p.vy * ny;
  p.x = cx + nx * dist;
  p.y = cy + ny * dist;
  if (dot >= 0) return false;
  p.vx -= 2 * dot * nx;
  p.vy -= 2 * dot * ny;
  return true;
}

/** Contato do ponto (raio r) com o AABB, como no motor; reflete e reposiciona. true = quicou. */
function reflectRect(p: PreviewPoint, lx: number, ly: number, r: number, x0: number, y0: number, w: number, h: number, cs: number, sn: number, ox: number, oy: number): boolean {
  const cx = Math.max(x0, Math.min(lx, x0 + w));
  const cy = Math.max(y0, Math.min(ly, y0 + h));
  const dx = lx - cx;
  const dy = ly - cy;
  const d = Math.hypot(dx, dy);
  let nx = 0;
  let ny = 0;
  let px = cx;
  let py = cy;
  if (d > 1e-9) {
    if (d >= r) return false;
    nx = dx / d;
    ny = dy / d;
  } else {
    const dl = lx - x0;
    const dr = x0 + w - lx;
    const dt = ly - y0;
    const db = y0 + h - ly;
    const mn = Math.min(dl, dr, dt, db);
    px = lx;
    py = ly;
    if (mn === dl) {
      nx = -1;
      px = x0;
    } else if (mn === dr) {
      nx = 1;
      px = x0 + w;
    } else if (mn === dt) {
      ny = -1;
      py = y0;
    } else {
      ny = 1;
      py = y0 + h;
    }
  }
  // Do referencial local (rotação −θ) de volta ao mundo (+θ).
  return reflect(p, nx * cs - ny * sn, nx * sn + ny * cs, ox + px * cs - py * sn, oy + px * sn + py * cs, r);
}

/** Quique do ponto nos elementos da arena (um por passo). Trecho de parede-bumper reflete como a parede. */
function collideElements(p: PreviewPoint, arena: Readonly<Arena>, r: number): boolean {
  const bs = arena.bumpers;
  for (let k = 0; k < bs.length; k++) {
    const b = bs[k]!;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d >= r + b.r || d <= 1e-9) continue;
    // Bumper: o orbe sai na direção da normal (mesma regra do motor).
    p.vx = dx / d;
    p.vy = dy / d;
    p.x = b.x + p.vx * (r + b.r);
    p.y = b.y + p.vy * (r + b.r);
    return true;
  }
  const pl = arena.pillars;
  for (let k = 0; k < pl.length; k++) {
    const q = pl[k]!;
    if (reflectRect(p, p.x, p.y, r, q.x, q.y, q.w, q.h, 1, 0, 0, 0)) return true;
  }
  const cr = arena.crates;
  if (cr) {
    for (let k = 0; k < cr.length; k++) {
      const c = cr[k]!;
      if (c.hp > 0 && reflectRect(p, p.x, p.y, r, c.x, c.y, c.w, c.h, 1, 0, 0, 0)) return true;
    }
  }
  const obs = arena.obstacles;
  if (obs) {
    for (let k = 0; k < obs.length; k++) {
      const o = obs[k]!;
      if (o.shape === 'box') {
        const a = (o.angleDeg * Math.PI) / 180;
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        const dx = p.x - o.x;
        const dy = p.y - o.y;
        if (reflectRect(p, dx * cs + dy * sn, -dx * sn + dy * cs, r, -o.w / 2, -o.h / 2, o.w, o.h, cs, sn, o.x, o.y)) return true;
        continue;
      }
      if (o.shape === 'circle' && o.brake !== undefined) continue; // arbusto: atravessa sem quicar
      let qx: number;
      let qy: number;
      if (o.shape === 'circle') {
        qx = o.x;
        qy = o.y;
      } else {
        const sx = o.x2 - o.x1;
        const sy = o.y2 - o.y1;
        const len2 = sx * sx + sy * sy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - o.x1) * sx + (p.y - o.y1) * sy) / len2)) : 0;
        qx = o.x1 + sx * t;
        qy = o.y1 + sy * t;
      }
      const dx = p.x - qx;
      const dy = p.y - qy;
      const d = Math.hypot(dx, dy);
      if (d >= r + o.r || d <= 1e-9) continue;
      if (reflect(p, dx / d, dy / d, qx, qy, r + o.r)) return true;
    }
  }
  return false;
}

/** Entra no portal se o ponto estiver no círculo de uma ponta; sai na borda da outra com a mesma direção. */
function enterPortal(p: PreviewPoint, arena: Readonly<Arena>): boolean {
  const ps = arena.portals!;
  for (let k = 0; k < ps.length; k++) {
    const pt = ps[k]!;
    let from = pt.a;
    let to = pt.b;
    if (Math.hypot(p.x - from.x, p.y - from.y) >= from.r) {
      from = pt.b;
      to = pt.a;
      if (Math.hypot(p.x - from.x, p.y - from.y) >= from.r) continue;
    }
    p.ex = p.x;
    p.ey = p.y;
    const out = to.r + PORTAL_GAP;
    p.x = to.x + p.vx * out;
    p.y = to.y + p.vy * out;
    return true;
  }
  return false;
}

function writePoint(out: Float32Array, n: number, cap: number, x: number, y: number): number {
  if (n >= cap) return n;
  out[n * 2] = x;
  out[n * 2 + 1] = y;
  return n + 1;
}
