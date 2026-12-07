import { describe, expect, it } from 'vitest';
import { CombatResolver, type CombatEvent } from '../../src/core/CombatResolver';
import { PhysicsEngine } from '../../src/core/PhysicsEngine';
import { loadGameData, validateGameData, type ArenaDef, type GameData } from '../../src/data/types';
import { Match, physicsConfigFromRules } from '../../src/match/Match';
import { boostSpeedCap, type Arena, type PhysicsEvent, type WallSegment } from '../../src/match/physicsTypes';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { addEnemy, createRunState, type EnemyState } from '../../src/match/RunState';

/** T-171: parede-bumper, parede multiplicadora, parede aceleradora e bumper que se move (decisão 139). */
const data = loadGameData();
const PURE = { dampEarly: 1, dampLate: 1, antiLoopNudge: 0, wallRestitution: 1, ceilingRestitution: 1 } as const;

function arena(walls?: WallSegment[], extra: Partial<Arena> = {}): Arena {
  return { bumpers: [], pillars: [], rings: [], enemies: [], ...(walls ? { walls } : {}), ...extra };
}

function collect(e: PhysicsEngine, frames: number, speed = 1): PhysicsEvent[] {
  const out: PhysicsEvent[] = [];
  for (let f = 0; f < frames; f++) {
    const n = e.step(speed);
    for (let i = 0; i < n; i++) out.push({ ...e.getEvent(i) });
  }
  return out;
}

describe('parede-bumper', () => {
  it('quica como bumper (velocidade mínima/teto do bumper) e emite bumperHit com index -1 e o trecho', () => {
    const e = new PhysicsEngine(arena([{ kind: 'bumper', side: 'left', from: 100, to: 300 }]), new Rng(1), PURE);
    e.spawnBall(20, 200, -5, 1);
    const ev = collect(e, 10).find((x) => x.type === 'bumperHit')!;
    expect(ev.index).toBe(-1);
    expect(ev.segment).toBe(0);
    const b = e.getBall(0);
    expect(b.vx).toBeGreaterThan(0);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(e.config.bumperMinSpeed, 5);
  });

  it('fora do trecho a parede é comum (wallHit, segment -1)', () => {
    const e = new PhysicsEngine(arena([{ kind: 'bumper', side: 'left', from: 100, to: 300 }]), new Rng(1), PURE);
    e.spawnBall(20, 400, -5, 0);
    const evs = collect(e, 10);
    expect(evs.some((x) => x.type === 'bumperHit')).toBe(false);
    expect(evs.find((x) => x.type === 'wallHit')!.segment).toBe(-1);
    expect(Math.hypot(e.getBall(0).vx, e.getBall(0).vy)).toBeCloseTo(5, 5);
  });

  it('conta como bumper para a Sobrecarga Rúnica (choque no ponto de contato)', () => {
    const s = createRunState(data);
    const c = new CombatResolver(s, data, data.stages['crypt_obsidian']!, new Rng(1));
    c.acquirePerk('bumper_shock');
    const near = addEnemy(s, data, 'goblin', 40, 200);
    const far = addEnemy(s, data, 'goblin', 300, 100);
    const ev: PhysicsEvent = {
      type: 'bumperHit', ballId: 0, index: -1, enemyId: -1, cloneId: -1, segment: 0, blocked: false, x: 8, y: 200, bounced: true, temp: false,
    };
    const engine = { eventsCount: 1, getEvent: () => ev, getArena: () => ({ bumpers: [], pillars: [], rings: [], enemies: [] as EnemyState[] }) };
    c.processPhysics(engine as unknown as PhysicsEngine);
    const out: CombatEvent[] = Array.from({ length: c.eventsCount }, (_, i) => ({ ...c.getEvent(i) }));
    expect(out.some((x) => x.type === 'explosion' && x.x === 8 && x.y === 200)).toBe(true);
    expect(near.shocked).toBe(true);
    expect(far.shocked).toBeFalsy();
  });
});

