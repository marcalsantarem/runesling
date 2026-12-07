// @vitest-environment happy-dom
// T-108: fases no mapa, dicas do Campo de treino, bônus da 1ª vitória e nome da fase no aviso do chefe.
import { afterEach, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { stageOrder } from '../../src/meta/stages';
import { stageBoss, TRAIL_GAP, TRAIL_STEP, trailLayout } from '../../src/ui/menu';
import { stageChapterTitle, stageFullName, stageShortName, t } from '../../src/ui/strings';
import { createTips, TIP_AIM_MAX_SEC, TIP_GAP_SEC, TIP_SHOW_SEC } from '../../src/ui/tips';
import { ended, flush, runState, setup, type Harness } from './helpers';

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

describe('nomes das fases (decisão 100)', () => {
  it('Capítulo 0 e Bosque em "Fase N"; Cripta pelo nome', () => {
    expect(stageShortName('forest_5')).toBe('Fase 5');
    expect(stageFullName('forest_5')).toBe('Campo das Gosmas — Fase 5');
    expect(stageShortName('training_2')).toBe('Fase 2');
    expect(stageFullName('training_3')).toBe('Campo de treino — Fase 3');
    expect(stageChapterTitle('training_1')).toBe('Capítulo 0 · Campo de treino');
    expect(stageFullName('crypt_obsidian')).toBe('Cripta Obsidiana');
    expect(stageChapterTitle('forest_3')).toBe('Capítulo I · Campo das Gosmas');
    expect(stageChapterTitle('crypt_obsidian')).toBe('Fase extra · Cripta Obsidiana');
    expect(t('hud.speed.2')).toBe('2×');
  });

  it('chefe só nas fases com chefe (decisão 95)', () => {
    const game = loadGameData();
    expect(stageBoss(game, 'forest_1')).toBeUndefined();
    expect(stageBoss(game, 'training_1')).toBeUndefined();
    expect(stageBoss(game, 'training_2')).toBeUndefined();
    expect(stageBoss(game, 'training_3')).toBe('boss_training_dummy');
    expect(stageBoss(game, 'crypt_obsidian')).toBe('boss_obsidian');
    for (const s of stageOrder(game)) expect(stageBoss(game, s.id) !== undefined).toBe(s.timing.bossAtSec !== null);
  });

  it('trilha: um ponto por fase, de baixo para cima, com cabeçalho do capítulo e da fase extra', () => {
    const order = stageOrder(loadGameData());
    const { points, height } = trailLayout(order);
    expect(points.map((p) => p.id)).toEqual(order.map((s) => s.id));
    for (let i = 1; i < points.length; i++) expect(points[i]!.y).toBeGreaterThan(points[i - 1]!.y);
    expect(height).toBeGreaterThan(points[points.length - 1]!.y);
    expect(points.slice(0, 4).map((p) => p.id)).toEqual(['training_1', 'training_2', 'training_3', 'forest_1']);
    expect(points[0]?.header).toBe('CAPÍTULO 0 · CAMPO DE TREINO');
    // O cabeçalho do 1º grupo (abaixo do 1º nó) cabe dentro da trilha.
    expect(points[0]!.y - (TRAIL_STEP + TRAIL_GAP) / 2).toBeGreaterThan(0);
    expect(points.find((p) => p.id === 'forest_1')?.header).toBe('CAPÍTULO I · CAMPO DAS GOSMAS');
    expect(points.find((p) => p.id === 'crypt_obsidian')?.header).toBe(t('stage.extraShort'));
    expect(points.filter((p) => p.header).length).toBe(4); // Treino, Gosmas, Mata, Extra (T-166)
  });
});

describe('mapa da tela inicial (decisão 97)', () => {
  it('save novo: Fase 1 do Campo de treino liberada e escolhida; o resto trancado', async () => {
    const x = await menu();
    const order = stageOrder(loadGameData());
    expect(x.q('menu-trail').querySelectorAll('.rs-stage-node')).toHaveLength(order.length);
    const tg = x.q<HTMLButtonElement>('stage-training_1');
    expect(tg.disabled).toBe(false);
    expect(tg.classList.contains('rs-node-cur')).toBe(true);
    expect(tg.getAttribute('aria-pressed')).toBe('true');
    expect(tg.getAttribute('aria-label')).toBe('Campo de treino — Fase 1: NOVA');
    expect(x.q<HTMLButtonElement>('stage-training_2').disabled).toBe(true);
    expect(x.q<HTMLButtonElement>('stage-training_3').getAttribute('aria-label')).toBe(
      'Campo de treino — Fase 3: TRANCADA. Chefe: Boneco-Mestre',
    );
    const f1 = x.q<HTMLButtonElement>('stage-forest_1');
    expect(f1.disabled).toBe(true);
    expect(f1.classList.contains('rs-node-lock')).toBe(true);
    expect(f1.getAttribute('aria-label')).toBe('Campo das Gosmas — Fase 1: TRANCADA');
    expect(x.q('menu-chapter').textContent).toBe('Capítulo 0 · Campo de treino');
    expect(x.q('menu-stage').textContent).toBe('Fase 1');
  });

  it('vencer libera a próxima; tocar seleciona; Jogar começa a fase escolhida', async () => {
    const x = await menu();
    for (const id of ['training_1', 'training_2', 'training_3']) await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: id });
    await flush();
    const tg = x.q<HTMLButtonElement>('stage-training_3');
    expect(tg.classList.contains('is-won')).toBe(true);
    expect(tg.getAttribute('aria-label')).toContain('VENCIDA');
    const f1 = x.q<HTMLButtonElement>('stage-forest_1');
    expect(f1.disabled).toBe(false);
    f1.click();
    await flush();
    expect(x.profile.data().selectedStageId).toBe('forest_1');
    expect(f1.classList.contains('rs-node-cur')).toBe(true);
    expect(x.q('menu-chapter').textContent).toBe('Capítulo I · Campo das Gosmas');
    expect(x.q('menu-stage').textContent).toBe('Fase 1');
    // Trancada não muda a escolha.
    x.q<HTMLButtonElement>('stage-forest_2').click();
    await flush();
    expect(x.profile.data().selectedStageId).toBe('forest_1');
    x.click('menu-play');
    expect(x.emitted.slice(-1)).toEqual([{ name: 'ui:startRun', payload: {} }]);
    // Fase vencida antes: sem dicas.
    expect(x.visible('hud-tip')).toBe(false);
  });
});

