/** T-157 (BRF-148, decisão 129): auto-play no RunController (piloto de `autoplay.ts`). */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { loadAutoplayDef, loadGameData, type PerkId } from '../../src/data/types';
import { chooseDraft, pickTarget } from '../../src/match/autoplay';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';

const data = loadGameData();
const cfg = loadRealtimeDef();

function setup(opts: { stageId?: string; autoAllowed?: boolean; autoOn?: boolean } = {}) {
  const bus = new EventBus<GameEvents>();
  const auto: boolean[] = [];
  const picks: string[] = [];
  let drafts = 0;
  bus.on('run:auto', ({ on }) => auto.push(on));
  bus.on('run:autoPick', ({ perkId }) => picks.push(perkId));
  bus.on('draft:open', () => drafts++);
  const rc = new RunController({
    data,
    stageId: opts.stageId ?? 'training_1',
    rng: new Rng(7),
    bus,
    recordRun: async () => {},
    profile: null,
    realtime: cfg,
    autoAllowed: opts.autoAllowed ?? true,
    autoOn: opts.autoOn ?? true,
    autoRng: new Rng(11),
  });
  let shots = 0;
  const launch = rc.launch.bind(rc);
  rc.launch = (a, p) => {
    const ok = launch(a, p);
    if (ok) shots++;
    return ok;
  };
  return { bus, rc, auto, picks, drafts: () => drafts, shots: () => shots };
}

const run = (rc: RunController, frames: number): void => {
  for (let i = 0; i < frames && !rc.isEnded; i++) rc.frame();
};

describe('T-157 — auto-play', () => {
  it('autoplay.json: skill do preset medio', () => {
    expect(loadAutoplayDef().skill).toEqual({ aimErrorDeg: 10, reactionSec: 3, reactionJitterSec: 1, powerVar: 0.3 });
  });

  it('o piloto vence uma fase fácil sozinho (semente fixa), escolhendo o Draft sem abrir o modal', () => {
    const { rc, picks, drafts, shots } = setup();
    run(rc, 60 * 60 * 20);
    expect(rc.state.phase).toBe('won');
    expect(shots()).toBeGreaterThan(0);
    expect(picks.length).toBeGreaterThan(0);
    expect(drafts()).toBe(0);
    expect(rc.state.perkOrder).toEqual(picks);
  });

  it('Draft do jogo: sorteio uniforme entre as oferecidas (decisão 132)', () => {
    const opts = ['extra_orb', 'bastion_heal', 'supernova'] as PerkId[];
    const s = { perks: {}, hp: 10, maxHp: 10 };
    const rng = new Rng(3);
    const n: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) {
      const id = chooseDraft(opts, s, 'random', rng);
      n[id] = (n[id] ?? 0) + 1;
    }
    expect(Object.keys(n).sort()).toEqual([...opts].sort());
    for (const id of opts) expect(n[id]!).toBeGreaterThan(850);
    expect(loadAutoplayDef().draft).toBe('random');
  });

  it('só atira depois da abertura da fase', () => {
    const { rc, shots } = setup();
    while (rc.inIntro) rc.frame();
    expect(shots()).toBe(0);
  });

  it('toggle: run:auto no início e ao mudar; ignorado sem autoAllowed', () => {
    const a = setup({ autoOn: false });
    expect(a.auto).toEqual([false]);
    a.bus.emit('ui:toggleAuto', { on: true });
    a.bus.emit('ui:toggleAuto', { on: true });
    a.bus.emit('ui:toggleAuto', { on: false });
    expect(a.auto).toEqual([false, true, false]);
    expect(a.rc.autoOn).toBe(false);

    const b = setup({ autoAllowed: false, autoOn: true });
    expect(b.rc.autoOn).toBe(false);
    b.bus.emit('ui:toggleAuto', { on: true });
    expect(b.auto).toEqual([]);
    expect(b.rc.autoOn).toBe(false);
    run(b.rc, 60 * 30);
    expect(b.shots()).toBe(0);
  });

  it('AUTO desligado: não atira', () => {
    const { rc, shots } = setup({ autoOn: false });
    run(rc, 60 * 30);
    expect(shots()).toBe(0);
  });

  it('pausa segura o piloto (tiro e Draft)', () => {
    const { bus, rc, shots, picks } = setup();
    while (rc.inIntro) rc.frame();
    bus.emit('ui:pause', { paused: true });
    run(rc, 60 * 30);
    expect(shots()).toBe(0);
    expect(picks).toEqual([]);
    bus.emit('ui:pause', { paused: false });
    run(rc, 60 * 30);
    expect(shots()).toBeGreaterThan(0);
  });

  it('Draft já aberto: ligar o AUTO escolhe na hora', () => {
    const { bus, rc, picks, drafts } = setup({ autoOn: false });
    // Joga "à mão" (mira exata no alvo do piloto) até o primeiro Draft.
    const from = rc.match.arenaDef.launch;
    for (let guard = 60 * 600; rc.state.phase !== 'draft' && !rc.isEnded && guard > 0; guard--) {
      const t = rc.canFire() ? pickTarget(rc.state.enemies) : null;
      if (t) rc.launch(Math.atan2(t.y - from.y, t.x - from.x), 20);
      rc.frame();
    }
    expect(rc.state.phase).toBe('draft');
    expect(drafts()).toBe(1);
    const offered = [...rc.state.draftOptions];
    bus.emit('ui:toggleAuto', { on: true });
    expect(picks.length).toBe(1);
    expect(offered).toContain(picks[0]);
    expect(rc.state.phase).toBe('aim');
  });
});
