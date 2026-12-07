import { describe, expect, it } from 'vitest';
import type { SaveStorage } from '../../src/core/SaveManager';
import { loadGameData, rawGameData, validateGameData, validateStages, type GameData } from '../../src/data/types';
import { PlayerProfile, PROFILE_SAVE_VERSION } from '../../src/meta/profile';
import {
  applyStageWin,
  chapterList,
  defaultSelectedStage,
  isUnlocked,
  migrateSelectedStageId,
  migrateTrainingStages,
  nextStage,
  sanitizeStagesProgress,
  stageById,
  stageOrder,
} from '../../src/meta/stages';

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
const KEY = 'test.stages';
const load = (storage: SaveStorage) => PlayerProfile.load({ storage, key: KEY });
const data = loadGameData();
const forest = Array.from({ length: 10 }, (_, i) => `forest_${i + 1}`);
const darkwood = Array.from({ length: 10 }, (_, i) => `darkwood_${i + 1}`);
const training = ['training_1', 'training_2', 'training_3'];
const WON = { unlocked: true, won: true, firstWinPaid: true };

describe('fases e capítulos (decisões 92–97)', () => {
  it('estrutura: Capítulo 0 (Campo de treino, 3 fases), Campo das Gosmas e Mata Sombria com 10 fases, Cripta extra após forest_10', () => {
    expect(chapterList(data).map((c) => [c.id, c.number, c.name, c.stageIds])).toEqual([
      ['training', 0, 'Campo de treino', training],
      ['forest', 1, 'Campo das Gosmas', forest],
      ['darkwood', 2, 'Mata Sombria', darkwood],
    ]);
    expect(stageOrder(data).map((s) => s.id)).toEqual([...training, ...forest, ...darkwood, 'crypt_obsidian']);
    expect(stageById('training_ground', data)).toBeUndefined();
    expect(stageById('training_1', data)).toMatchObject({ kind: 'chapter', chapterId: 'training', unlockAfter: null });
    expect(stageById('training_3', data)).toMatchObject({ kind: 'chapter', chapterId: 'training', unlockAfter: 'training_2' });
    expect(stageById('forest_1', data)?.unlockAfter).toBe('training_3');
    expect(stageById('crypt_obsidian', data)).toMatchObject({ kind: 'extra', chapterId: null, unlockAfter: 'forest_10' });
    expect(nextStage('forest_3', data)?.id).toBe('forest_4');
    expect(nextStage('forest_10', data)?.id).toBe('darkwood_1'); // T-166: Cap. 2 antes da Cripta no JSON
    expect(stageById('darkwood_1', data)?.unlockAfter).toBe('forest_10');
    expect(nextStage('darkwood_10', data)).toBeUndefined();
    expect(nextStage('crypt_obsidian', data)).toBeUndefined();
    for (const id of [...training, ...forest]) expect(stageById(id, data)?.placeholder).toBeUndefined();
  });

  it('Cripta = capítulo antigo, sem mudar o jogo; alias chapters.chapter_1 continua', () => {
    const { kind, chapterId, unlockAfter, firstWinGold, timing, placeholder, ...content } = data.stages.crypt_obsidian!;
    void [kind, chapterId, unlockAfter, firstWinGold, placeholder];
    expect(timing).toEqual({ durationSec: 300, minibossAtSec: 150, bossAtSec: 300 });
    expect(content.name).toBe('Cripta Obsidiana');
    const legacy = data.chapters.chapter_1!;
    expect(legacy.id).toBe('chapter_1');
    expect({ ...legacy, id: 'crypt_obsidian' }).toEqual(data.stages.crypt_obsidian);
    expect(Object.values(data.chapters)[0]).toBe(legacy);
  });

  it('liberação em sequência e bônus só na 1ª vitória', () => {
    expect(isUnlocked('training_1', {}, data)).toBe(true);
    expect(isUnlocked('training_2', {}, data)).toBe(false);
    expect(isUnlocked('forest_1', {}, data)).toBe(false);
    expect(isUnlocked('nope', {}, data)).toBe(false);
    const t1 = applyStageWin('training_1', {}, data);
    expect(t1.newlyUnlocked).toEqual(['training_2']);
    const t2 = applyStageWin('training_2', t1.progress, data);
    expect(isUnlocked('forest_1', t2.progress, data)).toBe(false);
    const a = applyStageWin('training_3', t2.progress, data);
    expect(a.firstWinGold).toBe(data.stages.training_3!.firstWinGold);
    expect(a.newlyUnlocked).toEqual(['forest_1']);
    expect(isUnlocked('forest_1', a.progress, data)).toBe(true);
    expect(isUnlocked('forest_2', a.progress, data)).toBe(false);
    const b = applyStageWin('training_3', a.progress, data);
    expect(b.firstWinGold).toBe(0);
    expect(b.newlyUnlocked).toEqual([]);
    expect(defaultSelectedStage(a.progress, data)).toBe('forest_1');
    expect(applyStageWin('nope', a.progress, data)).toEqual({ progress: a.progress, firstWinGold: 0, newlyUnlocked: [] });
  });

  it('sanitize descarta fase desconhecida e campos inválidos', () => {
    expect(sanitizeStagesProgress({ nope: { won: true }, forest_1: { won: 'sim', unlocked: true, firstWinPaid: true }, forest_2: 3 }, data))
      .toEqual({ forest_1: { unlocked: true, won: false, firstWinPaid: false } });
    expect(sanitizeStagesProgress([], data)).toEqual({});
  });

  it('validação pega capítulo/fase quebrados', () => {
    const raw = rawGameData();
    const broken: GameData = {
      ...raw,
      stages: {
        ...raw.stages,
        forest_2: { ...raw.stages.forest_2!, unlockAfter: 'forest_3', firstWinGold: -1, timing: { durationSec: 60, minibossAtSec: 90, bossAtSec: null } },
        forest_3: { ...raw.stages.forest_3!, unlockAfter: 'forest_2', chapterId: null },
        forest_4: { ...raw.stages.forest_4!, itemDrops: 2 },
      },
      campaignChapters: { forest: { ...raw.campaignChapters.forest!, stageIds: [...forest, 'ghost'] } },
    };
    const errs = validateStages(broken).join('\n');
    for (const s of ['ciclo', 'firstWinGold', 'minibossAtSec', '"ghost"', 'forest_3: listada', 'forest_4.itemDrops']) expect(errs).toContain(s);
    expect(validateGameData(data)).toEqual([]);
  });
});

