import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { addEnemy, enemyRadius, enemyScale } from '../../src/match/RunState';

/** T-131 / decisão 113: inimigos 10% maiores (sprite e área de acerto pelo mesmo raio). */
const data = loadGameData();
const W = data.rules.world.width;

describe('enemyScale', () => {
  it('fator único 1.1 em rules.json aplicado ao raio de todos os inimigos', () => {
    expect(enemyScale(data)).toBeCloseTo(1.1, 9);
    const m = new Match(data, 'forest_1', new Rng(1), {}, undefined, { realtime: loadRealtimeDef() });
    for (const [id, def] of Object.entries(data.enemies)) {
      const en = addEnemy(m.state, data, id, W / 2, 100);
      expect(en.r).toBeCloseTo(def.radius * 1.1, 9);
      expect(enemyRadius(def, data)).toBe(en.r);
    }
  });

  it('chefes e mini-chefes cabem na largura da arena na posição de nascimento', () => {
    for (const stage of Object.values(data.stages)) {
      for (const ids of Object.values(stage.fixedSpawns)) {
        for (const id of ids) {
          const def = data.enemies[id]!;
          const r = enemyRadius(def, data);
          const x = stage.spawnLayout.fixedSpawnPos[id]?.x ?? W / 2;
          expect(x - r).toBeGreaterThanOrEqual(0);
          expect(x + r).toBeLessThanOrEqual(W);
        }
      }
    }
  });

  it('nascimento no topo usa o raio em jogo e nasce abaixo do HUD (T-113)', () => {
    const m = new Match(data, 'forest_1', new Rng(2), {}, undefined, { realtime: loadRealtimeDef() });
    m.state.hp = m.state.maxHp = 1e9;
    const M1 = data.rules.speed.multipliers[0]!;
    while (m.state.enemies.length < 2) m.step(M1); // o 1º nasce dentro da arena (decisão 116)
    const en = m.state.enemies[1]!;
    expect(en.r).toBeCloseTo(en.def.radius * 1.1, 9);
    expect(en.y).toBeGreaterThanOrEqual(m.stage.spawnLayout.normalY[0]);
  });

  it('chefe nasce na posição fixa da fase, abaixo do HUD (T-113)', () => {
    const m = new Match(data, 'training_3', new Rng(3), {}, undefined, { realtime: loadRealtimeDef() });
    m.state.hp = m.state.maxHp = 1e9;
    const M1 = data.rules.speed.multipliers[0]!;
    const pos = m.stage.spawnLayout.fixedSpawnPos['boss_training_dummy']!;
    let boss = m.state.enemies.find((e) => e.typeId === 'boss_training_dummy');
    for (let i = 0; i < 20000 && !boss; i++) {
      m.step(M1);
      boss = m.state.enemies.find((e) => e.typeId === 'boss_training_dummy');
    }
    expect(boss).toBeDefined();
    expect(boss!.x).toBe(pos.x);
    expect(boss!.y).toBeGreaterThanOrEqual(pos.y);
    expect(boss!.y).toBeLessThan(pos.y + 1);
  });
});
