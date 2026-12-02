// @vitest-environment happy-dom
// T-133 (decisão 114): "Próxima fase" no Fim de run e "Jogar de novo" repetindo a fase jogada.
import { afterEach, describe, expect, it } from 'vitest';
import { requestedRunStage } from '../../src/ui/runStage';
import { t } from '../../src/ui/strings';
import { ended, flush, setup, type Harness } from './helpers';

let h: Harness | undefined;
afterEach(() => {
  h?.ui.destroy();
  h = undefined;
});

async function menu(): Promise<Harness> {
  h = await setup();
  h.bus.emit('app:ready', {});
  return h;
}

async function win(x: Harness, stageId: string): Promise<void> {
  await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId });
  x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 0, items: [] }));
  await flush();
}

const starts = (x: Harness) => x.emitted.filter((e) => e.name === 'ui:startRun').length;

describe('Fim de run: Próxima fase (decisão 114)', () => {
  it('vitória que libera: "Próxima fase" acima de "Jogar de novo", que vira secundário', async () => {
    const x = await menu();
    x.click('menu-play');
    expect(requestedRunStage()).toBe('training_1');
    await win(x, 'training_1');
    expect(x.visible('end-next')).toBe(true);
    expect(x.q('end-next').textContent).toContain(t('end.next'));
    const actions = x.q('end-next').parentElement!;
    expect([...actions.children].map((n) => n.getAttribute('data-ui'))).toEqual(['end-next', 'end-again', 'end-menu']);
    expect(x.q('end-next').classList.contains('rs-btn-primary')).toBe(true);
    const again = x.q('end-again').classList;
    expect(again.contains('rs-btn-secondary') && !again.contains('rs-btn-primary') && !again.contains('rs-plate-lg')).toBe(true);
  });

  it('"Próxima fase" inicia a fase recém-liberada', async () => {
    const x = await menu();
    x.click('menu-play');
    await win(x, 'training_1');
    const n = starts(x);
    x.click('end-next');
    expect(starts(x)).toBe(n + 1);
    expect(requestedRunStage()).toBe('training_2');
    expect(x.visible('modal-end')).toBe(false);
  });

  it('"Jogar de novo" repete a fase jogada, mesmo com a seleção já na nova', async () => {
    const x = await menu();
    x.click('menu-play');
    await win(x, 'training_1');
    expect(x.profile.data().selectedStageId).toBe('training_2');
    x.click('end-again');
    expect(requestedRunStage()).toBe('training_1');
    expect(x.profile.data().selectedStageId).toBe('training_2');
    // Revencer a fase cuja próxima já estava liberada: sem "Próxima fase", "Jogar de novo" volta a principal.
    await win(x, 'training_1');
    expect(x.visible('end-next')).toBe(false);
    expect(x.q('end-again').classList.contains('rs-btn-primary')).toBe(true);
    x.click('end-again');
    expect(requestedRunStage()).toBe('training_1');
  });

  it('derrota: sem "Próxima fase"', async () => {
    const x = await menu();
    x.click('menu-play');
    await x.profile.recordRun({ wave: 2, won: false, goldEarned: 0, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 0, items: [] }));
    expect(x.visible('end-next')).toBe(false);
    expect(x.visible('end-again')).toBe(true);
  });

  it('Jogar do menu segue a seleção do mapa', async () => {
    const x = await menu();
    x.click('menu-play');
    await win(x, 'training_1');
    x.click('end-menu');
    await flush();
    x.click('menu-play');
    expect(requestedRunStage()).toBe('training_2');
  });
});