describe('dicas da Fase 1 do Campo de treino (decisões 93 e 106)', () => {
  it('1ª vez: mirar até o 1º disparo, depois recarga, XP/Draft e chefe; somem sozinhas', async () => {
    const x = await menu();
    x.click('menu-play');
    expect(x.visible('hud-tip')).toBe(true);
    expect(x.q('hud-tip').textContent).toContain(t('tips.aim'));
    // A dica não captura toque (CSS) e não pausa o jogo (nenhum ui:pause).
    expect(x.emitted.some((e) => e.name === 'ui:pause')).toBe(false);
    x.bus.emit('run:state', runState({ clock: 1, phase: 'flight' }));
    expect(x.visible('hud-tip')).toBe(false);
    x.bus.emit('run:state', runState({ clock: 1 + TIP_GAP_SEC }));
    expect(x.q('hud-tip').textContent).toContain(t('tips.reload'));
    x.bus.emit('run:state', runState({ clock: 1 + TIP_GAP_SEC + TIP_SHOW_SEC }));
    expect(x.visible('hud-tip')).toBe(false);
    x.bus.emit('run:state', runState({ clock: 1 + 2 * TIP_GAP_SEC + TIP_SHOW_SEC }));
    expect(x.q('hud-tip').textContent).toContain(t('tips.xp'));
    x.bus.emit('draft:open', { choices: ['ignite', 'supernova', 'molten_core'] });
    expect(x.visible('hud-tip')).toBe(false);
    x.bus.emit('run:banner', { text: 'CHEFE FINAL: BONECO-MESTRE' });
    x.bus.emit('run:state', runState({ clock: 60 }));
    expect(x.q('hud-tip').textContent).toContain(t('tips.boss'));
    x.bus.emit('run:state', runState({ clock: 60 + TIP_SHOW_SEC }));
    expect(x.visible('hud-tip')).toBe(false);
  });

  it('Fase 1 já vencida: sem dicas, nem nela nem na Fase 2', async () => {
    const x = await menu();
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    await x.profile.selectStage('training_1');
    x.click('menu-play');
    expect(x.visible('hud-tip')).toBe(false);
    x.click('hud-pause');
    x.click('pause-quit');
    await x.profile.selectStage('training_2');
    x.click('menu-play');
    expect(x.visible('hud-tip')).toBe(false);
  });

  it('sem disparo, a dica de mirar some no tempo limite', () => {
    const tips = createTips(() => 0);
    tips.start(true);
    expect(tips.step).toBe('aim');
    tips.update(runState({ clock: TIP_AIM_MAX_SEC }));
    expect(tips.step).toBeNull();
    tips.stop();
  });
});

