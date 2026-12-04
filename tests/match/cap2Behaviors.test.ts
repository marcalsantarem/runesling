import { describe, expect, it } from 'vitest';
import type { EnemyCue } from '../../src/core/events';
import { ENEMY_BEHAVIOR_DEFAULTS, loadGameData, validateGameData, type EnemyDef, type GameData } from '../../src/data/types';
import { pickTarget } from '../../src/match/autoplay';
import { BURROW_PARK } from '../../src/match/enemyRealtime';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { addEnemy, type EnemyState } from '../../src/match/RunState';

/** T-165: comportamentos do Cap. 2 (zigzag, burrow, charge, pack_howl) com inimigos de teste. */
const base = loadGameData();
const cfg = loadRealtimeDef();
const M1 = base.rules.speed.multipliers[0]!;
const FRAME = 1 / 60;
const goblin = base.enemies.goblin!;

function def(id: string, extra: Partial<EnemyDef>): EnemyDef {
  return { ...goblin, id, name: id, behaviors: [], ...extra };
}

const testEnemies: Record<string, EnemyDef> = {
  t_raven: def('t_raven', { behaviors: ['zigzag'], zigzag: { amplitudePx: 30, periodSec: 2 } }),
  t_badger: def('t_badger', { behaviors: ['burrow'], burrow: { intervalSec: 1, durationSec: 0.5, forwardPx: 50 } }),
  t_bear: def('t_bear', { behaviors: ['charge'], charge: { intervalSec: 1, telegraphSec: 0.6, distancePx: 60, speedPxSec: 300 } }),
  t_bear_default: def('t_bear_default', { behaviors: ['charge'] }),
  wolf: def('wolf', { advancePx: 40 }),
  t_leader: def('t_leader', {
    isBoss: true,
    barrierRecoilPx: 40,
    radius: 26,
    behaviors: ['pack_howl'],
    packHowl: { intervalSec: 2, count: 2, speedBonus: 0.5, durationSec: 1, maxArenaCount: 40 },
  }),
};
const data: GameData = { ...base, enemies: { ...base.enemies, ...testEnemies } };

