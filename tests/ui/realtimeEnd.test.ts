// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHud } from '../../src/ui/hud';
import { REVEAL_AUTO_MS } from '../../src/ui/itemReveal';
import { readRecord } from '../../src/ui/menu';
import { formatTime } from '../../src/ui/strings';
import { loadGameData } from '../../src/data/types';
import type { PlayerData } from '../../src/meta/profile';
import { ended, runState, setup, type Harness } from './helpers';

// T-098 (decisões 87 e 88): Fim de run e recorde do tempo real; HUD sem Recolher.
let h: Harness | undefined;
afterEach(() => {
  vi.useRealTimers();
  h?.ui.destroy();
  h = undefined;
});

const rt = (over = {}) => runState({ clock: 95, level: 7, xp: 2, xpNext: 10, ...over });

describe('tempo real — UI (T-098)', () => {
  it('formatTime: m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(754)).toBe('12:34');
  });

  it('HUD: Recolher some no tempo real e volta no modo por ondas', () => {
    const hud = createHud(loadGameData(), { onPause() {}, onToggleSpeed() {}, onRecall() {} });
    const slot = hud.root.querySelector<HTMLElement>('.rs-recall-slot')!;
    hud.update(rt());
    expect(slot.hidden).toBe(true);
    expect(hud.root.classList.contains('is-realtime')).toBe(true);
    hud.update(runState());
    expect(slot.hidden).toBe(false);
    expect(hud.root.classList.contains('is-realtime')).toBe(false);
    hud.destroy();
  });

  it('Fim de run: tempo, nível, abates, chefe vencido e novo recorde', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', rt());
    h.bus.emit('run:ended', ended({ won: true, wave: 15, goldEarned: 80, items: [], timeSec: 754, level: 12, kills: 318, bossDefeated: true }));
    expect(h.visible('modal-end')).toBe(true);
    expect(h.visible('end-wave')).toBe(false);
    expect([h.q('end-time').textContent, h.q('end-level').textContent, h.q('end-kills').textContent]).toEqual(['12:34', '12', '318']);
    expect(h.q('end-gold').textContent).toBe('+80');
    expect(h.visible('end-boss')).toBe(true);
    expect(h.visible('end-record')).toBe(true); // save vazio: qualquer tempo > 0 é recorde
  });

  it('sem chefe e abaixo do recorde: sem selos', async () => {
    h = await setup();
    await h.profile.recordRun({ wave: 5, won: false, goldEarned: 0, timeSec: 600, bossDefeated: false } as Parameters<typeof h.profile.recordRun>[0]);
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', rt());
    h.bus.emit('run:ended', ended({ won: false, wave: 6, goldEarned: 5, items: [], timeSec: 300, level: 5, kills: 40 }));
    expect(h.visible('end-tags')).toBe(false);
    expect(h.q('end-time').textContent).toBe('5:00');
  });

  it('modo por ondas: Fim de run mostra a onda, sem os campos do tempo real', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState({ wave: 9 }));
    h.bus.emit('run:ended', ended({ won: false, wave: 9, goldEarned: 5, items: [], timeSec: 200 }));
    expect(h.q('end-wave').textContent).toBe('9/15');
    expect(h.visible('end-time')).toBe(false);
    expect(h.visible('end-tags')).toBe(false);
  });

  it('tela inicial: recorde discreto com coroa de chefe; some sem recorde', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    expect(h.visible('menu-record')).toBe(false);
    await h.profile.recordRun({ wave: 15, won: true, goldEarned: 0, timeSec: 412, bossDefeated: true } as Parameters<typeof h.profile.recordRun>[0]);
    expect(h.visible('menu-record')).toBe(true);
    expect(h.q('menu-record-time').textContent).toBe('6:52');
    expect(h.visible('menu-record-boss')).toBe(true);
    expect(h.q('menu-record').getAttribute('aria-label')).toMatch(/Chefe/);
    expect(h.q('screen-menu').textContent).not.toMatch(/ONDA/i);
  });

  it('readRecord: save antigo sem os campos → 0 e false', () => {
    expect(readRecord(null)).toEqual({ bestTimeSec: 0, bossDefeated: false });
    expect(readRecord({ gold: 1 } as unknown as PlayerData)).toEqual({ bestTimeSec: 0, bossDefeated: false });
  });

  it('ui:dropClosed: um aviso quando a revelação da partida fecha (toque ou tempo); sair para o menu não avisa', async () => {
    h = await setup();
    const closed = vi.fn();
    h.bus.on('ui:dropClosed', closed);
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    // Toque: 2 itens (o segundo chega com a revelação aberta) → um aviso só, no fim da fila.
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }], source: 'boss' });
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'orb_spectral', rarity: 'common' }], source: 'boss' });
    h.click('run-reveal-next');
    expect(closed).not.toHaveBeenCalled();
    h.click('run-reveal-next');
    expect(closed).toHaveBeenCalledTimes(1);
    // Fim automático.
    vi.useFakeTimers();
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'staff_fire', rarity: 'uncommon' }], source: 'miniboss' });
    vi.advanceTimersByTime(REVEAL_AUTO_MS + 1);
    expect(closed).toHaveBeenCalledTimes(2);
    // Sair para o menu com a revelação aberta: sem aviso.
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'staff_fire', rarity: 'uncommon' }], source: 'miniboss' });
    expect(h.visible('run-reveal')).toBe(true);
    h.click('hud-pause');
    h.click('pause-quit');
    expect(h.ui.screen()).toBe('menu');
    expect(closed).toHaveBeenCalledTimes(2);
  });
});
