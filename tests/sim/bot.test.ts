import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { loadRealtimeDef } from '../../src/match/realtime';
import { buildMatch, formatReport, loadProfiles, pickDraft, runOnce, runSeed, simulateStage } from '../../scripts/sim/bot';

const data = loadGameData();
const cfg = loadRealtimeDef();
const profiles = loadProfiles();

describe('Bot de balanceamento (T-139)', () => {
  it('perfis provisórios existem e montam a Match com talentos/itens', () => {
    for (const id of ['novo', 'pos_cap0', 'meio_cap1', 'fim_cap1']) expect(profiles.profiles[id]).toBeDefined();
    const novo = buildMatch(data, cfg, 'forest_1', profiles.profiles['novo']!, 1).state;
    const fim = buildMatch(data, cfg, 'forest_1', profiles.profiles['fim_cap1']!, 1).state;
    expect(fim.atk).toBeGreaterThan(novo.atk);
    expect(fim.maxHp).toBeGreaterThan(novo.maxHp);
    expect(fim.cooldownMult).toBeLessThan(1);
    expect(fim.perkOrder.length).toBeGreaterThan(0); // runa do Épico
  });

  it('mesma seed → mesmo resultado; seeds diferentes → partidas diferentes', () => {
    const p = profiles.profiles['novo']!;
    const a = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7);
    const b = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7);
    expect(a).toEqual(b);
    expect(a.outcome).not.toBe('timeout');
    expect(runSeed(1, 0)).not.toBe(runSeed(1, 1));
    const s1 = simulateStage(data, cfg, 'training_1', profiles, 'novo', 3, 1);
    expect(simulateStage(data, cfg, 'training_1', profiles, 'novo', 3, 1)).toEqual(s1);
    expect(s1.runs).toBe(3);
    expect(formatReport([s1], { profile: 'novo', runs: 3, seed: 1 })).toContain('training_1');
  });

  it('Draft segue a prioridade fixa', () => {
    expect(pickDraft(['ignite', 'extra_orb'], ['extra_orb', 'ignite'])).toBe('extra_orb');
    expect(pickDraft(['ghost_ball'], ['extra_orb'])).toBe('ghost_ball');
  });

  it('erros claros para perfil e fase desconhecidos', () => {
    expect(() => simulateStage(data, cfg, 'training_1', profiles, 'x', 1, 1)).toThrow(/Perfil/);
    expect(() => simulateStage(data, cfg, 'nada', profiles, 'novo', 1, 1)).toThrow(/Fase/);
  });
});
