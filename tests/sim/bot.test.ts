import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { loadRealtimeDef } from '../../src/match/realtime';
import { buildMatch, formatReport, loadProfiles, PERFECT_SKILL, pickDraft, runOnce, runSeed, simulateStage } from '../../scripts/sim/bot';

const data = loadGameData();
const cfg = loadRealtimeDef();
const profiles = loadProfiles();

describe('Bot de balanceamento (T-139)', () => {
  it('perfis P0–P4 existem e montam a Match com talentos/itens', () => {
    expect(Object.keys(profiles.profiles)).toEqual(['P0', 'P1', 'P2', 'P3', 'P4']);
    const p0 = buildMatch(data, cfg, 'forest_1', profiles.profiles['P0']!, 1).state;
    const p3 = buildMatch(data, cfg, 'forest_1', profiles.profiles['P3']!, 1).state;
    const p4 = buildMatch(data, cfg, 'forest_1', profiles.profiles['P4']!, 1).state;
    expect(p3.atk).toBeGreaterThan(p0.atk);
    expect(p4.atk).toBeGreaterThan(p3.atk);
    expect(p4.maxHp).toBeGreaterThan(p3.maxHp);
    expect(p3.cooldownMult).toBeLessThan(1);
  });

  it('habilidade humana (T-146): padrão de profiles.json, determinística e diferente da perfeita', () => {
    const sk = profiles.skill;
    expect(sk.aimErrorDeg).toBeGreaterThan(0);
    expect(sk.reactionSec).toBeGreaterThan(0);
    expect(sk.powerVar).toBeGreaterThan(0);
    expect(loadProfiles({ profiles: { a: {} } }).skill).toEqual(PERFECT_SKILL);
    const own = loadProfiles({ skill: { aimErrorDeg: 5 }, profiles: { a: { skill: { reactionSec: 1 } } } });
    expect(own.profiles['a']!.skill).toEqual({ aimErrorDeg: 5, reactionSec: 1, reactionJitterSec: 0, powerVar: 0 });
    const p = profiles.profiles['P0']!;
    const h1 = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7, sk);
    expect(runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7, sk)).toEqual(h1);
    const perfect = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7);
    expect(h1.shots).toBeLessThan(perfect.shots); // mais lento: menos disparos (T-147: abates iguais, o bot não para mais de atirar)
  });

  it('mesma seed → mesmo resultado; seeds diferentes → partidas diferentes', () => {
    const p = profiles.profiles['P0']!;
    const a = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7);
    const b = runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7);
    expect(a).toEqual(b);
    expect(a.outcome).not.toBe('timeout');
    expect(runSeed(1, 0)).not.toBe(runSeed(1, 1));
    const s1 = simulateStage(data, cfg, 'training_1', profiles, 'P0', 3, 1);
    expect(simulateStage(data, cfg, 'training_1', profiles, 'P0', 3, 1)).toEqual(s1);
    expect(s1.runs).toBe(3);
    expect(formatReport([s1], { profile: 'P0', runs: 3, seed: 1 })).toContain('training_1');
  });

  it('Draft segue a prioridade fixa', () => {
    expect(pickDraft(['ignite', 'extra_orb'], ['extra_orb', 'ignite'])).toBe('extra_orb');
    expect(pickDraft(['ghost_ball'], ['extra_orb'])).toBe('ghost_ball');
  });

  it('erros claros para perfil e fase desconhecidos', () => {
    expect(() => simulateStage(data, cfg, 'training_1', profiles, 'x', 1, 1)).toThrow(/Perfil/);
    expect(() => simulateStage(data, cfg, 'nada', profiles, 'P0', 1, 1)).toThrow(/Fase/);
  });

  it('relógio do jogador (T-147): fase sem chefe com inimigo vivo após o limite → o bot continua atirando', () => {
    const p = profiles.profiles['P2']!;
    const dur = data.stages['forest_1']!.timing!.durationSec;
    const m = buildMatch(data, cfg, 'forest_1', p, 1);
    expect(m.state.realtime!.clock).toBe(0);
    // Reação de 3 s ± 1 s: com o relógio da Match (trava em durationSec, decisão 112) o disparo caía depois dele e nunca saía.
    const r = runOnce(data, cfg, 'forest_1', p, profiles.draftPriority, 1, profiles.skill);
    expect(r.outcome).toBe('won');
    expect(r.timeSec).toBeGreaterThan(dur + 5);
    expect(r.lastShotSec).toBeGreaterThan(dur + 5);
    // Laço com timeout: sem folga, termina no limite em vez de rodar sem fim.
    const t = runOnce(data, cfg, 'forest_1', p, profiles.draftPriority, 1, profiles.skill, 0);
    expect(t.outcome).toBe('timeout');
    expect(t.timeSec).toBeCloseTo(dur, 1);
  });
});
