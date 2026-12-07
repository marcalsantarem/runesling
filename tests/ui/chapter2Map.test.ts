// @vitest-environment happy-dom
// T-168: mapa pronto para o Cap. 2 (decisão 134) com dados de TESTE (os reais são da T-166).
// Copia as fases do Cap. 1 como `darkwood_1`…`darkwood_10` no GameData em cache e restaura no fim.
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData, validateGameData, type GameData, type StageDef } from '../../src/data/types';
import { stageOrder } from '../../src/meta/stages';
import { mapOrder, roadFromPrev, trailLayout } from '../../src/ui/menu';
import { stageChapterTitle, stageFullName, stageShortName, t } from '../../src/ui/strings';
import { flush, setup, type Harness } from './helpers';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Stages = Mutable<GameData['stages']>;
type Chapters = Mutable<GameData['campaignChapters']>;

const DARK = Array.from({ length: 10 }, (_, i) => `darkwood_${i + 1}`);

/** Instala o Cap. 2 de teste. `cryptFirst`: a Cripta vem antes das fases novas no `stages.json`. */
function installChapter2(cryptFirst: boolean): () => void {
  const game = loadGameData();
  const stages = game.stages as Stages;
  const chapters = game.campaignChapters as Chapters;
  const original = { ...stages };
  const crypt = stages.crypt_obsidian!;
  const dark: Record<string, StageDef> = {};
  DARK.forEach((id, i) => {
    const src = stages[`forest_${i + 1}`]!;
    dark[id] = { ...src, id, name: `Mata Sombria ${i + 1}`, chapterId: 'darkwood', unlockAfter: i === 0 ? 'forest_10' : DARK[i - 1]! };
  });
  delete stages.crypt_obsidian;
  if (cryptFirst) stages.crypt_obsidian = crypt;
  Object.assign(stages, dark);
  if (!cryptFirst) stages.crypt_obsidian = crypt;
  chapters.darkwood = { id: 'darkwood', number: 2, name: 'Mata Sombria', stageIds: DARK };
  return () => {
    for (const k of Object.keys(stages)) delete stages[k];
    Object.assign(stages, original);
    delete chapters.darkwood;
  };
}

let restore: (() => void) | undefined;
let h: Harness | undefined;
afterEach(() => {
  h?.ui.destroy();
  h = undefined;
  restore?.();
  restore = undefined;
});

describe.each([
  ['Cripta antes no JSON', true],
  ['Cripta depois no JSON', false],
])('mapa com 3 capítulos (%s)', (_label, cryptFirst) => {
  it('dados de teste válidos; nomes e cabeçalhos vêm do chapters.json', () => {
    restore = installChapter2(cryptFirst);
    const game = loadGameData();
    expect(validateGameData(game)).toEqual([]);
    expect(stageChapterTitle('darkwood_3')).toBe('Capítulo II · Mata Sombria');
    expect(stageFullName('darkwood_3')).toBe('Mata Sombria — Fase 3');
    expect(stageShortName('darkwood_10')).toBe('Fase 10');
    expect(stageChapterTitle('crypt_obsidian')).toBe('Fase extra · Cripta Obsidiana');
    const { points } = trailLayout(mapOrder(game));
    const headers = points.filter((p) => p.header).map((p) => p.header);
    expect(headers).toEqual(
      expect.arrayContaining(['CAPÍTULO 0 · CAMPO DE TREINO', 'CAPÍTULO I · CAMPO DAS GOSMAS', 'CAPÍTULO II · MATA SOMBRIA', t('stage.extraShort')]),
    );
    expect(headers).toHaveLength(4);
    const ids = points.map((p) => p.id);
    // Cap. 2 contíguo e em ordem, depois da Fase 10 do Cap. 1.
    const d1 = ids.indexOf('darkwood_1');
    expect(ids.slice(d1, d1 + 10)).toEqual(DARK);
    expect(d1).toBeGreaterThan(ids.indexOf('forest_10'));
    // Fase extra no topo, sem estrada vinda da Fase 10 do Cap. 2.
    expect(ids[ids.length - 1]).toBe('crypt_obsidian');
    expect(ids).toHaveLength(stageOrder(game).length);
    expect(roadFromPrev(game, 'darkwood_10', 'crypt_obsidian')).toBe(false);
    expect(roadFromPrev(game, 'forest_10', 'darkwood_1')).toBe(true);
  });

  it('Cap. 2 bloqueado até vencer forest_10; a Cripta continua extra e libera junto', async () => {
    restore = installChapter2(cryptFirst);
    h = await setup();
    h.bus.emit('app:ready', {});
    await flush();
    const nodes = h.root.querySelectorAll('.rs-stage-node').length;
    expect(h.root.querySelectorAll('.rs-road-seg')).toHaveLength(nodes - 2);
    const d1 = h.q<HTMLButtonElement>('stage-darkwood_1');
    const crypt = h.q<HTMLButtonElement>('stage-crypt_obsidian');
    for (const id of ['training_1', 'training_2', 'training_3', ...Array.from({ length: 9 }, (_, i) => `forest_${i + 1}`)]) {
      await h.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: id });
    }
    await flush();
    expect(h.q<HTMLButtonElement>('stage-forest_10').disabled).toBe(false);
    expect(d1.disabled).toBe(true);
    expect(crypt.disabled).toBe(true);
    d1.click();
    await flush();
    expect(h.profile.data().selectedStageId).not.toBe('darkwood_1');

    await h.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'forest_10' });
    await flush();
    expect(d1.disabled).toBe(false);
    expect(crypt.disabled).toBe(false);
    expect(h.q<HTMLButtonElement>('stage-darkwood_2').disabled).toBe(true);
    d1.click();
    await flush();
    expect(h.profile.data().selectedStageId).toBe('darkwood_1');
    expect(h.q('menu-chapter').textContent).toBe('Capítulo II · Mata Sombria');
    expect(h.q('menu-stage').textContent).toBe('Fase 1');
    expect(d1.getAttribute('aria-label')).toContain('Mata Sombria — Fase 1');
    crypt.click();
    await flush();
    expect(h.profile.data().selectedStageId).toBe('crypt_obsidian');
    expect(h.q('menu-chapter').textContent).toBe('Fase extra · Cripta Obsidiana');
  });
});

describe('mapa só com o Cap. 1 (dados reais)', () => {
  it('ordem e estradas iguais às de antes: Cripta no topo, ligada à Fase 10', () => {
    const game = loadGameData();
    expect(mapOrder(game).map((s) => s.id)).toEqual(stageOrder(game).map((s) => s.id));
    expect(roadFromPrev(game, 'forest_10', 'crypt_obsidian')).toBe(true);
  });
});
