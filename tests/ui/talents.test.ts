// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { computeFieldRect } from '../../src/ui/layout';
import { startOrbsPerShot, startStats } from '../../src/ui/menu';
import { t } from '../../src/ui/strings';
import { flush, setup, type Harness } from './helpers';

let h: Harness;
afterEach(() => h?.ui.destroy());

describe('Talentos', () => {
  it('lista os 5 talentos com nível, custo e compra', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('nav-talents');
    expect(h.visible('tab-talents')).toBe(true);
    expect(h.visible('tab-play')).toBe(false);
    for (const id of ['atk', 'hp', 'balls', 'crit', 'gold']) expect(h.visible(`talent-${id}`)).toBe(true);

    const buyAtk = h.q<HTMLButtonElement>('talent-buy-atk');
    expect(buyAtk.textContent).toBe('25');
    expect(buyAtk.disabled).toBe(false);
    expect(h.q<HTMLButtonElement>('talent-buy-balls').disabled).toBe(true); // 300 G > 40 G

    buyAtk.click();
    await flush();
    expect(h.profile.talentLevel('atk')).toBe(1);
    expect(h.q('menu-gold').textContent).toBe('15');
    expect(h.q('talent-lv-atk').textContent).toBe('Nv. 1/10');
    expect(h.q('talent-buy-atk').textContent).toBe('49');
    expect(h.q<HTMLButtonElement>('talent-buy-atk').disabled).toBe(true);
    expect(h.q('menu-atk').textContent).toBe('4');
  });

  it('talento no máximo mostra MÁX e fica desabilitado', async () => {
    h = await setup();
    await h.profile.recordRun({ wave: 1, won: false, goldEarned: 10_000 });
    h.bus.emit('app:ready', {});
    for (let i = 0; i < 2; i++) {
      h.click('talent-buy-balls');
      await flush();
    }
    const btn = h.q<HTMLButtonElement>('talent-buy-balls');
    expect(btn.textContent).toBe('MÁX');
    expect(btn.disabled).toBe(true);
    expect(h.q('menu-orbs').textContent).toBe('3'); // POR TIRO: 1 + 2 Orbes, igual ao HUD (decisões 124 e 138)
  });

  it('T-094: comprar mantém a rolagem e o foco da lista', async () => {
    h = await setup();
    await h.profile.recordRun({ wave: 1, won: false, goldEarned: 10_000 });
    h.bus.emit('app:ready', {});
    h.click('nav-talents');
    const list = h.root.querySelector<HTMLElement>('.rs-talent-list');
    if (!list) throw new Error('lista de talentos ausente');
    list.scrollTop = 120;
    const before = list.scrollTop;
    const buy = h.q<HTMLButtonElement>('talent-buy-gold');
    buy.focus();
    buy.click();
    await flush();
    expect(h.profile.talentLevel('gold')).toBe(1);
    expect(list.scrollTop).toBe(before);
    expect(document.activeElement).toBe(h.q('talent-buy-gold'));
    expect(h.q('talent-buy-gold')).not.toBe(buy); // a lista foi refeita
  });

  it('T-094: tela inicial sem contagem de ondas', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    const play = h.q('tab-play');
    expect(play.querySelector('[data-ui="menu-best"], [data-ui="menu-plaque"]')).toBeNull();
    expect(play.textContent ?? '').not.toMatch(/onda|\d+\/15/i);
  });

  it('atributos iniciais somam os talentos', () => {
    const s = startStats({ atk: 2, hp: 3, balls: 1, crit: 2, gold: 0 }, loadGameData());
    expect(s).toMatchObject({ atk: 5, hp: 18, orbs: 3 });
    expect(s.critChance).toBeCloseTo(0.15);
  });

  it('POR TIRO no menu = POR TIRO do HUD (decisão 138), com e sem talento de Orbes', () => {
    const game = loadGameData();
    // Mesma conta de `orbsPerShot` (src/match/realtime.ts): baseOrbs + state.orbs − runStart.orbs.
    const hudPerShot = (stateOrbs: number) => Math.max(1, 1 + stateOrbs - game.rules.runStart.orbs);
    for (const balls of [0, 1, 2]) {
      const s = startStats({ balls }, game);
      expect(startOrbsPerShot(s, game)).toBe(hudPerShot(s.orbs));
      expect(startOrbsPerShot(s, game)).toBe(1 + balls);
    }
    expect(t('menu.stat.orbs')).toBe(t('hud.orbsShot'));
  });
});

describe('layout do campo', () => {
  it('retrato 390×844: faixas de ~140 px acima e abaixo do mundo 360×520', () => {
    const r = computeFieldRect(390, 844, 360, 520);
    expect(r.w).toBe(390);
    expect(r.h).toBeCloseTo(563.3, 1);
    expect(r.y).toBeCloseTo(140.3, 1);
  });

  it('paisagem: campo centrado na horizontal', () => {
    const r = computeFieldRect(1280, 720, 360, 520);
    expect(r.h).toBe(720);
    expect(r.y).toBe(0);
    expect(r.x).toBeCloseTo((1280 - 498.46) / 2, 1);
  });

  it('root sem tamanho não quebra', () => {
    expect(computeFieldRect(0, 0, 360, 520)).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});