function match(seed = 5): Match {
  const m = new Match(data, 'forest_1', new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  return m;
}

/** Um frame; devolve os sinais emitidos nele. */
function frame(m: Match): readonly EnemyCue[] {
  if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
  m.step(M1);
  return m.takeEnemyCues();
}

function tough(m: Match, id: string, x: number, y: number): EnemyState {
  const en = addEnemy(m.state, data, id, x, y);
  en.hp = en.maxHp = 1e9;
  return en;
}

describe('dados (T-165)', () => {
  it('aceita os 4 comportamentos e recusa parâmetro inválido ou spawnId inexistente', () => {
    expect(validateGameData(data)).toEqual([]);
    const bad = { ...data, enemies: { ...data.enemies, t_bad: def('t_bad', { behaviors: ['zigzag'], zigzag: { amplitudePx: -1 } }) } };
    expect(validateGameData(bad).some((e) => e.includes('zigzag.amplitudePx'))).toBe(true);
    const { wolf: _wolf, ...withoutWolf } = base.enemies; // T-166: o `wolf` real já existe no JSON
    const noWolf = { ...base, enemies: { ...withoutWolf, t_leader: testEnemies.t_leader! } };
    expect(validateGameData(noWolf).some((e) => e.includes('packHowl.spawnId "wolf"'))).toBe(true);
  });
});

describe('zigzag', () => {
  it('oscila em x com a amplitude e o período e volta ao centro a cada período, sem mudar a descida', () => {
    const m = match();
    const raven = tough(m, 't_raven', 180, 120);
    const ref = tough(m, 'goblin', 60, 120);
    let minX = Infinity;
    let maxX = -Infinity;
    for (let f = 0; f < 120; f++) {
      frame(m);
      minX = Math.min(minX, raven.x);
      maxX = Math.max(maxX, raven.x);
      expect(raven.y).toBeCloseTo(ref.y, 9);
    }
    expect(maxX - 180).toBeCloseTo(30, 0);
    expect(180 - minX).toBeCloseTo(30, 0);
    expect(raven.x).toBeCloseTo(180, 6); // 2 s = 1 período
  });
});

describe('burrow', () => {
  it('enterra a cada intervalSec por durationSec: sem física, dano nem alvo; reaparece forwardPx à frente', () => {
    const m = match();
    const badger = tough(m, 't_badger', 200, 150);
    const cues: EnemyCue[] = [];
    let f = 0;
    for (; f < 120 && !badger.burrowed; f++) cues.push(...frame(m));
    expect(badger.burrowed).toBe(true);
    expect(f * FRAME).toBeCloseTo(1, 1);
    const burrow = cues.find((c) => c.name === 'enemy:burrow')!;
    expect(burrow.payload.enemyId).toBe(badger.id);
    const at = { x: burrow.payload.x, y: burrow.payload.y };
    // Enterrado: estacionado longe de tudo, fora do alvo do bot, sem queimadura.
    badger.burning = true;
    badger.burnLeft = 3;
    frame(m);
    expect(badger.x).toBe(BURROW_PARK);
    expect(badger.y).toBe(BURROW_PARK);
    expect(badger.burrowed).toBe(true);
    expect(pickTarget([badger])).toBeNull();
    expect(badger.burning).toBe(false);
    const hp = badger.hp;
    let surface: EnemyCue | undefined;
    for (let g = 0; g < 60 && !surface; g++) surface = frame(m).find((c) => c.name === 'enemy:surface');
    expect(surface).toBeDefined();
    expect(badger.burrowed).toBe(false);
    expect(badger.hp).toBe(hp);
    expect(badger.x).toBeCloseTo(at.x, 9);
    expect(badger.y).toBeCloseTo(at.y + 50, 6);
    expect(surface!.payload.y).toBeCloseTo(badger.y, 9);
  });

  it('não reaparece além da barreira', () => {
    const m = match();
    const yb = m.arenaDef.barrierY;
    const badger = tough(m, 't_badger', 200, 0);
    badger.y = yb - badger.r - 20;
    let surfaced = false;
    for (let f = 0; f < 120 && !surfaced; f++) surfaced = frame(m).some((c) => c.name === 'enemy:surface');
    expect(surfaced).toBe(true);
    expect(badger.y + badger.r).toBeLessThan(yb);
  });
});

describe('charge', () => {
  it('para e telegrafa telegraphSec, depois investe distancePx a speedPxSec e volta a andar', () => {
    const m = match();
    const bear = tough(m, 't_bear', 180, 100);
    let tele: EnemyCue | undefined;
    for (let f = 0; f < 120 && !tele; f++) tele = frame(m).find((c) => c.name === 'enemy:chargeTelegraph');
    expect(tele!.payload).toMatchObject({ enemyId: bear.id, durationSec: 0.6 });
    expect(bear.telegraph).toBeGreaterThan(0);
    const y0 = bear.y;
    let charge: EnemyCue | undefined;
    let frames = 0;
    for (; frames < 120 && !charge; frames++) {
      charge = frame(m).find((c) => c.name === 'enemy:charge');
      expect(bear.y).toBeCloseTo(y0, 9); // parado no telégrafo
    }
    expect(frames * FRAME).toBeCloseTo(0.6, 1);
    expect(bear.telegraph).toBe(0);
    expect(charge!.payload).toMatchObject({ enemyId: bear.id, distancePx: 60 });
    // Investida: 60 px a 300 px/s = 12 frames, sem a descida normal.
    for (let f = 0; f < 12; f++) frame(m);
    expect(bear.y - y0).toBeCloseTo(60, 6);
    const y1 = bear.y;
    frame(m);
    expect(bear.y).toBeGreaterThan(y1); // anda de novo
    expect(bear.y - y1).toBeLessThan(5);
  });

  it('usa os valores padrão sem parâmetros no JSON', () => {
    const m = match();
    tough(m, 't_bear_default', 180, 100);
    let t = -1;
    for (let f = 0; f < 60 * 10 && t < 0; f++) if (frame(m).some((c) => c.name === 'enemy:chargeTelegraph')) t = (f + 1) * FRAME;
    expect(t).toBeCloseTo(ENEMY_BEHAVIOR_DEFAULTS.charge.intervalSec, 1);
  });
});

describe('pack_howl', () => {
  it('a cada intervalSec uiva, chama count lobos e acelera todos os wolf em speedBonus por durationSec', () => {
    const m = match();
    const leader = tough(m, 't_leader', 180, 120);
    const old = tough(m, 'wolf', 60, 100);
    const ref = tough(m, 'goblin', 300, 100); // fora da matilha: sem bônus
    let howl: EnemyCue | undefined;
    let f = 0;
    for (; f < 200 && !howl; f++) howl = frame(m).find((c) => c.name === 'enemy:howl');
    expect(f * FRAME).toBeCloseTo(2, 1);
    expect(howl!.payload).toMatchObject({ enemyId: leader.id, spawnId: 'wolf', spawned: 2, speedBonus: 0.5, durationSec: 1 });
    const wolves = m.state.enemies.filter((e) => e.typeId === 'wolf' && e !== old);
    expect(wolves).toHaveLength(2);
    for (const w of wolves) expect(Math.hypot(w.x - leader.x, w.y - leader.y)).toBeGreaterThan(leader.r);
    expect(m.howlBuffLeft('wolf')).toBeCloseTo(1, 6);
    // Com bônus: o lobo desce 1,5× o normal; o goblin não muda.
    const w0 = old.y;
    const g0 = ref.y;
    frame(m);
    const normal = (40 / cfg.secondsPerTurn) * (cfg.enemySpeedMult ?? 1) * FRAME;
    expect(old.y - w0).toBeCloseTo(normal * 1.5, 9);
    expect(ref.y - g0).toBeCloseTo((goblin.advancePx / cfg.secondsPerTurn) * (cfg.enemySpeedMult ?? 1) * FRAME, 9);
    for (let g = 0; g < 60; g++) frame(m);
    expect(m.howlBuffLeft('wolf')).toBe(0);
    const w1 = old.y;
    frame(m);
    expect(old.y - w1).toBeCloseTo(normal, 9);
  });

  it('respeita maxArenaCount (o uivo acelera mesmo sem chamar ninguém)', () => {
    const solo = def('t_leader_cap', { ...testEnemies.t_leader!, id: 't_leader_cap', packHowl: { intervalSec: 2, maxArenaCount: 1 } });
    const d2: GameData = { ...data, enemies: { ...data.enemies, t_leader_cap: solo } };
    const m = new Match(d2, 'forest_1', new Rng(5), {}, undefined, { realtime: cfg });
    m.state.hp = m.state.maxHp = 1e9;
    const leader = addEnemy(m.state, d2, 't_leader_cap', 180, 120);
    leader.hp = leader.maxHp = 1e9;
    let howl: EnemyCue | undefined;
    for (let f = 0; f < 200 && !howl; f++) howl = frame(m).find((c) => c.name === 'enemy:howl');
    expect(howl!.payload).toMatchObject({ enemyId: leader.id, spawned: 0, speedBonus: ENEMY_BEHAVIOR_DEFAULTS.packHowl.speedBonus });
    expect(m.state.enemies.some((e) => e.typeId === 'wolf')).toBe(false);
    expect(m.howlBuffLeft('wolf')).toBeGreaterThan(0);
  });
});
