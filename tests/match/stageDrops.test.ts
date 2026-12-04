import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';

const data = loadGameData();
const cfg = loadRealtimeDef();
const M1 = data.rules.speed.multipliers[0]!;
const RARITIES = Object.keys(data.items.rules.dropOdds.boss);

let lastMatch: Match | null = null;

/** Leva a fase até a vitória: pula o relógio para perto do fim e abate o chefe (ou os restantes, decisão 112). */
function runToWin(stageId: string, seed: number): Match {
  const m = new Match(data, stageId, new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  const timing = data.stages[stageId]!.timing!;
  const rt = m.state.realtime!;
  rt.clock = (timing.bossAtSec ?? timing.durationSec) - 0.05;
  for (let i = 0; i < 600 && m.state.phase !== 'won'; i++) {
    if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
    if (rt.bossSpawned || m.timeUp) {
      for (const e of m.state.enemies) e.hp = 0;
      m.combat.processDeaths();
    }
    m.step(M1);
  }
  expect(m.state.phase).toBe('won');
  lastMatch = m;
  return m;
}

/** Drop final da vitória (exatamente um lote `boss`, ou `stage` em fase sem chefe — T-142). */
function winDrops(stageId: string, seed: number): { source: string; n: number; rarities: string[] } {
  const m = runToWin(stageId, seed);
  const drops = m.takeDrops().filter((d) => d.source !== 'miniboss');
  expect(drops).toHaveLength(1);
  return { source: drops[0]!.source, n: drops[0]!.items.length, rarities: drops[0]!.items.map((it) => it.rarity) };
}

describe('Drop de vitória por tipo de fase (decisão 105)', () => {
  it('fase sem chefe (bossAtSec null): sempre 1 item, raridade da tabela de vitória', () => {
    expect(data.stages['forest_1']!.timing!.bossAtSec).toBeNull();
    for (let seed = 1; seed <= 20; seed++) {
      const d = winDrops('forest_1', seed);
      expect(d.source).toBe('stage'); // T-142: revelação "FASE CONCLUÍDA"
      expect(d.n).toBe(1);
      for (const r of d.rarities) expect(RARITIES).toContain(r);
    }
  });

  it('fase com chefe: segue com 1–2 itens', () => {
    const id = bossStage();
    const counts = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const d = winDrops(id, seed);
      expect(d.source).toBe('boss'); // T-142: revelação "CHEFE DERROTADO"
      expect(d.n).toBeGreaterThanOrEqual(1);
      expect(d.n).toBeLessThanOrEqual(2);
      counts.add(d.n);
    }
    expect(counts.has(2)).toBe(true);
  });
});

/** Primeira fase real com chefe no fim e sem `itemDrops` (base das fases falsas). */
function bossStage(): string {
  return Object.keys(data.stages).find((k) => {
    const st = data.stages[k] as { timing?: { bossAtSec: number | null }; itemDrops?: number };
    return st.timing?.bossAtSec != null && st.itemDrops === undefined;
  })!;
}

/** Fase falsa: cópia de `baseId` com `itemDrops` trocado (undefined = campo ausente). */
function fakeStage(baseId: string, itemDrops: number | undefined): string {
  const id = `fake_${baseId}_${String(itemDrops)}`;
  const st: Record<string, unknown> = { ...data.stages[baseId]!, id };
  if (itemDrops === undefined) delete st.itemDrops;
  else st.itemDrops = itemDrops;
  (data.stages as Record<string, unknown>)[id] = st;
  return id;
}

/** Itens de toda a run (mini-chefe + vitória). */
function totalItems(stageId: string, seed: number): number {
  winDrops(stageId, seed);
  return lastMatch!.itemDrops.length;
}

describe('Drops por fase: `itemDrops` (decisão 106)', () => {
  for (const base of ['forest_1', 'boss'] as const) {
    it(`itemDrops 0 em fase ${base === 'boss' ? 'com' : 'sem'} chefe: nenhum item`, () => {
      const id = fakeStage(base === 'boss' ? bossStage() : base, 0);
      for (let seed = 1; seed <= 10; seed++) {
        const m = runToWin(id, seed);
        expect(m.itemDrops).toHaveLength(0);
        expect(m.takeDrops()).toHaveLength(0);
      }
    });

    it(`itemDrops 1 em fase ${base === 'boss' ? 'com' : 'sem'} chefe: exatamente 1 item`, () => {
      const id = fakeStage(base === 'boss' ? bossStage() : base, 1);
      for (let seed = 1; seed <= 20; seed++) expect(totalItems(id, seed)).toBe(1);
    });
  }

  it('itemDrops 3 em fase com chefe: completa exatamente 3', () => {
    const id = fakeStage(bossStage(), 3);
    for (let seed = 1; seed <= 10; seed++) expect(totalItems(id, seed)).toBe(3);
  });

  it('ausente: regra atual (sem chefe 1, com chefe 1–2), igual à fase original', () => {
    const noBoss = fakeStage('forest_1', undefined);
    const withBoss = fakeStage(bossStage(), undefined);
    for (let seed = 1; seed <= 20; seed++) {
      expect(winDrops(noBoss, seed)).toEqual(winDrops('forest_1', seed));
      expect(winDrops(withBoss, seed)).toEqual(winDrops(bossStage(), seed));
    }
  });
});