describe('parede multiplicadora', () => {
  const mult = (count: number, maxPerShot: number): WallSegment => ({ kind: 'multiply', side: 'right', from: 0, to: 520, count, maxPerShot });

  it('1º toque do orbe principal gera `count` clones temporários; clones não multiplicam (sem cascata)', () => {
    const e = new PhysicsEngine(arena([mult(2, 10)]), new Rng(1), PURE);
    e.launch(330, 300, -0.3, 6, 1);
    const evs = collect(e, 400);
    const hits = evs.filter((x) => x.type === 'wallHit' && x.cloneId >= 0);
    expect(hits).toHaveLength(1);
    expect(e.activeCount).toBe(3);
    for (let i = 1; i < 3; i++) expect(e.getBall(i).temp).toBe(true);
  });

  it('teto por tiro (maxPerShot) e zera no próximo lançamento', () => {
    const e = new PhysicsEngine(arena([mult(2, 3)]), new Rng(1), PURE);
    e.launch(330, 300, 0, 6, 4, 0.05);
    collect(e, 60);
    expect(e.activeCount).toBe(4 + 3);
    e.launch(330, 300, 0, 6, 1);
    collect(e, 60);
    expect(e.activeCount).toBe(1 + 2);
  });

  it('respeita o teto global de orbes', () => {
    const e = new PhysicsEngine(arena([mult(5, 100)]), new Rng(1), { ...PURE, maxBalls: 6 });
    e.launch(330, 300, 0, 6, 3, 0.05);
    collect(e, 60);
    expect(e.activeCount).toBe(6);
  });
});

describe('parede aceleradora', () => {
  const boost = (factor: number, maxSpeed: number): WallSegment => ({ kind: 'boost', side: 'left', from: 0, to: 520, factor, maxSpeed });

  it('multiplica a velocidade no quique, até maxSpeed', () => {
    const e = new PhysicsEngine(arena([boost(1.5, 100)]), new Rng(1), PURE);
    e.spawnBall(20, 200, -6, 0);
    collect(e, 5);
    expect(e.getBall(0).vx).toBeCloseTo(9, 5);
    const f = new PhysicsEngine(arena([boost(1.5, 8)]), new Rng(1), PURE);
    f.spawnBall(20, 200, -6, 0);
    collect(f, 5);
    expect(f.getBall(0).vx).toBeCloseTo(8, 5);
  });

  it('nunca passa do teto anti-túnel e não atravessa pilar nem paredes em 4×', () => {
    const cfg = physicsConfigFromRules(data);
    const pillar = { x: 150, y: 150, w: 60, h: 16 };
    const e = new PhysicsEngine(arena([boost(3, 1000), { kind: 'boost', side: 'right', from: 0, to: 520, factor: 3, maxSpeed: 1000 }], { pillars: [pillar] }), new Rng(1), {
      ...cfg,
      ...PURE,
    });
    const cap = boostSpeedCap(e.config);
    for (let k = 0; k < 6; k++) {
      e.launch(180, 468, -Math.PI / 2 + (k - 3) * 0.4, 14, 3);
      for (let f = 0; f < 200; f++) {
        e.step(data.rules.speed.multipliers[1]);
        for (let i = 0; i < e.activeCount; i++) {
          const b = e.getBall(i);
          expect(Math.hypot(b.vx, b.vy)).toBeLessThanOrEqual(cap + 1e-9);
          expect(b.x >= b.r - 1e-9 && b.x <= 360 - b.r + 1e-9).toBe(true);
          const inside = b.x > pillar.x && b.x < pillar.x + pillar.w && b.y > pillar.y && b.y < pillar.y + pillar.h;
          expect(inside).toBe(false);
        }
      }
    }
  });
});

