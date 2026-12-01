// QA M8 (BRF-079 / T-083): regras de itens conferidas por fora (decisões 62–67, 75).
import { describe, expect, it } from 'vitest';
import type { SaveStorage } from '../../src/core/SaveManager';
import { loadGameData } from '../../src/data/types';
import { addItems, canFuse, emptyItems, fuse, openChest, rollDrop, runLoadout } from '../../src/meta/items';
import { PlayerProfile } from '../../src/meta/profile';

const data = loadGameData();

function rng(seed: number) {
  let s = seed >>> 0;
  return { next: () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) };
}

class Mem implements SaveStorage {
  readonly m = new Map<string, unknown>();
  async getItem<T>(k: string) { return (this.m.has(k) ? structuredClone(this.m.get(k)) : null) as T | null; }
  async setItem<T>(k: string, v: T) { this.m.set(k, structuredClone(v)); return v; }
  async removeItem(k: string) { this.m.delete(k); }
}

describe('QA M8: drops e raridade', () => {
  it('Épico/Lendário nunca caem; quase tudo Comum; chefe dá 1–2; mini-chefe e baú dão 1', () => {
    const r = rng(7);
    for (const src of ['miniboss', 'boss', 'chest'] as const) {
      const tally: Record<string, number> = {};
      const counts = new Set<number>();
      const ids = new Set<string>();
      for (let i = 0; i < 20000; i++) {
        const d = rollDrop(src, r, data);
        counts.add(d.length);
        for (const x of d) { tally[x.rarity] = (tally[x.rarity] ?? 0) + 1; ids.add(x.itemId); }
      }
      expect(tally.epic ?? 0).toBe(0);
      expect(tally.legendary ?? 0).toBe(0);
      const total = Object.values(tally).reduce((a, b) => a + b, 0);
      expect(tally.common! / total).toBeGreaterThan(0.7);
      expect((tally.rare ?? 0) / total).toBeLessThan(0.07);
      expect(ids.size).toBe(18);
      expect([...counts].sort()).toEqual(src === 'boss' ? [1, 2] : [1]);
    }
  });

  it('baú cobra o preço do catálogo e falha com 1 de ouro a menos', () => {
    const price = data.items.rules.chest.priceGold;
    expect(openChest({ gold: price - 1, items: emptyItems() }, rng(1), data)).toBeNull();
    const ok = openChest({ gold: price, items: emptyItems() }, rng(1), data)!;
    expect(ok.gold).toBe(0);
    expect(ok.drops).toHaveLength(1);
  });

  it('fusão em cadeia Comum → Lendário; Lendário não funde', () => {
    let s = addItems(emptyItems(), Array.from({ length: 81 }, () => ({ itemId: 'ring_fire', rarity: 'common' as const })), data);
    for (const [from, n] of [['common', 27], ['uncommon', 9], ['rare', 3], ['epic', 1]] as const) {
      for (let i = 0; i < n; i++) s = fuse(s, 'ring_fire', from, data)!;
    }
    expect(s.inventory).toEqual([{ itemId: 'ring_fire', rarity: 'legendary', count: 1 }]);
    s = addItems(s, [{ itemId: 'ring_fire', rarity: 'legendary' }, { itemId: 'ring_fire', rarity: 'legendary' }], data);
    expect(canFuse(s, 'ring_fire', 'legendary', data)).toBe(false);
    expect(fuse(s, 'ring_fire', 'legendary', data)).toBeNull();
  });

  it('Épico dá a runa da escola; Lendário dá runa + efeito', () => {
    const eq = { ...emptyItems().equipped, staff: { itemId: 'staff_fire', rarity: 'epic' as const }, boots: { itemId: 'boots_spectral', rarity: 'legendary' as const } };
    const l = runLoadout(eq, data);
    expect(l.startRunes).toEqual(['molten_core', 'wall_clone']);
    expect(l.legendaryEffects.map((e) => e.effectId)).toEqual(['bounce_kill_gold']);
    expect(l.stats).toEqual({ atk: 3, cdr: 0.15 }); // Botas viraram CDR (decisão 86)
  });
});

describe('QA M8: save v1 → v2', () => {
  it('save v1 completo migra sem perder ouro, talentos e ajustes, e regrava como v2', async () => {
    const st = new Mem();
    const v1 = {
      gold: 1234, bestWave: 12, cleared: true,
      talents: { atk: 5, hp: 3, balls: 1, crit: 2, gold: 4 },
      settings: { muted: true, sfxVolume: 0.3, reducedMotion: 'on' },
    };
    await st.setItem('k', { version: 1, savedAt: 1, data: v1 });
    const p = await PlayerProfile.load({ storage: st, key: 'k' });
    expect(p.data()).toMatchObject(v1);
    expect(p.data().items).toEqual(emptyItems());
    expect((st.m.get('k') as { version: number }).version).toBe(2);
    await p.addItems([{ itemId: 'orb_fire', rarity: 'rare' }]);
    const again = await PlayerProfile.load({ storage: st, key: 'k' });
    expect(again.data().items.inventory).toEqual([{ itemId: 'orb_fire', rarity: 'rare', count: 1 }]);
    expect(again.data().gold).toBe(1234);
  });
});
