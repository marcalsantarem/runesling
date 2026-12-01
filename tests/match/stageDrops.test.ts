import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';

const data = loadGameData();
const cfg = loadRealtimeDef();
const M1 = data.rules.speed.multipliers[0]!;
const RARITIES = Object.keys(data.items.rules.dropOdds.boss);

/** Leva a fase até a vitória: pula o relógio para perto do fim, abate o chefe (se houver) e devolve o drop final. */
function winDrops(stageId: string, seed: number): { source: string; n: number; rarities: string[] } {
  const m = new Match(data, stageId, new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  const timing = data.stages[stageId]!.timing!;
  const rt = m.state.realtime!;
  rt.clock = (timing.bossAtSec ?? timing.durationSec) - 0.05;
  for (let i = 0; i < 600 && m.state.phase !== 'won'; i++) {
    if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
    if (rt.bossSpawned) {
      for (const e of m.state.enemies) e.hp = 0;
      m.combat.processDeaths();
    }
    m.step(M1);
  }
  expect(m.state.phase).toBe('won');
  const drops = m.takeDrops().filter((d) => d.source === 'boss');
  expect(drops).toHaveLength(1);
  return { source: drops[0]!.source, n: drops[0]!.items.length, rarities: drops[0]!.items.map((it) => it.rarity) };
}

describe('Drop de vitória por tipo de fase (decisão 105)', () => {
  it('fase sem chefe (bossAtSec null): sempre 1 item, raridade da tabela de vitória', () => {
    expect(data.stages['forest_1']!.timing!.bossAtSec).toBeNull();
    for (let seed = 1; seed <= 20; seed++) {
      const d = winDrops('forest_1', seed);
      expect(d.n).toBe(1);
      for (const r of d.rarities) expect(RARITIES).toContain(r);
    }
  });

  it('fase com chefe: segue com 1–2 itens', () => {
    expect(data.stages['training_ground']!.timing!.bossAtSec).not.toBeNull();
    const counts = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const d = winDrops('training_ground', seed);
      expect(d.n).toBeGreaterThanOrEqual(1);
      expect(d.n).toBeLessThanOrEqual(2);
      counts.add(d.n);
    }
    expect(counts.has(2)).toBe(true);
  });
});
