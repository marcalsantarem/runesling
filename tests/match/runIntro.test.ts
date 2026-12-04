/** T-155 (BRF-146, decisão 128): abertura da fase no tempo real segura relógio, nascimentos, tiro, recarga e XP. */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { loadGameData } from '../../src/data/types';
import { introSec, loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';

const data = loadGameData();
const cfg = loadRealtimeDef();
const FPS = 60;

function setup(stageId = 'crypt_obsidian') {
  const bus = new EventBus<GameEvents>();
  const intros: GameEvents['run:intro'][] = [];
  let ends = 0;
  bus.on('run:intro', (e) => intros.push(e));
  bus.on('run:introEnd', () => ends++);
  const rc = new RunController({ data, stageId, rng: new Rng(7), bus, recordRun: async () => {}, profile: null, realtime: cfg });
  return { bus, rc, intros, ends: () => ends };
}

describe('T-155 — abertura da fase', () => {
  it('introSec vem do realtime.json (1,5 s)', () => {
    expect(introSec(cfg)).toBe(1.5);
  });

  it('relógio, recarga, XP e tiro parados durante a abertura; eventos emitidos uma vez', () => {
    const { rc, intros, ends } = setup();
    expect(intros).toEqual([{ stageId: 'crypt_obsidian', boss: true, durationSec: 1.5 }]);
    expect(rc.inIntro).toBe(true);
    const frames = Math.round(introSec(cfg) * FPS);
    for (let i = 0; i < frames - 1; i++) {
      expect(rc.canFire()).toBe(false);
      expect(rc.launch(-Math.PI / 2, 10)).toBe(false);
      rc.frame();
      expect(rc.state.realtime!.clock).toBe(0);
    }
    expect(rc.state.enemies.length).toBe(0);
    expect(rc.state.realtime!.xp).toBe(0);
    expect(ends()).toBe(0);
    rc.frame();
    expect(ends()).toBe(1);
    expect(rc.inIntro).toBe(false);
    expect(rc.state.realtime!.clock).toBe(0);
    expect(rc.canFire()).toBe(true);
    for (let i = 0; i < 120; i++) rc.frame();
    expect(intros.length).toBe(1);
    expect(ends()).toBe(1);
    rc.dispose();
  });

  it('1º monstro nasce em firstSpawnSec depois do fim da abertura', () => {
    const { rc } = setup();
    const introFrames = Math.round(introSec(cfg) * FPS);
    for (let i = 0; i < introFrames; i++) rc.frame();
    const firstFrames = Math.round(cfg.spawn.firstSpawnSec * FPS);
    for (let i = 0; i < firstFrames - 1; i++) rc.frame();
    expect(rc.state.enemies.length).toBe(0);
    rc.frame();
    expect(rc.state.enemies.length).toBe(1);
    rc.dispose();
  });

  it('pausa do jogo também pausa a abertura', () => {
    const { bus, rc, ends } = setup();
    bus.emit('ui:pause', { paused: true });
    for (let i = 0; i < 300; i++) rc.frame();
    expect(rc.inIntro).toBe(true);
    expect(ends()).toBe(0);
    bus.emit('ui:pause', { paused: false });
    for (let i = 0; i < Math.round(introSec(cfg) * FPS); i++) rc.frame();
    expect(ends()).toBe(1);
    rc.dispose();
  });

  it('fase sem mini-chefe nem chefe: boss = false; modo por ondas: sem abertura', () => {
    const noBoss = Object.entries(data.stages).find(([, st]) => st.timing?.bossAtSec === null && st.timing?.minibossAtSec === null);
    if (noBoss) expect(setup(noBoss[0]).intros[0]!.boss).toBe(false);
    const bus = new EventBus<GameEvents>();
    let n = 0;
    bus.on('run:intro', () => n++);
    const rc = new RunController({ data, stageId: 'crypt_obsidian', rng: new Rng(1), bus, recordRun: async () => {}, profile: null });
    expect(n).toBe(0);
    expect(rc.canAim()).toBe(true);
    rc.dispose();
  });
});
