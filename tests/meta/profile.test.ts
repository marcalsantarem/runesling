import { describe, expect, it } from 'vitest';
import type { SaveStorage } from '../../src/core/SaveManager';
import {
  PlayerProfile,
  PROFILE_SAVE_VERSION,
  STARTING_GOLD,
  getProfile,
  loadedProfile,
  effectiveReducedMotion,
  resetProfileForTests,
} from '../../src/meta/profile';
import { emptyItems } from '../../src/meta/items';

class MemoryStorage implements SaveStorage {
  readonly items = new Map<string, unknown>();
  async getItem<T>(key: string): Promise<T | null> {
    return (this.items.has(key) ? structuredClone(this.items.get(key)) : null) as T | null;
  }
  async setItem<T>(key: string, value: T): Promise<T> {
    this.items.set(key, structuredClone(value));
    return value;
  }
  async removeItem(key: string): Promise<void> {
    this.items.delete(key);
  }
}

const KEY = 'test.profile';
const load = (storage: SaveStorage) => PlayerProfile.load({ storage, key: KEY });

describe('PlayerProfile', () => {
  it('save novo: 40 de ouro, talentos em 0, som ligado', async () => {
    const p = await load(new MemoryStorage());
    expect(p.data()).toEqual({
      gold: STARTING_GOLD,
      bestWave: 0,
      cleared: false,
      bestTimeSec: 0,
      bossDefeated: false,
      talents: { atk: 0, hp: 0, balls: 0, crit: 0, gold: 0, cdr: 0 },
      settings: { muted: false, sfxVolume: 0.8, reducedMotion: 'system', runSpeed: 1 },
      items: emptyItems(),
      stages: {},
      selectedStageId: 'training_1',
    });
    expect(STARTING_GOLD).toBe(40);
    expect(Object.isFrozen(p.data())).toBe(true);
  });

  it('compra desconta o custo do GDD §5.1 e sobe o nível', async () => {
    const p = await load(new MemoryStorage());
    expect(p.talentCost('hp')).toBe(20);
    expect(p.canBuy('hp')).toBe(true);
    expect(await p.buyTalent('hp')).toBe(true);
    expect(p.talentLevel('hp')).toBe(1);
    expect(p.data().gold).toBe(20);
    expect(p.talentCost('hp')).toBe(42);
  });

  it('decisão 124: save antigo com Orbes nível 3 carrega limitado a 2, sem mexer no ouro', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 123, talents: { balls: 3 } } });
    const p = await load(storage);
    expect(p.talentLevel('balls')).toBe(2);
    expect(p.talentCost('balls')).toBeNull();
    expect(p.data().gold).toBe(123);
  });

  it('ouro insuficiente: não compra e não altera nada', async () => {
    const p = await load(new MemoryStorage());
    expect(p.canBuy('balls')).toBe(false); // 300 > 40
    const before = p.data();
    expect(await p.buyTalent('balls')).toBe(false);
    expect(p.data()).toBe(before);
  });

  it('no máximo: custo null e compra recusada', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.recordRun({ wave: 1, won: false, goldEarned: 10_000 });
    for (let i = 0; i < 2; i++) expect(await p.buyTalent('balls')).toBe(true);
    expect(p.talentLevel('balls')).toBe(2);
    expect(p.talentCost('balls')).toBeNull();
    expect(p.canBuy('balls')).toBe(false);
    const gold = p.data().gold;
    expect(await p.buyTalent('balls')).toBe(false);
    expect(p.data().gold).toBe(gold);
    // 300 + 600 (decisão 124)
    expect(gold).toBe(40 + 10_000 - 900);
  });

  it('recordRun soma ao banco, guarda a melhor onda e marca conquista', async () => {
    const p = await load(new MemoryStorage());
    await p.recordRun({ wave: 7, won: false, goldEarned: 33 });
    expect(p.data()).toMatchObject({ gold: 73, bestWave: 7, cleared: false });
    await p.recordRun({ wave: 4, won: false, goldEarned: 5 });
    expect(p.data()).toMatchObject({ gold: 78, bestWave: 7, cleared: false });
    await p.recordRun({ wave: 15, won: true, goldEarned: 120 });
    expect(p.data()).toMatchObject({ gold: 198, bestWave: 15, cleared: true });
    await p.recordRun({ wave: 2, won: false, goldEarned: 0 });
    expect(p.data().cleared).toBe(true);
  });

  it('recordRun guarda o melhor tempo (inteiro) e a marca de chefe vencido (decisão 87)', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.recordRun({ wave: 3, won: false, goldEarned: 0, timeSec: 125.9, bossDefeated: false });
    expect(p.data()).toMatchObject({ bestTimeSec: 125, bossDefeated: false });
    await p.recordRun({ wave: 2, won: false, goldEarned: 0, timeSec: 60, bossDefeated: true });
    expect(p.data()).toMatchObject({ bestTimeSec: 125, bossDefeated: true });
    await p.recordRun({ wave: 9, won: true, goldEarned: 0, timeSec: 300, bossDefeated: false });
    expect(p.data()).toMatchObject({ bestTimeSec: 300, bossDefeated: true, cleared: true });
    // modo por ondas (sem timeSec/bossDefeated): recorde intacto
    await p.recordRun({ wave: 1, won: false, goldEarned: 0 });
    expect(p.data()).toMatchObject({ bestTimeSec: 300, bossDefeated: true });
    expect((await load(storage)).data()).toMatchObject({ bestTimeSec: 300, bossDefeated: true });
    await expect(p.recordRun({ wave: 1, won: false, goldEarned: 0, timeSec: -1 })).rejects.toThrow(RangeError);
    await expect(p.recordRun({ wave: 1, won: false, goldEarned: 0, timeSec: NaN })).rejects.toThrow(RangeError);
  });

  it('save antigo sem recorde por tempo carrega com 0 e false, sem perder o resto', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, {
      version: PROFILE_SAVE_VERSION,
      savedAt: 0,
      data: { gold: 321, bestWave: 12, cleared: true, talents: { atk: 3 }, settings: { muted: true }, items: emptyItems() },
    });
    const p = await load(storage);
    expect(p.data()).toMatchObject({ gold: 321, bestWave: 12, cleared: true, bestTimeSec: 0, bossDefeated: false, talents: { atk: 3, cdr: 0 } });
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 1, bestTimeSec: 9.5, bossDefeated: 'sim' } });
    expect((await load(storage)).data()).toMatchObject({ bestTimeSec: 0, bossDefeated: false });
  });

  it('reset zera o recorde por tempo e a marca de chefe', async () => {
    const p = await load(new MemoryStorage());
    await p.recordRun({ wave: 1, won: false, goldEarned: 0, timeSec: 200, bossDefeated: true });
    await p.reset();
    expect(p.data()).toMatchObject({ bestTimeSec: 0, bossDefeated: false });
  });

  it('talento cdr: 5 níveis, custo 40 + 35·L (GDD §5.1; decisão 82; T-141)', async () => {
    const p = await load(new MemoryStorage());
    await p.recordRun({ wave: 1, won: false, goldEarned: 10_000 });
    const costs: number[] = [];
    while (p.talentCost('cdr') !== null) {
      costs.push(p.talentCost('cdr')!);
      expect(await p.buyTalent('cdr')).toBe(true);
    }
    expect(costs).toEqual([40, 75, 110, 145, 180]);
    expect(p.talentLevel('cdr')).toBe(5);
  });

  it('recordRun rejeita valores inválidos', async () => {
    const p = await load(new MemoryStorage());
    await expect(p.recordRun({ wave: -1, won: false, goldEarned: 0 })).rejects.toThrow(RangeError);
    await expect(p.recordRun({ wave: 1, won: false, goldEarned: -5 })).rejects.toThrow(RangeError);
    await expect(p.recordRun({ wave: 1, won: false, goldEarned: NaN })).rejects.toThrow(RangeError);
    expect(p.data().gold).toBe(40);
  });

  it('persiste ao recarregar (envelope versão 1)', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.recordRun({ wave: 9, won: false, goldEarned: 60 });
    await p.buyTalent('atk');
    await p.updateSettings({ muted: true });
    expect((storage.items.get(KEY) as { version: number }).version).toBe(PROFILE_SAVE_VERSION);
    const again = await load(storage);
    expect(again.data()).toEqual(p.data());
    expect(again.data()).toMatchObject({ gold: 75, bestWave: 9, settings: { muted: true } });
    expect(again.talentLevel('atk')).toBe(1);
  });

  it('dados corrompidos voltam ao padrão', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, 'lixo');
    expect((await load(storage)).data().gold).toBe(40);

    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: null });
    expect((await load(storage)).data().bestWave).toBe(0);

    storage.items.set(KEY, {
      version: PROFILE_SAVE_VERSION,
      savedAt: 0,
      data: { gold: 'abc', bestWave: -3, cleared: 'sim', talents: { atk: 99, hp: 1.5, crit: 2 }, settings: 7 },
    });
    const p = await load(storage);
    expect(p.data()).toEqual({
      gold: 40,
      bestWave: 0,
      cleared: false,
      bestTimeSec: 0,
      bossDefeated: false,
      talents: { atk: 10, hp: 0, balls: 0, crit: 2, gold: 0, cdr: 0 },
      settings: { muted: false, sfxVolume: 0.8, reducedMotion: 'system', runSpeed: 1 },
      items: emptyItems(),
      stages: {},
      selectedStageId: 'training_1',
    });
  });

  it('save de outra versão (ex.: futura) volta ao padrão', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: 99, savedAt: 0, data: { gold: 5000 } });
    expect((await load(storage)).data().gold).toBe(40);
  });

  it('storage que falha na leitura não quebra o carregamento', async () => {
    const broken: SaveStorage = {
      getItem: () => Promise.reject(new Error('indisponível')),
      setItem: <T>(_k: string, v: T) => Promise.resolve(v),
      removeItem: () => Promise.resolve(),
    };
    expect((await load(broken)).data().gold).toBe(40);
  });

  it('onChange avisa mudanças e cancela a assinatura', async () => {
    const p = await load(new MemoryStorage());
    const seen: number[] = [];
    const off = p.onChange((d) => seen.push(d.gold));
    await p.recordRun({ wave: 1, won: false, goldEarned: 10 });
    await p.buyTalent('hp');
    off();
    await p.recordRun({ wave: 1, won: false, goldEarned: 1 });
    expect(seen).toEqual([50, 30]);
  });

  it('reset volta ao início, mantém o som e grava no save (T-061)', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.recordRun({ wave: 15, won: true, goldEarned: 500 });
    await p.buyTalent('atk');
    await p.buyTalent('hp');
    await p.updateSettings({ muted: true });
    await p.addItems([{ itemId: 'ring_fire', rarity: 'common' }]);
    await p.equipItem('ring_fire', 'common');
    const seen: number[] = [];
    p.onChange((d) => seen.push(d.gold));
    await p.reset();
    const expected = {
      gold: STARTING_GOLD,
      bestWave: 0,
      cleared: false,
      bestTimeSec: 0,
      bossDefeated: false,
      talents: { atk: 0, hp: 0, balls: 0, crit: 0, gold: 0, cdr: 0 },
      settings: { muted: true, sfxVolume: 0.8, reducedMotion: 'system', runSpeed: 1 },
      items: emptyItems(),
      stages: {},
      selectedStageId: 'training_1',
    };
    expect(p.data()).toEqual(expected);
    expect(Object.isFrozen(p.data())).toBe(true);
    expect(seen).toEqual([STARTING_GOLD]);
    expect((await load(storage)).data()).toEqual(expected);
  });

  it('save antigo (só muted) migra para volume 0.8 e movimento do sistema (T-049)', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 70, settings: { muted: true } } });
    expect((await load(storage)).data().settings).toEqual({ muted: true, sfxVolume: 0.8, reducedMotion: 'system', runSpeed: 1 });
    storage.items.set(KEY, {
      version: PROFILE_SAVE_VERSION,
      savedAt: 0,
      data: { settings: { muted: false, sfxVolume: 3, reducedMotion: 'talvez' } },
    });
    expect((await load(storage)).data().settings).toEqual({ muted: false, sfxVolume: 0.8, reducedMotion: 'system', runSpeed: 1 });
  });

  it('volume e movimento reduzido gravam, com volume limitado a 0–1 (T-049)', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.updateSettings({ sfxVolume: 0.35, reducedMotion: 'on' });
    expect((await load(storage)).data().settings).toEqual({ muted: false, sfxVolume: 0.35, reducedMotion: 'on', runSpeed: 1 });
    await p.updateSettings({ sfxVolume: 4 });
    expect(p.data().settings.sfxVolume).toBe(1);
    await p.updateSettings({ sfxVolume: Number.NaN });
    expect(p.data().settings.sfxVolume).toBe(1);
    await p.updateSettings({ sfxVolume: -1 });
    expect(p.data().settings.sfxVolume).toBe(0);
  });

  it('movimento reduzido efetivo: on, ou system + preferência do sistema', () => {
    expect(effectiveReducedMotion('on', false)).toBe(true);
    expect(effectiveReducedMotion('off', true)).toBe(false);
    expect(effectiveReducedMotion('system', true)).toBe(true);
    expect(effectiveReducedMotion('system', false)).toBe(false);
  });

  it('getProfile devolve um singleton', async () => {
    resetProfileForTests({ storage: new MemoryStorage(), key: KEY });
    const [a, b] = await Promise.all([getProfile(), getProfile()]);
    expect(a).toBe(b);
    resetProfileForTests();
  });

  it('save v1 migra para v2 com inventário vazio (M8)', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: 1, savedAt: 0, data: { gold: 123, bestWave: 4, cleared: false, talents: { atk: 2 }, settings: { muted: true } } });
    const p = await load(storage);
    expect(PROFILE_SAVE_VERSION).toBe(2);
    expect(p.data()).toMatchObject({ gold: 123, bestWave: 4, talents: { atk: 2 }, items: emptyItems() });
    expect((storage.items.get(KEY) as { version: number }).version).toBe(2);
  });

  it('itens: soma, equipa, funde, baú e loadout, gravando no save', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    await p.recordRun({ wave: 1, won: false, goldEarned: 100 });
    await p.addItems([
      { itemId: 'staff_fire', rarity: 'rare' },
      { itemId: 'staff_fire', rarity: 'rare' },
      { itemId: 'staff_fire', rarity: 'rare' },
      { itemId: 'nao_existe', rarity: 'common' },
    ]);
    expect(p.data().items.inventory).toEqual([{ itemId: 'staff_fire', rarity: 'rare', count: 3 }]);
    expect(p.canFuseItem('staff_fire', 'rare')).toBe(true);
    expect(await p.fuseItem('staff_fire', 'rare')).toBe(true);
    expect(await p.equipItem('staff_fire', 'epic')).toBe(true);
    expect(await p.equipItem('staff_fire', 'epic')).toBe(false);
    expect(p.runLoadout().startRunes).toHaveLength(1);
    const drops = await p.openChest({ next: () => 0 });
    expect(drops).toHaveLength(1);
    expect(p.data().gold).toBe(140 - 110);
    expect(await p.openChest({ next: () => 0 })).toBeNull();
    const again = await load(storage);
    expect(again.data().items).toEqual(p.data().items);
    expect(again.data().items.equipped.staff).toEqual({ itemId: 'staff_fire', rarity: 'epic' });
    expect(await again.unequipItem('staff')).toBe(true);
    expect(await again.unequipItem('staff')).toBe(false);
  });

  it('velocidade da run: padrão 1, save antigo/inválido → 1, grava, ignora inválida e sobrevive ao reset (T-090)', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 70, settings: { muted: true, sfxVolume: 0.5 } } });
    expect((await load(storage)).data().settings.runSpeed).toBe(1);
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { settings: { runSpeed: 3 } } });
    expect((await load(storage)).data().settings.runSpeed).toBe(1);
    const p = await load(new MemoryStorage());
    expect(p.data().settings.runSpeed).toBe(1);
    await p.updateSettings({ runSpeed: 2 });
    await p.updateSettings({ runSpeed: 7 as never });
    expect(p.data().settings.runSpeed).toBe(2);
    const s2 = new MemoryStorage();
    const q = await load(s2);
    await q.updateSettings({ runSpeed: 2 });
    expect((await load(s2)).data().settings).toMatchObject({ muted: false, runSpeed: 2 });
    await q.reset();
    expect((await load(s2)).data().settings.runSpeed).toBe(2);
    expect(PROFILE_SAVE_VERSION).toBe(2);
  });

  it('loadedProfile: null até o singleton carregar; o reset limpa (T-090)', async () => {
    resetProfileForTests({ storage: new MemoryStorage(), key: KEY });
    expect(loadedProfile()).toBeNull();
    const p = await getProfile();
    expect(loadedProfile()).toBe(p);
    resetProfileForTests();
    expect(loadedProfile()).toBeNull();
  });
});
