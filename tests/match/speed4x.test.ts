/** T-159 (BRF-150, decisões 130/131): velocidade 4× e teto `maxSpeed`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents, RunSpeed } from '../../src/core/events';
import { loadGameData } from '../../src/data/types';
import { introSec, loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { clampRunSpeed, RunController, type SpeedProfile } from '../../src/match/RunController';

const data = loadGameData();
const cfg = loadRealtimeDef();

function fakeProfile(runSpeed: unknown): SpeedProfile & { saved: unknown[] } {
  const saved: unknown[] = [];
  return {
    saved,
    data: () => ({ settings: { runSpeed } }) as unknown as ReturnType<SpeedProfile['data']>,
    updateSettings: async (p) => {
      saved.push(p.runSpeed);
    },
  };
}

function make(opts: { maxSpeed?: RunSpeed; profile?: SpeedProfile | null; realtime?: boolean; autoOn?: boolean } = {}) {
  const bus = new EventBus<GameEvents>();
  const run = new RunController({
    data,
    stageId: 'crypt_obsidian',
    rng: new Rng(7),
    bus,
    recordRun: async () => {},
    profile: opts.profile ?? null,
    ...(opts.maxSpeed !== undefined ? { maxSpeed: opts.maxSpeed } : {}),
    ...(opts.realtime ? { realtime: cfg } : {}),
    ...(opts.autoOn ? { autoAllowed: true, autoOn: true, autoRng: new Rng(3) } : {}),
  });
  return { bus, run };
}

describe('T-159 — ciclo de velocidade', () => {
  it('rules: 2, 4 e 8 ciclos por frame', () => {
    expect(data.rules.speed.multipliers).toEqual([2, 4, 8]);
  });

  it('cicla 1 → 2 → 4 → 1 e grava cada valor', () => {
    const p = fakeProfile(1);
    const { bus, run } = make({ profile: p });
    const seen: RunSpeed[] = [];
    bus.on('run:state', (s) => seen.push(s.speed));
    for (let i = 0; i < 3; i++) bus.emit('ui:toggleSpeed', {});
    expect(p.saved).toEqual([2, 4, 1]);
    expect(run.speed).toBe(1);
    expect(seen.slice(-3)).toEqual([2, 4, 1]);
  });

  it('maxSpeed 2: 1 → 2 → 1; maxSpeed 1: o botão não muda nada', () => {
    const a = make({ maxSpeed: 2 }).run;
    a.toggleSpeed();
    expect(a.speed).toBe(2);
    a.toggleSpeed();
    expect(a.speed).toBe(1);
    const p = fakeProfile(1);
    const b = make({ maxSpeed: 1, profile: p }).run;
    b.toggleSpeed();
    b.toggleSpeed();
    expect(b.speed).toBe(1);
    expect(p.saved).toEqual([]);
  });

  it('velocidade lembrada acima do máximo cai para o máximo; save antigo/inválido → 1×', () => {
    expect(make({ profile: fakeProfile(4) }).run.speed).toBe(4);
    expect(make({ profile: fakeProfile(4), maxSpeed: 2 }).run.speed).toBe(2);
    expect(make({ profile: fakeProfile(2), maxSpeed: 1 }).run.speed).toBe(1);
    expect(make({ profile: fakeProfile(3) }).run.speed).toBe(1);
    expect(make({ profile: fakeProfile(undefined) }).run.speed).toBe(1);
    expect(clampRunSpeed('4', 4)).toBe(1);
  });
});

describe('T-159 — um passo em 4×', () => {
  it('por ondas: Match.step recebe 8 ciclos; orbes ficam dentro do mundo', () => {
    const { run } = make({ profile: fakeProfile(4) });
    const calls: number[] = [];
    const orig = run.match.step.bind(run.match);
    run.match.step = (k?: number) => {
      calls.push(k ?? 1);
      orig(k);
    };
    expect(run.launch(-Math.PI / 2 + 0.4, 10)).toBe(true);
    run.frame();
    expect(calls).toEqual([8]);
    const { width, height } = data.rules.world;
    for (let f = 0; f < 600 && run.state.phase === 'flight'; f++) {
      run.frame();
      const e = run.match.engine;
      for (let i = 0; i < e.activeCount; i++) {
        const b = e.getBall(i);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x).toBeLessThanOrEqual(width);
        expect(b.y).toBeLessThanOrEqual(height + b.r);
      }
    }
  });

  it('tempo real: abertura em 1,5 s reais; relógio e recarga andam 4× por frame', () => {
    const { run } = make({ profile: fakeProfile(4), realtime: true });
    const introFrames = Math.round(introSec(cfg) * 60);
    for (let i = 0; i < introFrames; i++) run.frame();
    expect(run.inIntro).toBe(false);
    expect(run.state.realtime!.clock).toBe(0);
    run.frame();
    expect(run.state.realtime!.clock).toBeCloseTo(4 / 60, 9);
    expect(run.launch(-Math.PI / 2, 10)).toBe(true);
    const rt = run.state.realtime!;
    const cd0 = rt.fireCd;
    run.frame();
    expect(rt.fireCd).toBeCloseTo(Math.max(0, cd0 - 4 / 60), 9);
    expect(rt.clock).toBeCloseTo(8 / 60, 9);
  });

  it('auto-play em 4×: o piloto atira sozinho', () => {
    const { run } = make({ profile: fakeProfile(4), realtime: true, autoOn: true });
    expect(run.speed).toBe(4);
    let shots = 0;
    const orig = run.match.launch.bind(run.match);
    run.match.launch = (a: number, p: number) => {
      const ok = orig(a, p);
      if (ok) shots++;
      return ok;
    };
    for (let i = 0; i < 60 * 12; i++) run.frame();
    expect(shots).toBeGreaterThan(0);
  });
});
