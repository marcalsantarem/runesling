import { describe, expect, it } from 'vitest';
import realtime from '../../src/data/realtime.json';
import { loadGameData, type StageDef } from '../../src/data/types';

/** T-106/T-122: números das fases do M10 (decisões 93, 95, 101, 106). Tabela em docs/fases-m10.md. */
const data = loadGameData();
const forest = Array.from({ length: 10 }, (_, i) => data.stages[`forest_${i + 1}`]!);
const trainingSeq = [1, 2, 3].map((n) => data.stages[`training_${n}`]!);
const training = trainingSeq[2]!;
const crypt = data.stages.crypt_obsidian!;
const ids = (s: StageDef) => new Set([...s.poolByWave.flatMap((p) => Object.keys(p.weights)), ...Object.values(s.fixedSpawns).flat()]);
const boss = (s: StageDef) => Object.values(s.fixedSpawns).flat()[0] ?? null;
const pxPerSec = (id: string) => data.enemies[id]!.advancePx / realtime.secondsPerTurn;
const avgInterval = (s: StageDef) => {
  const sp = s.spawn ?? realtime.spawn;
  return (sp.startIntervalSec + sp.endIntervalSec) / 2;
};

describe('fases do M10 (T-106)', () => {
  it('decisão 106: Capítulo 0 em 3 fases (2:30 só Boneco; 2:30 + Escudo; 3:00 + Boneco-Mestre)', () => {
    const [t1, t2, t3] = trainingSeq as [StageDef, StageDef, StageDef];
    for (const s of [...trainingSeq, ...forest]) expect(s.placeholder).toBeUndefined();
    expect([...ids(t1)]).toEqual(['training_dummy']);
    expect([...ids(t2)].sort()).toEqual(['training_dummy', 'training_dummy_shield']);
    expect([...ids(t3)].sort()).toEqual(['boss_training_dummy', 'training_dummy', 'training_dummy_shield']);
    expect(trainingSeq.map((s) => s.timing.durationSec)).toEqual([150, 150, 180]);
    expect(trainingSeq.map(boss)).toEqual([null, null, 'boss_training_dummy']);
    expect(trainingSeq.map((s) => s.timing.bossAtSec)).toEqual([null, null, 180]);
    expect(t3.fixedSpawns[String(t3.totalWaves)]).toEqual(['boss_training_dummy']);
    expect(trainingSeq.map((s) => s.itemDrops)).toEqual([0, 0, 1]);
    for (const s of trainingSeq) {
      expect(s.theme.floorTile).toBe('floor_training');
      expect(s.timing.minibossAtSec).toBeNull();
    }
    for (const s of forest) expect(s.itemDrops).toBeUndefined();
    // ouro da 1ª vitória proporcional à duração (escala do Bosque 1: 30 por 3:00)
    expect(trainingSeq.map((s) => s.firstWinGold)).toEqual(trainingSeq.map((s) => Math.round((30 * s.timing.durationSec) / 180)));
  });

  it('decisão 103: duração fixa por tipo (Campo 2:00, normais 3:00, Bosque 5 4:00, Bosque 10 5:00)', () => {
    expect(forest.map((s) => s.timing.durationSec)).toEqual([180, 180, 180, 180, 240, 180, 180, 180, 180, 300]);
  });

  it('chefe só nas fases 5 e 10, no fim do tempo e na última onda; sem mini-chefe', () => {
    const expected: Record<number, string> = { 5: 'boss_gravedigger', 10: 'miniboss_slime' };
    forest.forEach((s, i) => {
      const b = expected[i + 1] ?? null;
      expect(boss(s), s.id).toBe(b);
      expect(s.timing.minibossAtSec).toBeNull();
      expect(s.timing.bossAtSec).toBe(b ? s.timing.durationSec : null);
      if (b) expect(s.fixedSpawns[String(s.totalWaves)]).toEqual([b]);
    });
  });

  it('estreias da decisão 101: 1 Gosma, 3 Cogumelo, 6 Javali, 8 Gosma Grande', () => {
    const debut: Record<string, number> = {};
    forest.forEach((s, i) => {
      for (const id of ids(s)) if (!data.enemies[id]!.isBoss && !(id in debut)) debut[id] = i + 1;
    });
    expect(debut).toEqual({ slime: 1, mushroom: 3, boar: 6, slime_big: 8 });
  });

  it('curva: HP e ritmo crescem do Bosque 1 ao 10 (decisão 103); Campo mais fácil que o Bosque 1', () => {
    const seq = [...trainingSeq, ...forest];
    for (let i = 1; i < seq.length; i++) {
      const [a, b] = [seq[i - 1]!, seq[i]!];
      expect(b.hpMult!, b.id).toBeGreaterThanOrEqual(a.hpMult!);
      expect(avgInterval(b), b.id).toBeLessThanOrEqual(avgInterval(a));
    }
    for (let i = 1; i < trainingSeq.length; i++) {
      expect(trainingSeq[i]!.hpMult!).toBeGreaterThan(trainingSeq[i - 1]!.hpMult!);
      expect(avgInterval(trainingSeq[i]!)).toBeLessThan(avgInterval(trainingSeq[i - 1]!));
    }
    for (const s of forest) expect(s.firstWinGold, s.id).toBeGreaterThanOrEqual(30);
    expect(avgInterval(training)).toBeGreaterThan(avgInterval(forest[0]!));
  });

  it('a Cripta (extra) continua mais difícil que a fase 10 (mesma duração desde a decisão 103)', () => {
    const f10 = forest[9]!;
    expect(crypt.timing.durationSec).toBeGreaterThanOrEqual(f10.timing.durationSec);
    expect(crypt.hpMult ?? 1).toBeGreaterThan(f10.hpMult!);
    expect(avgInterval(crypt)).toBeLessThan(avgInterval(f10));
    expect(crypt.timing.minibossAtSec).not.toBeNull();
  });

  it('a onda equivalente cobre a duração (1 + t/secondsPerWave < totalWaves)', () => {
    for (const s of [...trainingSeq, ...forest]) {
      expect(1 + Math.floor(s.timing.durationSec / realtime.secondsPerWave), s.id).toBeLessThan(s.totalWaves);
      expect(s.spawn?.rampSec).toBe(s.timing.durationSec);
      expect(s.totalWaves, s.id).toBe(Math.ceil(s.timing.durationSec / realtime.secondsPerWave) + 2);
    }
  });

  it('velocidades: lento 7 px/s, médio 9 px/s, bonecos 6 px/s, chefes 5 px/s', () => {
    for (const id of ['slime', 'mushroom', 'slime_big']) expect(pxPerSec(id)).toBe(7);
    expect(pxPerSec('boar')).toBe(9);
    for (const id of ['training_dummy', 'training_dummy_shield']) expect(pxPerSec(id)).toBe(6);
    for (const id of ['boss_training_dummy', 'boss_gravedigger', 'miniboss_slime']) expect(pxPerSec(id)).toBe(5);
  });
});
