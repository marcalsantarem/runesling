import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { emptyItems, runLoadout } from '../../src/meta/items';
import {
  COOLDOWN_MULT_FLOOR,
  cooldownMultAfterArcaneFlow,
  cooldownMultFrom,
  itemStatBonus,
  loadoutCdr,
  mergeBonus,
  runCooldownMult,
} from '../../src/match/loadout';
import { talentBonuses } from '../../src/match/RunState';

const data = loadGameData();
const boots = (itemId: string, rarity: 'common' | 'rare' | 'epic' | 'legendary') =>
  runLoadout({ ...emptyItems().equipped, boots: { itemId, rarity } }, data);

describe('cooldownMult da run (contrato M9; decisões 82 e 86)', () => {
  it('sem talento, Botas ou runa: 1', () => {
    expect(runCooldownMult({}, null)).toBe(1);
    expect(runCooldownMult({}, runLoadout(emptyItems().equipped, data))).toBe(1);
  });

  it('talento cdr: 5 × 4% somam no talento (0,20) → ×0,8', () => {
    const t = talentBonuses({ cdr: 5 }, data);
    expect(t.cdr).toBeCloseTo(0.2);
    expect(runCooldownMult(t, null)).toBeCloseTo(0.8);
  });

  it('Botas por raridade e produto com o talento', () => {
    expect(boots('boots_fire', 'common').stats).toEqual({ cdr: 0.04 });
    expect(runCooldownMult({}, boots('boots_fire', 'legendary'))).toBeCloseTo(0.85);
    const t = talentBonuses({ cdr: 5 }, data);
    const lo = boots('boots_lightning', 'epic');
    expect(lo.startRunes).toEqual(['chain_lightning']);
    expect(loadoutCdr(t, lo)).toBeCloseTo(1 - 0.8 * 0.88);
    expect(runCooldownMult(t, lo)).toBeCloseTo(0.8 * 0.88);
    // cdr não vira bônus somado de talento
    expect(itemStatBonus(lo)).toEqual({});
    expect(mergeBonus({ atk: 1 }, itemStatBonus(lo))).toEqual({ atk: 1 });
  });

  it('runa arcane_flow: ×0,9 a cada pega, com piso 0,5', () => {
    let m = runCooldownMult(talentBonuses({ cdr: 5 }, data), boots('boots_spectral', 'legendary')); // 0,68
    expect(m).toBeCloseTo(0.68);
    m = cooldownMultAfterArcaneFlow(m, data);
    expect(m).toBeCloseTo(0.612);
    m = cooldownMultAfterArcaneFlow(m, data);
    expect(m).toBeCloseTo(0.5508);
    m = cooldownMultAfterArcaneFlow(m, data);
    expect(m).toBe(COOLDOWN_MULT_FLOOR);
    expect(cooldownMultAfterArcaneFlow(m, data)).toBe(0.5);
    expect(cooldownMultAfterArcaneFlow(1, data)).toBeCloseTo(0.9);
  });

  it('cooldownMultFrom: produto com piso e valores fora de faixa saneados', () => {
    expect(cooldownMultFrom([0.2, 0.15, 0.1])).toBeCloseTo(0.8 * 0.85 * 0.9);
    expect(cooldownMultFrom([0.9])).toBe(0.5);
    expect(cooldownMultFrom([-1, NaN])).toBe(1);
  });
});