describe('bumper que se move', () => {
  it('posição determinística pelo relógio da física (não zera no lançamento)', () => {
    const mk = () =>
      new PhysicsEngine(arena(undefined, { bumpers: [{ x: 180, y: 250, r: 17, move: { axis: 'x', amplitude: 60, periodSec: 2, phase: 0.25 } }] }), new Rng(1), {
        cycleSec: 1 / 120,
      });
    const e = mk();
    expect(e.getArena().bumpers[0]!.x).toBeCloseTo(240, 9); // sen(π/2) no t = 0
    for (let f = 0; f < 60; f++) e.step(2); // 120 ciclos = 1 s = meio período
    expect(e.getArena().bumpers[0]!.x).toBeCloseTo(120, 6);
    e.launch(180, 468, -Math.PI / 2, 10, 1);
    e.step(2);
    const t = 122 / 120;
    expect(e.getArena().bumpers[0]!.x).toBeCloseTo(180 + 60 * Math.sin(2 * Math.PI * (t / 2 + 0.25)), 6);
    expect(e.getArena().bumpers[0]!.y).toBe(250);
    const g = mk();
    for (let f = 0; f < 61; f++) g.step(2);
    expect(g.getArena().bumpers[0]!.x).toBe(e.getArena().bumpers[0]!.x);
  });

  it('colide na posição atual', () => {
    const e = new PhysicsEngine(arena(undefined, { bumpers: [{ x: 100, y: 200, r: 17, move: { axis: 'x', amplitude: 80, periodSec: 1, phase: 0.25 } }] }), new Rng(1), PURE);
    // Bumper em x = 180 no t = 0 (+ 1 ciclo): o orbe sobe por x = 180 e acerta.
    e.spawnBall(180, 260, 0, -6);
    const hit = collect(e, 10).find((x) => x.type === 'bumperHit');
    expect(hit?.index).toBe(0);
  });
});

describe('dados e arenas atuais', () => {
  it('arena de teste com os 4 elementos é válida; validação recusa formatos ruins', () => {
    expect(validateGameData(data)).toEqual([]);
    const t = data.arenas['arena_test_elements']!;
    expect(t.walls!.map((w) => w.kind)).toEqual(['bumper', 'multiply', 'boost']);
    const bad: ArenaDef = {
      ...t,
      bumpers: [{ x: 20, y: 250, r: 17, move: { axis: 'x', amplitude: 60, periodSec: 4 } }],
      walls: [
        { kind: 'boost', side: 'left', from: 10, to: 50, factor: 1.2, maxSpeed: 999 },
        { kind: 'multiply', side: 'right', from: 50, to: 10, count: 0, maxPerShot: 2 },
      ],
    };
    const errs = validateGameData({ ...data, arenas: { ...data.arenas, arena_test_elements: bad } } as GameData);
    expect(errs.some((x) => x.includes('bumper.move sai do mundo'))).toBe(true);
    expect(errs.some((x) => x.includes('factor/maxSpeed'))).toBe(true);
    expect(errs.some((x) => x.includes('trecho inválido'))).toBe(true);
    expect(errs.some((x) => x.includes('count/maxPerShot'))).toBe(true);
  });

  it('arenas sem os campos novos: mesma semente = mesmo resultado que com os padrões explícitos', () => {
    const cfg = loadRealtimeDef();
    const crypt = data.arenas['arena_crypt_standard']!;
    expect(crypt.walls).toBeUndefined();
    expect(crypt.bumpers.every((b) => b.move === undefined)).toBe(true);
    const withDefaults: GameData = { ...data, arenas: { ...data.arenas, arena_crypt_standard: { ...crypt, walls: [] } } } as GameData;
    const run = (d: GameData) => {
      const m = new Match(d, 'crypt_obsidian', new Rng(11), {}, undefined, { realtime: cfg });
      m.state.hp = m.state.maxHp = 1e9;
      for (let i = 0; i < 900; i++) {
        if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
        if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 7) - 3) * 0.3, 13);
        m.step(2);
      }
      return JSON.stringify([m.state.realtime?.clock, m.state.enemies.map((e) => [e.x, e.y, e.hp]), m.state.gold]);
    };
    expect(run(withDefaults)).toBe(run(data));
    expect(run(data)).toBe(run(data));
  });

  it('a arena de teste roda em partida real (tempo real) sem travar', () => {
    const cfg = loadRealtimeDef();
    const d = { ...data, stages: { ...data.stages, crypt_obsidian: { ...data.stages['crypt_obsidian']!, arenaId: 'arena_test_elements' } } } as GameData;
    const m = new Match(d, 'crypt_obsidian', new Rng(5), {}, undefined, { realtime: cfg });
    m.state.hp = m.state.maxHp = 1e9;
    let segHits = 0;
    for (let i = 0; i < 1500; i++) {
      if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
      if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 9) - 4) * 0.35, 13);
      m.step(2);
      for (let k = 0; k < m.engine.eventsCount; k++) if (m.engine.getEvent(k).segment >= 0) segHits++;
      expect(m.engine.activeCount).toBeLessThanOrEqual(data.rules.maxActiveOrbs);
    }
    expect(segHits).toBeGreaterThan(0);
  });
});
