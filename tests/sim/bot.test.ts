import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { loadRealtimeDef } from '../../src/match/realtime';
import { buildMatch, chooseDraft, draftScore, formatReport, loadProfiles, PERFECT_SKILL, pickDraft, runOnce, runSeed, simulateStage, withOptions } from '../../scripts/sim/bot';
import { campaign, formatCampaign } from '../../scripts/sim/campaign';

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

  it('habilidade humana (T-146): preset medio, determinística e diferente da perfeita', () => {
    const sk = profiles.skillPresets['medio']!;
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
    const r = runOnce(data, cfg, 'forest_1', p, profiles.draftPriority, 1, profiles.skillPresets['medio']);
    expect(r.outcome).toBe('won');
    expect(r.timeSec).toBeGreaterThan(dur + 5);
    expect(r.lastShotSec).toBeGreaterThan(dur + 5);
    // Laço com timeout: sem folga, termina no limite em vez de rodar sem fim.
    const t = runOnce(data, cfg, 'forest_1', p, profiles.draftPriority, 1, profiles.skillPresets['medio'], 0);
    expect(t.outcome).toBe('timeout');
    expect(t.timeSec).toBeCloseTo(dur, 1);
  });

  it('bot forte (T-150): preset bom é o padrão, mais rápido que o medio; opções trocam preset e Draft', () => {
    const bom = profiles.skill;
    const med = profiles.skillPresets['medio']!;
    expect(profiles.skillName).toBe('bom');
    expect(bom).toEqual(profiles.skillPresets['bom']);
    expect(bom.reactionSec).toBeLessThan(med.reactionSec);
    expect(bom.aimErrorDeg).toBeLessThan(med.aimErrorDeg);
    expect(bom.powerVar).toBe(0);
    expect(profiles.draftMode).toBe('smart');
    const m = withOptions(profiles, { skill: 'medio', draft: 'priority' });
    expect(m.skill).toEqual(med);
    expect(m.draft).toEqual(profiles.draftPriority);
    expect(() => withOptions(profiles, { skill: 'xx' })).toThrow(/Preset/);
    expect(() => withOptions(profiles, { draft: 'xx' })).toThrow(/Draft/);
    const p = profiles.profiles['P0']!;
    const a = runOnce(data, cfg, 'training_1', p, profiles.draft, 7, bom);
    expect(runOnce(data, cfg, 'training_1', p, profiles.draft, 7, bom)).toEqual(a);
    expect(a.shots).toBeGreaterThan(runOnce(data, cfg, 'training_1', p, profiles.draftPriority, 7, med).shots);
  });

  it('Draft esperto (T-150): prefere área, evita repetir o inútil, sinergia e cura com HP baixo', () => {
    const sc = profiles.draftScoring;
    const st = (perks: Record<string, number>, hp = 30, maxHp = 30) => ({ perks, hp, maxHp });
    expect(chooseDraft(['bastion_heal', 'arcane_sight', 'supernova'], st({}), sc)).toBe('supernova');
    // a partir de maxUseful a runa repetível perde valor
    const max = sc.maxUseful['extra_orb']!;
    expect(draftScore('extra_orb', st({ extra_orb: max }), sc)).toBeLessThan(draftScore('arcane_sight', st({}), sc));
    expect(draftScore('extra_orb', st({ extra_orb: 1 }), sc)).toBeLessThan(draftScore('extra_orb', st({}), sc));
    // sinergia: Voltagem Crítica vale mais com runa de raio
    expect(draftScore('static_crit', st({ chain_lightning: 1 }), sc)).toBeGreaterThan(draftScore('static_crit', st({}), sc));
    // cura só ganha com a barreira baixa
    expect(chooseDraft(['bastion_heal', 'arcane_sight'], st({}, 5, 30), sc)).toBe('bastion_heal');
    expect(chooseDraft(['bastion_heal', 'arcane_sight'], st({}, 30, 30), sc)).toBe('arcane_sight');
    // lista = ordem fixa
    expect(chooseDraft(['ignite', 'extra_orb'], st({}), ['ignite'])).toBe('ignite');
  });

  it('campanha (T-149): determinística por seed e relatório no formato da T-141', () => {
    const a = campaign(3, profiles, { maxRuns: 3, data, cfg });
    expect(campaign(3, profiles, { maxRuns: 3, data, cfg })).toEqual(a);
    expect(a.runs).toBe(3);
    expect(a.log[0]!.sid).toBe('training_1');
    expect(campaign(3, withOptions(profiles, { buy: 'trail' }), { maxRuns: 1, data, cfg }).spentT).toBeGreaterThan(0);
    const t = formatCampaign([a]);
    expect(t).toContain('campanhas 1 fechou 0');
    expect(t).toContain('training_1');
  });
});

describe('T-157 — lógica única com o auto-play', () => {
  it('autoplay.json: skill = preset medio; jogo sorteia o Draft (decisão 132), simulador segue esperto', async () => {
    const { loadAutoplayDef } = await import('../../src/data/types');
    const def = loadAutoplayDef();
    expect(def.skill).toEqual(profiles.skillPresets['medio']);
    expect(def.draft).toBe('random');
    expect(profiles.draftMode).toBe('smart');
  });
});
