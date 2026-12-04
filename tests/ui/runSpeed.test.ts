// @vitest-environment happy-dom
// T-160 (decisão 131): velocidades 2× e 4× liberadas pelo save; botão travado em 1×; aviso no Fim de run.
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { PlayerProfile } from '../../src/meta/profile';
import type { StagesProgress } from '../../src/meta/stages';
import { clampSpeed, stageChapterId, stageMaxSpeed } from '../../src/ui/runSpeed';
import { t } from '../../src/ui/strings';
import { ended, flush, MemoryStorage, runState, setup, type Harness } from './helpers';

const game = loadGameData();
const W = { unlocked: true, won: true, firstWinPaid: true };
const won = (...ids: string[]): StagesProgress => Object.fromEntries(ids.map((id) => [id, W]));
const forest = Array.from({ length: 10 }, (_, i) => `forest_${i + 1}`);

describe('stageMaxSpeed (decisão 131)', () => {
  it('1× nunca vencida; 2× vencida; 4× com o capítulo concluído', () => {
    expect(stageMaxSpeed('training_1', {}, game)).toBe(1);
    expect(stageMaxSpeed('training_1', won('training_1'), game)).toBe(2);
    expect(stageMaxSpeed('training_2', won('training_1'), game)).toBe(1);
    // Cap. 0 concluído = fase 3 vencida.
    expect(stageMaxSpeed('training_1', won('training_1', 'training_2', 'training_3'), game)).toBe(4);
    expect(stageMaxSpeed('forest_1', won('forest_1'), game)).toBe(2);
    expect(stageMaxSpeed('forest_9', won(...forest.slice(0, 9)), game)).toBe(2);
    expect(stageMaxSpeed('forest_1', won(...forest), game)).toBe(4);
    expect(stageMaxSpeed('forest_10', won(...forest), game)).toBe(4);
    expect(stageMaxSpeed('nope', won('nope'), game)).toBe(1);
  });

  it('Cripta (extra) segue o capítulo que a libera (Cap. 1)', () => {
    expect(stageChapterId('crypt_obsidian', game)).toBe('forest');
    expect(stageMaxSpeed('crypt_obsidian', won(...forest), game)).toBe(1);
    expect(stageMaxSpeed('crypt_obsidian', won(...forest, 'crypt_obsidian'), game)).toBe(4);
  });

  it('clampSpeed: valor inválido → 1×; acima do teto → teto', () => {
    expect(clampSpeed(4, 4)).toBe(4);
    expect(clampSpeed(4, 2)).toBe(2);
    expect(clampSpeed(2, 1)).toBe(1);
    expect(clampSpeed(3, 4)).toBe(1);
    expect(clampSpeed(undefined, 4)).toBe(1);
  });
});

describe('perfil: 4× fica salvo', () => {
  it('runSpeed 4 sobrevive a recarregar', async () => {
    const storage = new MemoryStorage();
    const p = await PlayerProfile.load({ storage, key: 'k' });
    await p.updateSettings({ runSpeed: 4 });
    const q = await PlayerProfile.load({ storage, key: 'k' });
    expect(q.data().settings.runSpeed).toBe(4);
  });
});

describe('HUD e Fim de run (T-160)', () => {
  let h: Harness | undefined;
  afterEach(() => {
    h?.ui.destroy();
    h = undefined;
  });
  const toggles = (x: Harness) => x.emitted.filter((e) => e.name === 'ui:toggleSpeed').length;

  async function start(stageIds: string[], select: string, runSpeed?: 1 | 2 | 4): Promise<Harness> {
    const x = await setup();
    for (const id of stageIds) await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: id });
    await x.profile.selectStage(select);
    if (runSpeed) await x.profile.updateSettings({ runSpeed });
    x.bus.emit('app:ready', {});
    x.click('menu-play');
    h = x;
    return x;
  }

  async function win(x: Harness, stageId: string): Promise<void> {
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId });
    x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 0, items: [] }));
    await flush();
  }

  it('fase nunca vencida: 1× travado, aparência desligada; toque não emite e mostra a dica', async () => {
    // training_2: fora das dicas do tutorial (que têm prioridade no balão em training_1).
    const x = await start(['training_1'], 'training_2', 2);
    const btn = x.q('hud-speed');
    expect(btn.textContent).toBe('1×');
    expect(btn.classList.contains('is-locked')).toBe(true);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    x.click('hud-speed');
    expect(toggles(x)).toBe(0);
    expect(x.q('hud-tip').textContent).toBe(t('tips.label') + t('hud.speedLocked'));
  });

  it('fase vencida: botão livre e velocidade salva limitada ao teto (4× salvo → 2×)', async () => {
    const x = await start(['training_1'], 'training_1', 4);
    const btn = x.q('hud-speed');
    expect(btn.textContent).toBe('2×');
    expect(btn.classList.contains('is-locked')).toBe(false);
    x.click('hud-speed');
    expect(toggles(x)).toBe(1);
    x.bus.emit('run:state', runState({ speed: 1 }));
    expect(btn.textContent).toBe('1×');
  });

  it('capítulo concluído: 4× salvo vale', async () => {
    const x = await start(['training_1', 'training_2', 'training_3'], 'training_1', 4);
    expect(x.q('hud-speed').textContent).toBe('4×');
  });

  it('1ª vitória: "Velocidade 2× desbloqueada!" com "Próxima fase"; revencer não repete', async () => {
    const x = await start([], 'training_1');
    await win(x, 'training_1');
    expect(x.visible('end-speed')).toBe(true);
    expect(x.q('end-speed').textContent).toBe(t('end.speed2'));
    expect(x.visible('end-next')).toBe(true);
    x.click('end-again');
    await win(x, 'training_1');
    expect(x.visible('end-speed')).toBe(false);
  });

  it('vitória que conclui o capítulo: "Velocidade 4× desbloqueada!"', async () => {
    const x = await start(['training_1', 'training_2'], 'training_3');
    await win(x, 'training_3');
    expect(x.q('end-speed').textContent).toBe(t('end.speed4'));
    expect(x.visible('end-speed')).toBe(true);
  });

  it('derrota: sem aviso de velocidade', async () => {
    const x = await start([], 'training_1');
    await x.profile.recordRun({ wave: 2, won: false, goldEarned: 0, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 0, items: [] }));
    expect(x.visible('end-speed')).toBe(false);
  });
});
