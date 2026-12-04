import { describe, expect, it } from 'vitest';
import { loadGameData, validateGameData, type StageDef } from '../../src/data/types';
import { nextStage } from '../../src/meta/stages';

/** T-166: dados do Cap. 2 — Mata Sombria (decisões 108, 112, 134–137 e 140; narrativa §5.1b). */
const data = loadGameData();
const IDS = Array.from({ length: 10 }, (_, i) => `darkwood_${i + 1}`);
const dark = IDS.map((id) => data.stages[id]!);
const forest = Array.from({ length: 10 }, (_, i) => data.stages[`forest_${i + 1}`]!);
const ids = (s: StageDef) => new Set([...s.poolByWave.flatMap((p) => Object.keys(p.weights)), ...Object.values(s.fixedSpawns).flat()]);
const boss = (s: StageDef) => Object.values(s.fixedSpawns).flat()[0] ?? null;

describe('Cap. 2 — Mata Sombria (T-166)', () => {
  it('dados válidos; capítulo darkwood nº 2 com darkwood_1…10 em sequência após forest_10', () => {
    expect(validateGameData(data)).toEqual([]);
    expect(data.campaignChapters.darkwood).toEqual({ id: 'darkwood', number: 2, name: 'Mata Sombria', stageIds: IDS });
    dark.forEach((s, i) => {
      expect(s.id).toBe(IDS[i]);
      expect(s).toMatchObject({ kind: 'chapter', chapterId: 'darkwood', name: `Mata Sombria ${i + 1}` });
      expect(s.unlockAfter).toBe(i === 0 ? 'forest_10' : IDS[i - 1]);
    });
    expect(nextStage('forest_10', data)?.id).toBe('darkwood_1');
    expect(data.stages.crypt_obsidian).toMatchObject({ kind: 'extra', chapterId: null, unlockAfter: 'forest_10' });
  });

  it('inimigos novos com spriteKey e parâmetros dos comportamentos da T-165', () => {
    const e = data.enemies;
    expect(e.wolf?.behaviors).toEqual([]);
    expect(e.wolf!.advancePx).toBeGreaterThan(e.boar!.advancePx);
    expect(e.raven?.behaviors).toEqual(['zigzag']);
    expect(e.badger?.behaviors).toEqual(['burrow']);
    expect(e.miniboss_bear).toMatchObject({ isBoss: true, behaviors: ['charge'] });
    expect(e.boss_pack_leader).toMatchObject({ isBoss: true, behaviors: ['pack_howl'], packHowl: { spawnId: 'wolf' } });
    for (const id of ['wolf', 'raven', 'badger', 'miniboss_bear', 'boss_pack_leader']) expect(e[id]!.spriteKey, id).toBeTruthy();
    // burrow + shooter não combinam (T-165)
    for (const en of Object.values(e)) expect(en.behaviors.includes('burrow') && en.behaviors.includes('shooter'), en.id).toBe(false);
  });

  it('durações e chefes no padrão do Cap. 1: Urso na 5 e Presa Velha na 10, no fim do tempo e na última onda', () => {
    expect(dark.map((s) => s.timing.durationSec)).toEqual(forest.map((s) => s.timing.durationSec));
    const expected: Record<number, string> = { 5: 'miniboss_bear', 10: 'boss_pack_leader' };
    dark.forEach((s, i) => {
      const b = expected[i + 1] ?? null;
      expect(boss(s), s.id).toBe(b);
      expect(s.timing.minibossAtSec).toBeNull();
      expect(s.timing.bossAtSec).toBe(b ? s.timing.durationSec : null);
      if (b) expect(s.fixedSpawns[String(s.totalWaves)]).toEqual([b]);
      expect(s.itemDrops).toBe(forest[i]!.itemDrops);
    });
  });

  it('estreias (decisão 134, um papel novo por fase): 1 Javali, 3 Lobo, 6 Corvo, 8 Texugo; base do Cap. 1 só nas 1–4 (decisão 140)', () => {
    const debut: Record<string, number> = {};
    dark.forEach((s, i) => {
      for (const id of ids(s)) if (!data.enemies[id]!.isBoss && !(id in debut)) debut[id] = i + 1;
    });
    expect(debut).toEqual({ boar: 1, slime: 1, mushroom: 1, wolf: 3, raven: 6, badger: 8 });
    dark.forEach((s, i) => {
      const base = ['slime', 'mushroom'].some((id) => ids(s).has(id));
      expect(base, s.id).toBe(i < 4);
    });
    expect([...ids(dark[9]!)].sort()).toEqual(['badger', 'boar', 'boss_pack_leader', 'raven', 'wolf']);
  });

  // Decisão 141: a dificuldade do Cap. 2 vale pela meta de partidas (campanha do bot fecha em 30–40 runs,
  // docs/qa/sim/m12-campanha-t167.txt), não por hpMult sempre subindo; aqui só checagens de sanidade.
  it('decisões 137/141: hpMult > 0, mini-chefe na 5 e chefe na 10 acima da média das fases normais; ouro da 1ª vitória acima', () => {
    const hp = dark.map((s) => s.hpMult!);
    hp.forEach((v) => expect(v).toBeGreaterThan(0));
    expect(boss(dark[4]!)).toBe('miniboss_bear');
    expect(boss(dark[9]!)).toBe('boss_pack_leader');
    const normal = hp.filter((_, i) => i !== 4 && i !== 9);
    const mean = normal.reduce((a, b) => a + b, 0) / normal.length;
    expect(hp[4]!).toBeGreaterThan(mean);
    expect(hp[9]!).toBeGreaterThan(mean);
    dark.forEach((s, i) => expect(s.firstWinGold).toBeGreaterThan(forest[i]!.firstWinGold));
  });
});
