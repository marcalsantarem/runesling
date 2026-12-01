// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/core/events';
import { loadGameData } from '../../src/data/types';
import { createHud, splitBanner } from '../../src/ui/hud';

const base: RunState = { hp: 10, maxHp: 12, atk: 3, orbs: 2, crit: 0.05, perks: [], wave: 1, totalWaves: 15, gold: 0, speed: 1, phase: 'aim' };
const q = (root: HTMLElement, k: string) => root.querySelector<HTMLElement>(`[data-ui="${k}"]`)!;

describe('HUD — ajustes do tempo real (T-093)', () => {
  it('banner de chefe separa chamada e nome; banner comum fica em 1 linha', () => {
    expect(splitBanner('CHEFE FINAL: SENHOR OBSIDIANA')).toEqual({ kicker: 'CHEFE FINAL', name: 'SENHOR OBSIDIANA' });
    expect(splitBanner('ONDA 3/15')).toBeNull();
    const hud = createHud(loadGameData(), { onPause() {}, onToggleSpeed() {}, onRecall() {} });
    const b = q(hud.root, 'hud-banner');
    hud.banner('MINI-CHEFE: GUARDIÃO DE FERRO');
    expect(b.classList.contains('is-two')).toBe(true);
    expect(b.querySelector('.rs-banner-name')?.textContent).toBe('GUARDIÃO DE FERRO');
    hud.banner('ONDA 3/15');
    expect(b.classList.contains('is-two')).toBe(false);
    expect(b.textContent).toBe('ONDA 3/15');
    hud.destroy();
  });

  it('tempo real: orbes rotulados por disparo; por ondas segue ORBES', () => {
    const hud = createHud(loadGameData(), { onPause() {}, onToggleSpeed() {}, onRecall() {} });
    const label = () => q(hud.root, 'hud-orbs').previousElementSibling!.textContent;
    hud.update({ ...base, orbs: 1, clock: 12, level: 1, xp: 0, xpNext: 6 });
    expect([label(), q(hud.root, 'hud-orbs').textContent]).toEqual(['POR TIRO', '1']);
    hud.update(base);
    expect(label()).toBe('ORBES');
    hud.destroy();
  });
});
