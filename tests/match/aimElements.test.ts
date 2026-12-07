import { describe, expect, it } from 'vitest';
import { loadGameData, type GameData } from '../../src/data/types';
import { aimConfigFromRules, predictTrajectory } from '../../src/match/aim';
import { Match } from '../../src/match/Match';
import type { Arena } from '../../src/match/physicsTypes';
import { Rng } from '../../src/match/rng';

/** T-175: a prévia da mira considera os elementos da `arena_test_elements`. */
const data = loadGameData();
const cfg = aimConfigFromRules(data);
const L = { x: 180, y: 468 };

function testArena(): Arena {
  const d = { ...data, stages: { ...data.stages, crypt_obsidian: { ...data.stages['crypt_obsidian']!, arenaId: 'arena_test_elements' } } } as GameData;
  return new Match(d, 'crypt_obsidian', new Rng(1)).engine.getArena();
}

function at(x: number, y: number, x0 = L.x, y0 = L.y): number {
  return Math.atan2(y - y0, x - x0);
}

function points(arena: Arena | undefined, angle: number, mb: 1 | 2 = 1, x0 = L.x, y0 = L.y): number[][] {
  const buf = new Float32Array(24);
  const n = predictTrajectory(x0, y0, angle, mb, buf, cfg, arena);
  const out: number[][] = [];
  for (let i = 0; i < n; i++) out.push([buf[i * 2]!, buf[i * 2 + 1]!]);
  return out;
}

describe('Mira — elementos da arena (T-175)', () => {
  it('atravessa o arbusto sem quicar e quica no bumper que se move na posição atual', () => {
    const a = testArena();
    const p = points(a, -Math.PI / 2);
    expect(p).toHaveLength(3);
    // Primeiro quique: embaixo do bumper (y 250 + 17 + 8), não no arbusto (y ≈ 362).
    expect(p[1]![1]).toBeGreaterThan(270);
    expect(p[1]![1]).toBeLessThan(280);
    // O bumper andou: a linha passa reto até o fim do alcance (310 px).
    a.bumpers[0]!.x = 260;
    const q = points(a, -Math.PI / 2);
    expect(q).toHaveLength(2);
    expect(q[1]![1]).toBeLessThan(162);
  });

  it('quica na pedra e no tronco (cápsula)', () => {
    const a = testArena();
    const rock = points(a, at(286, 116, 240, 300), 1, 240, 300);
    expect(Math.hypot(rock[1]![0]! - 286, rock[1]![1]! - 116)).toBeCloseTo(30, 0);
    const log = points(a, at(126, 128, 120, 300), 1, 120, 300);
    const [x, y] = log[1]!;
    // Distância ao segmento (96,118)–(156,138) ≈ r 7 + margem 8.
    const sx = 60;
    const sy = 20;
    const t = Math.max(0, Math.min(1, ((x! - 96) * sx + (y! - 118) * sy) / (sx * sx + sy * sy)));
    expect(Math.hypot(x! - (96 + sx * t), y! - (118 + sy * t))).toBeCloseTo(15, 0);
  });

  it('quica no caixote inteiro e passa pelo quebrado', () => {
    const a = testArena();
    const p = points(a, at(283, 330));
    expect(p[1]![1]).toBeGreaterThan(342);
    expect(p[1]![1]).toBeLessThan(355);
    a.crates![1]!.hp = 0;
    const q = points(a, at(283, 330));
    expect(q[1]![1]).toBeLessThan(330);
  });

  it('quica no trecho de parede-bumper como na parede', () => {
    const p = points(testArena(), at(8, 185, 180, 300), 1, 180, 300);
    expect(p[1]![0]).toBeCloseTo(8);
    expect(p[1]![1]).toBeGreaterThan(140);
    expect(p[1]![1]).toBeLessThan(230);
  });

  it('continua do outro lado do portal (separador NaN entre entrada e saída)', () => {
    const p = points(testArena(), at(40, 420));
    const k = p.findIndex((q) => Number.isNaN(q[0]));
    expect(k).toBeGreaterThan(0);
    expect(Math.hypot(p[k - 1]![0]! - 40, p[k - 1]![1]! - 420)).toBeLessThan(14);
    expect(Math.hypot(p[k + 1]![0]! - 330, p[k + 1]![1]! - 60)).toBeCloseTo(14.5, 0);
    expect(p[p.length - 1]![1]).toBeLessThan(60);
  });

  it('com arena: pontos dentro da margem e no máximo maxBounces quiques', () => {
    const a = testArena();
    for (let ang = -Math.PI + 0.14; ang <= -0.14; ang += 0.01) {
      for (const mb of [1, 2] as const) {
        const p = points(a, ang, mb);
        const finite = p.filter((q) => !Number.isNaN(q[0]));
        const seps = p.length - finite.length;
        // origem + quiques + fim + 2 pontos por portal (entrada e saída).
        expect(finite.length - 2 - 2 * seps).toBeLessThanOrEqual(mb);
        for (const [x, y] of finite) {
          expect(x!).toBeGreaterThanOrEqual(8 - 1e-4);
          expect(x!).toBeLessThanOrEqual(352 + 1e-4);
          expect(y!).toBeGreaterThanOrEqual(8 - 1e-4);
        }
      }
    }
  });
});