describe('progresso das fases no perfil', () => {
  it('save novo: nada vencido, fase selecionada = Campo de treino 1', async () => {
    const p = await load(new MemoryStorage());
    expect(p.data().stages).toEqual({});
    expect(p.data().selectedStageId).toBe('training_1');
    expect(p.isStageUnlocked('crypt_obsidian')).toBe(false);
  });

  it('recordRun com stageId: vence, libera a seguinte, paga o bônus uma vez e grava', async () => {
    const storage = new MemoryStorage();
    const p = await load(storage);
    const g0 = p.data().gold;
    await p.recordRun({ wave: 15, won: true, goldEarned: 0, stageId: 'training_1' });
    await p.recordRun({ wave: 15, won: true, goldEarned: 0, stageId: 'training_2' });
    const g1 = p.data().gold;
    expect(g1).toBe(g0 + data.stages.training_1!.firstWinGold + data.stages.training_2!.firstWinGold);
    const bonus = data.stages.training_3!.firstWinGold;
    await p.recordRun({ wave: 15, won: true, goldEarned: 10, stageId: 'training_3' });
    expect(p.data().gold).toBe(g1 + 10 + bonus);
    expect(p.lastRunOutcome()).toEqual({ firstWinGold: bonus, newlyUnlocked: ['forest_1'] });
    await p.recordRun({ wave: 15, won: true, goldEarned: 10, stageId: 'training_3' });
    expect(p.data().gold).toBe(g1 + 20 + bonus);
    expect(p.lastRunOutcome()).toEqual({ firstWinGold: 0, newlyUnlocked: [] });
    await p.recordRun({ wave: 3, won: false, goldEarned: 5, stageId: 'forest_1' });
    expect(p.data().stages.forest_1).toEqual({ unlocked: true, won: false, firstWinPaid: false });
    expect(await p.selectStage('forest_2')).toBe(false);
    expect(await p.selectStage('forest_1')).toBe(true);
    const again = await load(storage);
    expect(again.data().selectedStageId).toBe('forest_1');
    expect(again.data().stages.training_3).toEqual({ unlocked: true, won: true, firstWinPaid: true });
    await expect(p.recordRun({ wave: 1, won: true, goldEarned: 0, stageId: 'nope' })).rejects.toThrow(RangeError);
  });

  it('recordRun sem stageId (fluxo atual da Cripta) não mexe nas fases', async () => {
    const p = await load(new MemoryStorage());
    await p.recordRun({ wave: 15, won: true, goldEarned: 60 });
    expect(p.data().stages).toEqual({});
    expect(p.data().gold).toBe(100);
  });

  it('save v2 de quem venceu a Cripta mantém o acesso; seleção inválida volta ao padrão', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 300, cleared: true, selectedStageId: 'forest_5' } });
    const p = await load(storage);
    expect(p.data().stages).toEqual({ crypt_obsidian: { unlocked: true, won: true, firstWinPaid: true } });
    expect(p.isStageUnlocked('crypt_obsidian')).toBe(true);
    expect(p.isStageUnlocked('forest_1')).toBe(false);
    expect(p.data().selectedStageId).toBe('crypt_obsidian');
    const v1 = new MemoryStorage();
    v1.items.set(KEY, { version: 1, savedAt: 0, data: { gold: 5, bossDefeated: true } });
    expect((await load(v1)).isStageUnlocked('crypt_obsidian')).toBe(true);
    const fresh = new MemoryStorage();
    fresh.items.set(KEY, { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { gold: 5, cleared: false } });
    expect((await load(fresh)).data().stages).toEqual({});
  });

  it('decisão 106: quem venceu training_ground tem o Capítulo 0 vencido e pago e forest_1 liberada', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, {
      version: PROFILE_SAVE_VERSION,
      savedAt: 0,
      data: { gold: 90, stages: { training_ground: { unlocked: true, won: true, firstWinPaid: true }, forest_1: { unlocked: true, won: false, firstWinPaid: false } }, selectedStageId: 'training_ground' },
    });
    const p = await load(storage);
    expect(p.data().stages).toEqual({ training_1: WON, training_2: WON, training_3: WON, forest_1: { unlocked: true, won: false, firstWinPaid: false } });
    expect(p.data().selectedStageId).toBe('forest_1');
    expect(p.data().gold).toBe(90);
    await p.recordRun({ wave: 15, won: true, goldEarned: 0, stageId: 'training_3' });
    expect(p.lastRunOutcome()).toEqual({ firstWinGold: 0, newlyUnlocked: [] });
  });

  it('decisão 106: training_ground não vencida some; seleção vira training_1', async () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, {
      version: PROFILE_SAVE_VERSION,
      savedAt: 0,
      data: { stages: { training_ground: { unlocked: true, won: false, firstWinPaid: false } }, selectedStageId: 'training_ground' },
    });
    const p = await load(storage);
    expect(p.data().stages).toEqual({});
    expect(p.data().selectedStageId).toBe('training_1');
    expect(migrateTrainingStages({ training_ground: { won: true } }, data)).toEqual({ training_1: WON, training_2: WON, training_3: WON, forest_1: { unlocked: true } });
    expect(migrateTrainingStages({ forest_1: { won: true } }, data)).toEqual({ forest_1: { won: true } });
    expect(migrateSelectedStageId('forest_2', {}, data)).toBe('forest_2');
  });
});
