import { describe, expect, it } from 'vitest';
import { CombatResolver, isAreaSource, type CombatSource } from '../../src/core/CombatResolver';
import type { PhysicsEngine } from '../../src/core/PhysicsEngine';
import { loadGameData } from '../../src/data/types';
import type { PhysicsEvent } from '../../src/match/physicsTypes';
import type { RandomSource } from '../../src/match/rng';
import { addEnemy, createRunState } from '../../src/match/RunState';

const data = loadGameData();
const chapter = data.stages['crypt_obsidian']!;
const noCrit: RandomSource = { next: () => 0.99 };

function setup(perks: string[] = []) {
  const s = createRunState(data);
  const c = new CombatResolver(s, data, chapter, noCrit);
  for (const p of perks) c.acquirePerk(p as never);
  s.atk = 100;
  s.critChance = 0;
  return { s, c };
}

function hit(enemyId: number): PhysicsEvent {
  return { type: 'enemyHit', ballId: 0, index: -1, enemyId, cloneId: -1, segment: -1, blocked: false, x: 0, y: 0, bounced: false, temp: false };
}

function fakeEngine(events: PhysicsEvent[]): PhysicsEngine {
  return {
    eventsCount: events.length,
    getEvent: (i: number) => events[i]!,
    getArena: () => ({ bumpers: [], pillars: [], rings: [], enemies: [] }),
    setWallClone: () => {},
  } as unknown as PhysicsEngine;
}

describe('Resistência a dano de área (T-152, decisão 125)', () => {
  it('dados: escudos e chefes com aoeResist 0,5; demais sem', () => {
    for (const def of Object.values(data.enemies)) {
      const tough = def.isBoss || def.behaviors.includes('front_shield');
      expect(def.aoeResist ?? 0).toBe(tough ? 0.5 : 0);
    }
  });

  it('fontes de área: splash, chain, shock, golem, supernova; orbe e ignite não', () => {
    const area: CombatSource[] = ['splash', 'chain', 'shock', 'golem', 'supernova'];
    for (const src of area) expect(isAreaSource(src)).toBe(true);
    for (const src of ['orb', 'ignite', 'enemy', 'none'] as CombatSource[]) expect(isAreaSource(src)).toBe(false);
  });

  it('corta metade do dano de área no Cavaleiro e no chefe, não no goblin', () => {
    const { s, c } = setup();
    const k = addEnemy(s, data, 'shield', 100, 100);
    const b = addEnemy(s, data, 'boss_obsidian', 200, 100);
    const g = addEnemy(s, data, 'goblin', 300, 100);
    k.hp = b.hp = g.hp = 10_000;
    for (const src of ['splash', 'chain', 'shock', 'golem', 'supernova'] as CombatSource[]) {
      expect(c.applyDamage(k, 80, src)).toBe(40);
      expect(c.applyDamage(b, 80, src)).toBe(40);
      expect(c.applyDamage(g, 80, src)).toBe(80);
    }
  });

  it('acerto direto do orbe e queimadura ignoram a resistência', () => {
    const { s, c } = setup();
    const k = addEnemy(s, data, 'miniboss_iron', 100, 100);
    k.hp = 10_000;
    expect(c.applyDamage(k, 80, 'orb')).toBe(80);
    expect(c.applyDamage(k, 80, 'ignite')).toBe(80);
  });

  it('fire_splash pelo fluxo de física: vizinho Cavaleiro toma metade do goblin', () => {
    const { s, c } = setup(['fire_splash']);
    const ratio = data.perks.fire_splash.params.damageRatio as number;
    const g = addEnemy(s, data, 'goblin', 100, 100);
    const k = addEnemy(s, data, 'shield', 120, 100);
    const g2 = addEnemy(s, data, 'goblin', 80, 100);
    k.hp = g2.hp = 10_000;
    c.processPhysics(fakeEngine([hit(g.id)]));
    const full = Math.round(100 * ratio);
    expect(10_000 - g2.hp).toBe(full);
    expect(10_000 - k.hp).toBe(Math.max(1, Math.round(100 * ratio * 0.5)));
  });

  it('dano mínimo continua 1 com resistência', () => {
    const { s, c } = setup();
    const k = addEnemy(s, data, 'shield', 100, 100);
    expect(c.applyDamage(k, 1, 'splash')).toBe(data.rules.damage.minDamage);
  });
});
