import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { LEGACY_STAGE_ID, loadGameData } from '../../src/data/types';
import type { RunResult } from '../../src/meta/profile';
import { hpBase } from '../../src/meta/formulas';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef, spawnInterval, stageClock } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';
import { addEnemy, stageEnemyHp } from '../../src/match/RunState';
import { battleStageId } from '../../src/scenes/matchMode';

const data = loadGameData();
const cfg = loadRealtimeDef();
const M1 = data.rules.speed.multipliers[0]!;
const FPS = 60;

function match(stageId: string, seed = 5): Match {
  const m = new Match(data, stageId, new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  return m;
}

/** Um frame de 1/60 s de jogo (escolhe a 1ª runa no Draft). */
function frame(m: Match): void {
  if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
  m.step(M1);
}

/** Pula o relógio para `t` (sem gerar os nascimentos perdidos: o diretor só gera até o instante atual). */
function jumpTo(m: Match, t: number): void {
  m.state.realtime!.clock = t;
}

/** Mata todos os vivos (mortes resolvidas como em combate: splits geram filhos). */
function killAll(m: Match): void {
  for (const en of [...m.state.enemies]) if (en.hp > 0 && !en.dead) m.combat.applyDamage(en, 1e9, 'orb');
  m.combat.processDeaths();
}

describe('Fases M10 — tempo real (T-107)', () => {
  it('fase sem chefe (Bosque 1): vence ao limpar a arena após o tempo, sem chefe e sem bossDefeated', () => {
    const st = data.stages.forest_1!;
    expect(st.timing.bossAtSec).toBeNull();
    const m = match('forest_1');
    jumpTo(m, st.timing.durationSec - 0.5);
    for (let i = 0; i < FPS && !m.timeUp; i++) frame(m);
    expect(m.timeUp).toBe(true);
    for (let i = 0; i < 20 && m.state.phase !== 'won'; i++) {
      killAll(m);
      frame(m);
    }
    expect(m.state.phase).toBe('won');
    expect(m.state.realtime!.bossSpawned).toBe(false);
    expect(m.state.enemies.some((e) => e.def.isBoss)).toBe(false);
    expect(m.bossDefeated).toBe(false);
  });

  it('antes do fim do tempo, fase sem chefe segue mesmo sem inimigos vivos', () => {
    const m = match('forest_1');
    jumpTo(m, 30);
    frame(m);
    killAll(m);
    frame(m);
    expect(m.state.phase === 'aim' || m.state.phase === 'draft').toBe(true);
  });

  it('chefe no fim (Campo de treino): Boneco-Mestre entra em bossAtSec e a vitória exige vencê-lo', () => {
    // Fase do Capítulo 0 com chefe no fim (decisão 106: `training_1..3`).
    const id = ['training_1', 'training_2', 'training_3'].find((k) => data.stages[k]?.timing.bossAtSec != null)!;
    const st = data.stages[id]!;
    const m = match(id);
    jumpTo(m, st.timing.bossAtSec! - 0.01);
    frame(m);
    frame(m);
    expect(m.takeArrival()).toBe('boss');
    expect(m.arrivalEnemy('boss')).toBe('boss_training_dummy');
    for (let i = 0; i < FPS; i++) frame(m);
    expect(m.state.phase).not.toBe('won');
    for (let i = 0; i < 20 && m.state.phase !== 'won'; i++) {
      killAll(m);
      frame(m);
    }
    expect(m.state.phase).toBe('won');
    expect(m.bossDefeated).toBe(true);
  });

  it('Rei Gosma (Bosque 10): splits + chefe; a run só fecha quando ele e os filhos morrem', () => {
    const st = data.stages.forest_10!;
    const m = match('forest_10');
    jumpTo(m, st.timing.bossAtSec! - 0.01);
    frame(m);
    frame(m);
    expect(m.arrivalEnemy('boss')).toBe('miniboss_slime');
    const king = m.state.enemies.find((e) => e.typeId === 'miniboss_slime')!;
    // Mata só o rei (e o resto, menos os filhos que ele vai gerar).
    for (const en of m.state.enemies) if (en !== king) m.combat.applyDamage(en, 1e9, 'orb');
    m.combat.processDeaths();
    m.combat.applyDamage(king, 1e9, 'orb');
    m.combat.processDeaths();
    const kids = m.state.enemies.filter((e) => e.hp > 0 && !e.dead);
    expect(kids.length).toBeGreaterThanOrEqual(2);
    expect(kids.some((e) => e.typeId === 'slime_big')).toBe(true);
    frame(m);
    expect(m.state.phase).not.toBe('won');
    // Gosmas Grandes viram Gosmas: ainda não acabou.
    for (const en of m.state.enemies.filter((e) => e.typeId === 'slime_big')) m.combat.applyDamage(en, 1e9, 'orb');
    m.combat.processDeaths();
    expect(m.state.enemies.some((e) => e.typeId === 'slime' && e.hp > 0)).toBe(true);
    frame(m);
    expect(m.state.phase).not.toBe('won');
    for (let i = 0; i < 10 && m.state.phase !== 'won'; i++) {
      killAll(m);
      frame(m);
    }
    expect(m.state.phase).toBe('won');
    expect(m.bossDefeated).toBe(true);
  });

  it('hpMult da fase vale para inimigos, filhos e invocações; Cripta = ×13,7 (T-140)', () => {
    const st = data.stages.forest_8!;
    const mult = st.hpMult!;
    expect(mult).toBe(13);
    const m = match('forest_8');
    expect(m.state.hpMult).toBe(mult);
    const w = 5;
    const en = addEnemy(m.state, data, 'slime_big', 100, 100, w);
    const expected = Math.max(data.rules.hpFormula.minHp, Math.round(hpBase(w, data) * data.enemies.slime_big!.hpMult * mult));
    expect(en.hp).toBe(expected);
    expect(stageEnemyHp('slime_big', w, data, mult)).toBe(expected);
    const crypt = match(LEGACY_STAGE_ID);
    expect(crypt.state.hpMult).toBe(13.7);
    expect(addEnemy(crypt.state, data, 'goblin', 100, 100, w).hp).toBe(stageEnemyHp('goblin', w, data, 13.7));
  });

  it('spawn da fase: primeiro nascimento e intervalos pelo `spawn` da fase', () => {
    const st = data.stages.forest_1!;
    const ck = stageClock(cfg, st);
    expect(ck.spawn).toEqual(st.spawn);
    const sec = 20;
    let expected = 0;
    for (let t = ck.spawn.firstSpawnSec; t <= sec - 1 / FPS; t += spawnInterval(cfg, t, ck.spawn)) expected++;
    const m = match('forest_1');
    let born = 0;
    let lastId = m.state.nextEnemyId;
    for (let i = 0; i < sec * FPS; i++) {
      frame(m);
      born += m.state.nextEnemyId - lastId;
      lastId = m.state.nextEnemyId;
    }
    expect(Math.abs(born - expected)).toBeLessThanOrEqual(1);
    for (const en of m.state.enemies) expect(en.typeId).toBe('slime');
  });

  it('stageClock sem timing (alias antigo) usa realtime.json', () => {
    const ck = stageClock(cfg, data.chapters.chapter_1!);
    expect(ck).toEqual({ durationSec: cfg.durationSec, minibossAtSec: cfg.minibossAtSec, bossAtSec: cfg.bossAtSec, spawn: cfg.spawn });
  });
});

describe('Fases M10 — RunController e cena', () => {
  function rc(stageId: string, realtime: boolean, records: RunResult[]): RunController {
    return new RunController({
      data,
      stageId,
      rng: new Rng(4),
      bus: new EventBus<GameEvents>(),
      recordRun: async (r) => {
        records.push(r);
      },
      profile: null,
      ...(realtime ? { realtime: cfg } : {}),
    });
  }

  it('tempo real: RunResult leva o stageId; vitória por tempo não conta como chefe', async () => {
    const records: RunResult[] = [];
    const run = rc('forest_1', true, records);
    run.state.hp = run.state.maxHp = 1e9;
    run.state.realtime!.clock = data.stages.forest_1!.timing.durationSec - 0.2;
    for (let i = 0; i < 2 * FPS && !run.isEnded; i++) {
      if (run.state.phase === 'draft') run.match.pickPerk(run.state.draftOptions[0]!);
      if (run.match.timeUp) killAll(run.match);
      run.frame();
    }
    await run.ended;
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ stageId: 'forest_1', won: true, bossDefeated: false });
  });

  it('modo por ondas: Cripta antiga, sem stageId no resultado', async () => {
    const records: RunResult[] = [];
    const run = rc(LEGACY_STAGE_ID, false, records);
    expect(run.launch(-Math.PI / 2, 10)).toBe(true);
    run.state.hp = 0;
    run.recall();
    await run.ended;
    expect(records).toHaveLength(1);
    expect(records[0]!.stageId).toBeUndefined();
  });

  it('battleStageId: fase do perfil; ondas, sem perfil ou id inválido → Cripta', () => {
    expect(battleStageId(data, 'realtime', 'forest_1')).toBe('forest_1');
    expect(battleStageId(data, 'realtime', 'training_1')).toBe('training_1');
    expect(battleStageId(data, 'waves', 'forest_1')).toBe(LEGACY_STAGE_ID);
    expect(battleStageId(data, 'realtime', undefined)).toBe(LEGACY_STAGE_ID);
    expect(battleStageId(data, 'realtime', 'nao_existe')).toBe(LEGACY_STAGE_ID);
  });
});