describe('seleção após vitória (decisão 111)', () => {
  it('vencer e liberar a próxima: a seleção pula para ela e o mapa já mostra', async () => {
    const x = await menu();
    x.click('menu-play');
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 0, items: [] }));
    await flush();
    expect(x.profile.data().selectedStageId).toBe('training_2');
    x.click('end-menu');
    await flush();
    expect(x.q('stage-training_2').classList.contains('rs-node-cur')).toBe(true);
    expect(x.q('menu-stage').textContent).toBe('Fase 2');
  });

  it('revencer fase antiga ou perder não muda a seleção', async () => {
    const x = await menu();
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    await x.profile.selectStage('training_1');
    x.click('menu-play');
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 0, items: [] }));
    await flush();
    expect(x.profile.data().selectedStageId).toBe('training_1');
    x.click('end-again');
    await x.profile.recordRun({ wave: 2, won: false, goldEarned: 0, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 0, items: [] }));
    await flush();
    expect(x.profile.data().selectedStageId).toBe('training_1');
  });
});

describe('fim de run e aviso do chefe com a fase', () => {
  it('vitória no Campo: título da fase e ouro ganho com o bônus da 1ª vitória, sem linhas extras (T-117)', async () => {
    const x = await menu();
    x.click('menu-play');
    x.bus.emit('run:state', runState({ clock: 100, totalWaves: 7 }));
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 12, stageId: 'training_1' });
    const gold = loadGameData().stages.training_1!.firstWinGold;
    x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 12, items: [], timeSec: 100, bossDefeated: true }));
    expect(x.q('end-title').textContent).toBe('FASE VENCIDA');
    expect(x.q('end-gold').textContent).toBe(`+${12 + gold}`);
    expect(x.root.querySelector('[data-ui="end-unlock"], [data-ui="end-tags"]')).toBeNull();
    expect(x.q('modal-end').textContent).not.toMatch(/banco|1ª vitória|Fase liberada/);
    // Repetir a fase: sem bônus.
    x.click('end-again');
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 5, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: true, wave: 7, goldEarned: 5, items: [] }));
    expect(x.q('end-gold').textContent).toBe('+5');
  });

  it('derrota: ouro sem bônus da fase', async () => {
    const x = await menu();
    x.click('menu-play');
    await x.profile.recordRun({ wave: 2, won: false, goldEarned: 1, stageId: 'training_1' });
    x.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 1, items: [] }));
    expect(x.q('end-title').textContent).toBe('BARREIRA ROMPIDA');
    expect(x.q('end-gold').textContent).toBe('+1');
  });

  it('aviso do chefe mostra o nome da fase; banner comum não', async () => {
    const x = await menu();
    await x.profile.recordRun({ wave: 7, won: true, goldEarned: 0, stageId: 'training_1' });
    x.click('menu-play');
    x.bus.emit('run:banner', { text: 'CHEFE FINAL: BONECO-MESTRE' });
    expect(x.visible('hud-banner-stage')).toBe(true);
    expect(x.q('hud-banner-stage').textContent).toBe('Campo de treino — Fase 1');
    x.bus.emit('run:banner', { text: 'ONDA 3/7' });
    expect(x.visible('hud-banner-stage')).toBe(false);
  });
});
