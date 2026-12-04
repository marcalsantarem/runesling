// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { stageHudName, stageIntroText } from '../../src/ui/strings';
import { setup } from './helpers';

describe('Fase no HUD e abertura "FASE N" (T-156, decisão 128)', () => {
  it('nome curto da fase e textos da abertura', () => {
    expect(stageHudName('forest_5')).toBe('Gosmas 5');
    expect(stageHudName('training_2')).toBe('Treino 2');
    expect(stageIntroText('forest_5')).toEqual({ title: 'FASE 5', sub: 'Campo das Gosmas' });
  });

  it('faixa do topo mostra a fase; run:intro abre a fita e some no run:introEnd e no reset', async () => {
    const h = await setup();
    h.click('menu-play');
    const id = h.profile.data().selectedStageId;
    expect(h.visible('hud-stage')).toBe(true);
    expect(h.q('hud-stage').textContent).toBe(stageHudName(id));

    expect(h.visible('hud-intro')).toBe(false);
    h.bus.emit('run:intro', { stageId: 'forest_10', boss: true, durationSec: 1.5 });
    const intro = h.q('hud-intro');
    expect(h.visible('hud-intro')).toBe(true);
    expect(intro.textContent).toBe('CHEFEFASE 10Campo das Gosmas');
    expect(intro.classList.contains('is-boss')).toBe(true);
    expect(intro.classList.contains('is-defeat')).toBe(false);
    h.bus.emit('run:introEnd', {});
    expect(h.visible('hud-intro')).toBe(false);

    h.bus.emit('run:intro', { stageId: 'forest_2', boss: false, durationSec: 1.5 });
    expect(intro.textContent).toBe('FASE 2Campo das Gosmas');
    expect(intro.classList.contains('is-defeat')).toBe(true);
    h.ui.destroy();
    expect(intro.hidden).toBe(true);
  });
});
