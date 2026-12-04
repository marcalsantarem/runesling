import { describe, expect, it } from 'vitest';
import { CombatResolver } from '../../src/core/CombatResolver';
import { PhysicsEngine } from '../../src/core/PhysicsEngine';
import { loadGameData, validateGameData, type ArenaDef, type GameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import type { Arena, CrateShape, ObstacleShape, PhysicsEvent, PortalShape } from '../../src/match/physicsTypes';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { createRunState } from '../../src/match/RunState';

/** T-172: caixote quebrável, obstáculos do cenário (círculo, cápsula, retângulo girado, arbusto) e portais. */
const data = loadGameData();
const PURE = { dampEarly: 1, dampLate: 1, antiLoopNudge: 0, wallRestitution: 1, ceilingRestitution: 1 } as const;

function arena(extra: Partial<Arena>): Arena {
  return { bumpers: [], pillars: [], rings: [], enemies: [], ...extra };
}

function collect(e: PhysicsEngine, frames: number): PhysicsEvent[] {
  const out: PhysicsEvent[] = [];
  for (let f = 0; f < frames; f++) {
    const n = e.step(1);
    for (let i = 0; i < n; i++) out.push({ ...e.getEvent(i) });
  }
  return out;
}

describe('caixote quebrável', () => {
  const crate = (hits: number): CrateShape => ({ x: 160, y: 100, w: 40, h: 20, hits, hp: hits });

  it('bloqueia como pilar até levar `hits` golpes; o último emite crateBreak e o caixote some', () => {
    const c = crate(2);
    const e = new PhysicsEngine(arena({ crates: [c] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    const evs = collect(e, 400);
    const hits = evs.filter((x) => x.type === 'crateHit' || x.type === 'crateBreak');
    expect(hits.map((x) => x.type)).toEqual(['crateHit', 'crateBreak']);
    expect(hits.every((x) => x.index === 0 && x.bounced)).toBe(true);
    expect(c.hp).toBe(0);
    // Quebrado: o orbe passa por dentro (sobe até o teto sem novo golpe).
    expect(evs.filter((x) => x.type === 'ceilingHit').length).toBeGreaterThan(0);
  });

  it('conta como quique (Tabela Letal / countBounce) no combate', () => {
    const s = createRunState(data);
    const comb = new CombatResolver(s, data, data.stages['crypt_obsidian']!, new Rng(1));
    const ev: PhysicsEvent = { type: 'crateHit', ballId: 3, index: 0, enemyId: -1, cloneId: -1, segment: -1, blocked: false, x: 0, y: 0, bounced: true, temp: false };
    const engine = { eventsCount: 1, getEvent: () => ev, getArena: () => arena({}) };
    comb.processPhysics(engine as unknown as PhysicsEngine);
    expect((comb as unknown as { orbBounces: Map<number, number> }).orbBounces.get(3)).toBe(1);
  });

  it("respawn 'wave' volta na nova onda; o padrão ('never') fica quebrado", () => {
    const base = data.arenas['arena_crypt_standard']!;
    const def: ArenaDef = {
      ...base,
      crates: [
        { x: 10, y: 10, w: 20, h: 20, hits: 2, respawn: 'wave' },
        { x: 40, y: 10, w: 20, h: 20, hits: 2 },
      ],
    };
    const d = { ...data, arenas: { ...data.arenas, arena_crypt_standard: def } } as GameData;
    const m = new Match(d, 'crypt_obsidian', new Rng(3));
    const crates = m.engine.getArena().crates!;
    crates[0]!.hp = 0;
    crates[1]!.hp = 0;
    const wave = m.state.wave;
    m.state.hp = m.state.maxHp = 1e9;
    for (let i = 0; i < 4000 && m.state.wave === wave; i++) {
      if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
      if (m.state.phase === 'aim') m.launch(-Math.PI / 2 + ((i % 5) - 2) * 0.3, 13);
      m.step(2);
    }
    expect(m.state.wave).toBe(wave + 1);
    expect(crates[0]!.hp).toBe(2);
    expect(crates[1]!.hp).toBe(0);
  });
});

describe('obstáculos do cenário', () => {
  it('pedra (círculo) reflete e emite obstacleHit', () => {
    const rock: ObstacleShape = { kind: 'rock', shape: 'circle', x: 180, y: 150, r: 22 };
    const e = new PhysicsEngine(arena({ obstacles: [rock] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    const ev = collect(e, 40).find((x) => x.type === 'obstacleHit')!;
    expect(ev.index).toBe(0);
    expect(e.getBall(0).vy).toBeGreaterThan(0);
  });

  it('tronco (cápsula) reflete pela normal do segmento, inclusive na ponta', () => {
    const log: ObstacleShape = { kind: 'log', shape: 'capsule', x1: 120, y1: 150, x2: 240, y2: 150, r: 8 };
    const e = new PhysicsEngine(arena({ obstacles: [log] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    collect(e, 40);
    expect(e.getBall(0).vy).toBeCloseTo(6, 9);
    const f = new PhysicsEngine(arena({ obstacles: [log] }), new Rng(1), PURE);
    f.spawnBall(100, 150, 6, 0); // de lado, contra a ponta esquerda
    collect(f, 5);
    expect(f.getBall(0).vx).toBeLessThan(0);
  });

  it('retângulo girado 90° equivale ao retângulo em pé', () => {
    const box: ObstacleShape = { kind: 'log', shape: 'box', x: 180, y: 150, w: 60, h: 10, angleDeg: 90 };
    const e = new PhysicsEngine(arena({ obstacles: [box] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    collect(e, 60);
    const b = e.getBall(0);
    expect(b.vy).toBeCloseTo(6, 9);
    expect(b.y).toBeGreaterThan(150 + 30); // não entrou na caixa (meia altura girada = 30)
  });

  it('retângulo girado 45° desvia o orbe vertical para o lado', () => {
    const box: ObstacleShape = { kind: 'log', shape: 'box', x: 180, y: 150, w: 80, h: 10, angleDeg: 45 };
    const e = new PhysicsEngine(arena({ obstacles: [box] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    collect(e, 40);
    const b = e.getBall(0);
    expect(Math.abs(b.vx)).toBeCloseTo(6, 6);
    expect(Math.abs(b.vy)).toBeLessThan(1e-6);
  });

  it('arbusto só freia: atravessa sem quique e sem evento', () => {
    const bush: ObstacleShape = { kind: 'bush', shape: 'circle', x: 180, y: 200, r: 30, brake: 0.9 };
    const e = new PhysicsEngine(arena({ obstacles: [bush] }), new Rng(1), PURE);
    e.spawnBall(180, 300, 0, -6);
    const evs = collect(e, 30);
    const b = e.getBall(0);
    expect(evs.some((x) => x.type === 'obstacleHit')).toBe(false);
    expect(b.vy).toBeLessThan(0);
    expect(b.vy).toBeGreaterThan(-6 * 0.9);
    expect(b.bounced).toBe(false);
  });
});

describe('portal de teleporte', () => {
  const pair: PortalShape = { a: { x: 100, y: 300, r: 14 }, b: { x: 260, y: 150, r: 14 }, cooldownSec: 0.2 };

  it('entra em A e sai em B com a mesma velocidade, fora da ponta B', () => {
    const e = new PhysicsEngine(arena({ portals: [pair] }), new Rng(1), { ...PURE, cycleSec: 1 / 120 });
    e.spawnBall(100, 360, 0, -5);
    const ev = collect(e, 20).find((x) => x.type === 'portalPass')!;
    expect(ev.index).toBe(0);
    expect(ev.x).toBeCloseTo(260, 6);
    expect(ev.y).toBeLessThan(150 - 14);
    const b = e.getBall(0);
    expect(b.vx).toBeCloseTo(0, 9);
    expect(b.vy).toBeCloseTo(-5, 9);
  });

  it('recarga impede o laço: com as pontas na mesma linha, um orbe não fica trocando a cada ciclo', () => {
    const near: PortalShape = { a: { x: 180, y: 300, r: 14 }, b: { x: 180, y: 250, r: 14 }, cooldownSec: 0.5 };
    const e = new PhysicsEngine(arena({ portals: [near] }), new Rng(1), { ...PURE, cycleSec: 1 / 60 });
    e.spawnBall(180, 340, 0, -4);
    const passes = collect(e, 60).filter((x) => x.type === 'portalPass');
    expect(passes.length).toBeGreaterThan(0);
    expect(passes.length).toBeLessThanOrEqual(3);
  });

  it('determinístico: mesma semente, mesmo resultado', () => {
    const run = () => {
      const e = new PhysicsEngine(arena({ portals: [pair], obstacles: [{ kind: 'rock', shape: 'circle', x: 200, y: 200, r: 20 }] }), new Rng(9));
      e.launch(180, 468, -1.9, 13, 3);
      collect(e, 300);
      return Array.from({ length: e.activeCount }, (_, i) => [e.getBall(i).x, e.getBall(i).y]);
    };
    expect(run()).toEqual(run());
  });
});

describe('dados e arenas atuais', () => {
  it('arena de teste tem os elementos novos e é válida; validação recusa formatos ruins', () => {
    expect(validateGameData(data)).toEqual([]);
    const t = data.arenas['arena_test_elements']!;
    expect(t.crates!.length).toBeGreaterThan(0);
    expect(t.obstacles!.map((o) => o.shape).sort()).toEqual(['box', 'capsule', 'circle', 'circle']);
    expect(t.portals!.length).toBe(1);
    const bad = {
      ...t,
      crates: [{ x: 10, y: 10, w: 20, h: 20, hits: 0 }],
      obstacles: [
        { kind: 'bush', shape: 'circle', x: 50, y: 50, r: 10, brake: 1.5 },
        { kind: 'x', shape: 'triangle', x: 1, y: 1 },
      ],
      portals: [{ a: { x: 50, y: 50, r: 14 }, b: { x: 60, y: 50, r: 14 }, cooldownSec: 0.3 }],
    } as unknown as ArenaDef;
    const errs = validateGameData({ ...data, arenas: { ...data.arenas, arena_test_elements: bad } } as GameData);
    expect(errs.some((x) => x.includes('caixote inválido'))).toBe(true);
    expect(errs.some((x) => x.includes('forma inválida (bush)'))).toBe(true);
    expect(errs.some((x) => x.includes('kind/shape inválidos'))).toBe(true);
    expect(errs.some((x) => x.includes('pontas sobrepostas'))).toBe(true);
  });

  it('arenas sem os campos novos: mesma semente = mesmo resultado que com listas vazias', () => {
    const crypt = data.arenas['arena_crypt_standard']!;
    expect(crypt.crates ?? crypt.obstacles ?? crypt.portals).toBeUndefined();
    const empty: GameData = { ...data, arenas: { ...data.arenas, arena_crypt_standard: { ...crypt, crates: [], obstacles: [], portals: [] } } } as GameData;
    const run = (d: GameData, realtime: boolean) => {
      const m = new Match(d, 'crypt_obsidian', new Rng(11), {}, undefined, realtime ? { realtime: loadRealtimeDef() } : {});
      m.state.hp = m.state.maxHp = 1e9;
      for (let i = 0; i < 900; i++) {
        if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
        if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 7) - 3) * 0.3, 13);
        m.step(2);
      }
      return JSON.stringify([m.state.wave, m.state.turn, m.state.enemies.map((e) => [e.x, e.y, e.hp]), m.state.gold]);
    };
    for (const rt of [false, true]) expect(run(empty, rt)).toBe(run(data, rt));
  });

  it('a arena de teste roda em partida real (tempo real) e os elementos são tocados', () => {
    const d = { ...data, stages: { ...data.stages, crypt_obsidian: { ...data.stages['crypt_obsidian']!, arenaId: 'arena_test_elements' } } } as GameData;
    const m = new Match(d, 'crypt_obsidian', new Rng(5), {}, undefined, { realtime: loadRealtimeDef() });
    m.state.hp = m.state.maxHp = 1e9;
    const seen = new Set<string>();
    for (let i = 0; i < 2500; i++) {
      if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
      if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 9) - 4) * 0.35, 13);
      m.step(2);
      for (let k = 0; k < m.engine.eventsCount; k++) seen.add(m.engine.getEvent(k).type);
      expect(m.engine.activeCount).toBeLessThanOrEqual(data.rules.maxActiveOrbs);
    }
    expect(seen.has('obstacleHit')).toBe(true);
    expect(seen.has('crateHit') || seen.has('crateBreak')).toBe(true);
  });
});
