// TEMP T-161 (decisão 133): remover antes do M15 junto com o botão "Save máximo".
import { describe, expect, it } from 'vitest';
import type { SaveStorage } from '../../src/core/SaveManager';
import { ITEM_SLOTS, loadGameData } from '../../src/data/types';
import { buildMaxSave } from '../../src/meta/maxSave';
import { PlayerProfile } from '../../src/meta/profile';
import { stageOrder } from '../../src/meta/stages';

class Mem implements SaveStorage {
  readonly m = new Map<string, unknown>();
  async getItem<T>(k: string): Promise<T | null> {
    return (this.m.has(k) ? structuredClone(this.m.get(k)) : null) as T | null;
  }
  async setItem<T>(k: string, v: T): Promise<T> {
    this.m.set(k, structuredClone(v));
    return v;
  }
  async removeItem(k: string): Promise<void> {
    this.m.delete(k);
  }
}

const game = loadGameData();
const KEY = 'test-max-save';

describe('Save máximo (T-161)', () => {
  it('equipa só lendários de fogo, maximiza talentos, vence todas as fases e mantém ouro e ajustes', async () => {
    const storage = new Mem();
    const p = await PlayerProfile.load({ storage, key: KEY });
    await p.recordRun({ wave: 3, won: false, goldEarned: 123 });
    await p.addItems([{ itemId: 'staff_lightning', rarity: 'common' }, { itemId: 'ring_spectral', rarity: 'rare' }]);
    await p.equipItem('staff_lightning', 'common');
    await p.updateSettings({ muted: true, runSpeed: 2 });
    const before = p.data();

    const { data, fallbackSlots } = buildMaxSave(before, game);
    expect(fallbackSlots).toEqual([]);
    expect(data.items.inventory).toEqual([]);
    for (const slot of ITEM_SLOTS) {
      const ref = data.items.equipped[slot]!;
      expect(ref.rarity).toBe('legendary');
      expect(game.items.items[ref.itemId]).toMatchObject({ slot, school: 'fire' });
    }
    for (const [id, t] of Object.entries(game.talents)) expect(data.talents[id as keyof typeof data.talents]).toBe(t.maxLevel);
    for (const s of stageOrder(game)) expect(data.stages[s.id]).toEqual({ unlocked: true, won: true, firstWinPaid: true });
    expect(data.gold).toBe(before.gold);
    expect(data.settings).toEqual(before.settings);
    expect(before.items.equipped.staff).toEqual({ itemId: 'staff_lightning', rarity: 'common' }); // não muta

    await p.maxOut();
    const reloaded = await PlayerProfile.load({ storage, key: KEY });
    expect(reloaded.data()).toEqual(p.data());
    expect(reloaded.data()).toMatchObject({ gold: before.gold, items: data.items, talents: data.talents, stages: data.stages });
    expect(reloaded.isStageUnlocked(reloaded.data().selectedStageId)).toBe(true);
  });
});
