import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { addEnemy, type EnemyState } from '../../src/match/RunState';

/** T-128 / decisão 110: Cogumelo Espinhoso e Cogumelo-Avô no tempo real. */
const data = loadGameData();
const cfg = loadRealtimeDef();
const M1 = data.rules.speed.multipliers[0]!;
const FRAME = 1 / 60;

function match(stage: string, seed = 3): Match {
  const m = new Match(data, stage, new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  return m;
}

function frame(m: Match): void {
  if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
  m.step(M1);
}

function live(m: Match): EnemyState[] {
  return m.state.enemies.filter((e) => e.hp > 0 && !e.dead);
}

describe('Cogumelo Espinhoso (holds_range + shoot.intervalSec)', () => {
  it('desce, para a barrierGapPx da barreira e só então atira 1 a cada intervalSec', () => {
    const m = match('forest_6');
    const def = data.enemies.mushroom_thorn!;
    const thorn = addEnemy(m.state, data, 'mushroom_thorn', 180, 200);
    thorn.hp = thorn.maxHp = 1e9;
    const holdY = m.arenaDef.barrierY - def.holdRange!.barrierGapPx - thorn.r;
    const shots: number[] = [];
    let reached = -1;
    for (let f = 0; f < 60 * 30; f++) {
      frame(m);
      const t = (f + 1) * FRAME;
      if (reached < 0 && thorn.y >= holdY - 1e-6) reached = t;
      for (let i = 0; i < m.combat.eventsCount; i++) {
        const ev = m.combat.getEvent(i);
        if (ev.type === 'shot' && ev.enemyId === thorn.id) {
          expect(ev.amount).toBe(def.shoot!.damage);
          shots.push(t);
        }
      }
    }
    expect(thorn.y).toBeCloseTo(holdY, 6);
    expect(reached).toBeGreaterThan(0);
    expect(shots.length).toBeGreaterThanOrEqual(4);
    expect(shots[0]!).toBeGreaterThan(reached);
    expect(shots[0]! - reached).toBeCloseTo(def.shoot!.intervalSec!, 1);
    for (let i = 1; i < shots.length; i++) expect(shots[i]! - shots[i - 1]!).toBeCloseTo(def.shoot!.intervalSec!, 1);
  });
});

describe('Cogumelo-Avô (ring_summon + spore_cloud)', () => {
  const avo = data.enemies.miniboss_mushroom!;
  const ring = avo.ringSummon!;

  function ringChildren(m: Match, before: Set<number>, boss: EnemyState): EnemyState[] {
    return m.state.enemies.filter((e) => !before.has(e.id) && e.typeId === ring.spawnId && Math.hypot(e.x - boss.x, e.y - boss.y) < ring.radiusPx + 2);
  }

  it('brota um anel de mushroom a cada intervalSec, dentro da arena e abaixo do HUD', () => {
    const m = match('forest_5');
    const boss = addEnemy(m.state, data, 'miniboss_mushroom', 60, 20);
    boss.hp = boss.maxHp = 1e9;
    const L = m.stage.spawnLayout;
    let rings = 0;
    for (let f = 0; f < Math.round(60 * (ring.intervalSec * 2 + 0.5)); f++) {
      const before = new Set(m.state.enemies.map((e) => e.id));
      frame(m);
      const kids = m.state.enemies.filter((e) => !before.has(e.id) && e.y > 0 && e.typeId === ring.spawnId && Math.abs(e.x - boss.x) <= ring.radiusPx + 1);
      if (kids.length === 0) continue;
      rings++;
      for (const k of kids) {
        expect(k.x).toBeGreaterThanOrEqual(L.minX);
        expect(k.x).toBeLessThanOrEqual(L.maxX);
        expect(k.y).toBeGreaterThanOrEqual(L.normalY[0]);
      }
      // Tira o anel para o próximo não ser barrado pela sobreposição.
      m.state.enemies.splice(0, m.state.enemies.length, ...m.state.enemies.filter((e) => !kids.includes(e)));
    }
    expect(rings).toBe(2);
  });

  it.each([
    [60, 20],
    [180, 20],
    [300, 30],
    [180, 300],
  ])('no alto ou no canto (%i, %i) o anel ainda sai com count cogumelos, válidos e sem sobrepor (QA M10, achado 3)', (bx, by) => {
    const m = match('forest_5');
    const boss = addEnemy(m.state, data, 'miniboss_mushroom', bx, by);
    boss.hp = boss.maxHp = 1e9;
    const L = m.stage.spawnLayout;
    let kids: EnemyState[] = [];
    for (let f = 0; f < Math.round(60 * (ring.intervalSec + 0.1)); f++) {
      const before = new Set(m.state.enemies.map((e) => e.id));
      boss.x = bx; // segura o chefe no lugar
      boss.y = by;
      frame(m);
      const fresh = m.state.enemies.filter((e) => !before.has(e.id) && e.typeId === ring.spawnId && Math.hypot(e.x - boss.x, e.y - boss.y) <= 2 * ring.radiusPx + 1);
      if (fresh.length > kids.length) kids = fresh;
    }
    expect(kids.length).toBe(ring.count);
    for (const k of kids) {
      expect(k.x).toBeGreaterThanOrEqual(L.minX);
      expect(k.x).toBeLessThanOrEqual(L.maxX);
      expect(k.y).toBeGreaterThanOrEqual(L.normalY[0]);
    }
    const all = [boss, ...kids];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) expect(Math.hypot(all[i]!.x - all[j]!.x, all[i]!.y - all[j]!.y)).toBeGreaterThanOrEqual(all[i]!.r + all[j]!.r - 1);
  });

  it('respeita maxArenaCount', () => {
    const m = match('forest_5');
    const boss = addEnemy(m.state, data, 'miniboss_mushroom', 180, 200);
    boss.hp = boss.maxHp = 1e9;
    while (live(m).length < ring.maxArenaCount) addEnemy(m.state, data, 'slime', 40 + live(m).length * 20, 300);
    const before = new Set(m.state.enemies.map((e) => e.id));
    for (let f = 0; f < Math.round(60 * (ring.intervalSec + 0.1)); f++) frame(m);
    expect(ringChildren(m, before, boss).length).toBe(0);
  });

  it('não brota após o tempo limite em fase sem chefe (decisão 112)', () => {
    const m = match('forest_6');
    const boss = addEnemy(m.state, data, 'miniboss_mushroom', 180, 200);
    boss.hp = boss.maxHp = 1e9;
    m.state.realtime!.clock = data.stages.forest_6!.timing.durationSec;
    const before = new Set(m.state.enemies.map((e) => e.id));
    for (let f = 0; f < Math.round(60 * (ring.intervalSec * 2 + 0.5)); f++) frame(m);
    expect(m.timeUp).toBe(true);
    expect(ringChildren(m, before, boss).length).toBe(0);
  });

  it('ao perder 1/3 do HP solta a nuvem uma vez: fere os vizinhos e detona mushroom em cadeia', () => {
    const m = match('forest_5');
    const boss = addEnemy(m.state, data, 'miniboss_mushroom', 180, 220);
    boss.hp = boss.maxHp = 3000;
    const near = addEnemy(m.state, data, 'mushroom', 180 + avo.sporeCloud!.radiusPx - 10, 220);
    const chained = addEnemy(m.state, data, 'slime', near.x + 30, 260); // fora da nuvem, dentro da explosão do mushroom
    chained.hp = chained.maxHp = 1;
    const far = addEnemy(m.state, data, 'slime', 30, 400);
    const farHp = far.hp;
    m.state.atk = 1e6;
    frame(m);
    expect(m.extraEvents.length).toBe(0);
    m.combat.applyDamage(boss, Math.ceil(boss.maxHp * (1 - avo.sporeCloud!.atHpRatios[0]!)) + 1, 'orb');
    frame(m);
    expect(m.extraEvents.length).toBe(1);
    expect(m.extraEvents[0]!.type).toBe('explosion');
    expect(m.extraEvents[0]!.radius).toBe(avo.sporeCloud!.radiusPx);
    expect(near.dead).toBe(true);
    expect(chained.dead).toBe(true);
    expect(far.hp).toBe(farHp);
    expect(boss.hp).toBeGreaterThan(0);
    m.combat.applyDamage(boss, 500, 'orb');
    frame(m);
    expect(m.extraEvents.length).toBe(0);
  });
});
