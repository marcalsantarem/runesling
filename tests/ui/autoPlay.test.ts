// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { PlayerProfile, PROFILE_SAVE_VERSION } from '../../src/meta/profile';
import { MemoryStorage, setup, type Harness } from './helpers';

/** Auto-play (T-158, decisão 129): botão AUTO, estado lembrado, arrasto desliga, aviso da runa escolhida. */
describe('Auto-play — botão AUTO (T-158)', () => {
  let h: Harness | null = null;
  afterEach(() => {
    h?.ui.destroy();
    h = null;
  });

  const toggles = (x: Harness): unknown[] => {
    const out: unknown[] = [];
    x.bus.on('ui:toggleAuto', (p) => out.push(p));
    return out;
  };

  it('fase não vencida: AUTO escondido; vencida: aparece apagado e o toque emite ui:toggleAuto', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    expect(h.visible('hud-auto')).toBe(false);
    h.click('hud-pause');
    h.click('pause-quit');
    await h.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    await h.profile.selectStage('training_1');
    const sent = toggles(h);
    h.click('menu-play');
    expect(h.visible('hud-auto')).toBe(true);
    expect(h.q('hud-auto').classList.contains('is-on')).toBe(false);
    h.click('hud-auto');
    expect(sent).toEqual([{ on: true }]);
    h.bus.emit('run:auto', { on: true });
    expect(h.q('hud-auto').classList.contains('is-on')).toBe(true);
    expect(h.q('hud-auto').getAttribute('aria-pressed')).toBe('true');
    await Promise.resolve();
    expect(h.profile.data().settings.autoPlay).toBe(true);
  });

  it('estado lembrado: nova partida em fase vencida começa acesa; arrastar na arena desliga antes do tiro', async () => {
    h = await setup();
    await h.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    await h.profile.selectStage('training_1');
    await h.profile.updateSettings({ autoPlay: true });
    h.bus.emit('app:ready', {});
    const sent = toggles(h);
    h.click('menu-play');
    expect(h.q('hud-auto').classList.contains('is-on')).toBe(true);
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(sent).toEqual([{ on: false }]);
    expect(h.q('hud-auto').classList.contains('is-on')).toBe(false);
    // Desligado: novo arrasto não emite de novo.
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(sent).toHaveLength(1);
  });

  it('run:autoPick mostra aviso curto com o nome da runa', async () => {
    h = await setup();
    await h.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    await h.profile.selectStage('training_1');
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:autoPick', { perkId: 'ignite' });
    expect(h.visible('hud-tip')).toBe(true);
    expect(h.q('hud-tip').textContent).toMatch(/Runa escolhida: /);
    expect(h.q('hud-tip').hasAttribute('data-notice')).toBe(true);
  });

  it('save antigo sem o campo carrega com AUTO desligado; valor inválido é ignorado', async () => {
    const storage = new MemoryStorage();
    storage.items.set('test.auto', { version: PROFILE_SAVE_VERSION, savedAt: 0, data: { settings: { runSpeed: 2 } } });
    const p = await PlayerProfile.load({ storage, key: 'test.auto' });
    expect(p.data().settings.autoPlay ?? false).toBe(false);
    await p.updateSettings({ autoPlay: 'sim' as never });
    expect(p.data().settings.autoPlay ?? false).toBe(false);
    await p.updateSettings({ autoPlay: true });
    expect((await PlayerProfile.load({ storage, key: 'test.auto' })).data().settings.autoPlay).toBe(true);
  });
});
