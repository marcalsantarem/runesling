import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';

/** T-125: arenas do Capítulo 0 (decisão 107). */
const data = loadGameData();
const crypt = data.arenas.arena_crypt_standard!;

describe('arenas do Capítulo 0 (T-125)', () => {
  it('fases 1 e 2 sem obstáculos; fase 3 só com dois anéis 2× onde ficam os bumpers da Cripta', () => {
    const empty = data.arenas.arena_training_empty!;
    const rings = data.arenas.arena_training_rings!;
    for (const a of [empty, rings]) {
      expect(a.launch).toEqual(crypt.launch);
      expect(a.barrierY).toBe(crypt.barrierY);
      expect(a.bumpers).toEqual([]);
      expect(a.pillars).toEqual([]);
    }
    expect(empty.rings).toEqual([]);
    expect(rings.rings).toEqual([{ x: 76, y: 282, r: 21 }, { x: 284, y: 282, r: 21 }]);
    expect(rings.rings.map((r) => [r.x, r.y])).toEqual(crypt.bumpers.map((b) => [b.x, b.y]));
    expect(['training_1', 'training_2', 'training_3'].map((id) => data.stages[id]!.arenaId)).toEqual([
      'arena_training_empty', 'arena_training_empty', 'arena_training_rings',
    ]);
  });

  it('o motor roda com listas vazias (lançamentos e passos nas 3 fases)', () => {
    const cfg = loadRealtimeDef();
    for (const id of ['training_1', 'training_2', 'training_3']) {
      const m = new Match(data, id, new Rng(7), {}, undefined, { realtime: cfg });
      m.state.hp = m.state.maxHp = 1e9;
      for (let i = 0; i < 1500; i++) {
        if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
        if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 7) - 3) * 0.3, 1);
        m.step(data.rules.speed.multipliers[0]!);
      }
      expect(m.state.phase).not.toBe('lost');
    }
  });
});
