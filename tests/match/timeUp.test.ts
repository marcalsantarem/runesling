// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';
import { addEnemy } from '../../src/match/RunState';
import { BANNER_MS, createHud, isStickyBanner } from '../../src/ui/hud';
import { t } from '../../src/ui/strings';

/** T-130 / decisão 112: fim do tempo em fase sem chefe. */
const data = loadGameData();
const cfg = loadRealtimeDef();
const M1 = data.rules.speed.multipliers[0]!;
const STAGE = 'forest_1';
const DUR = data.stages[STAGE]!.timing.durationSec;

function match(seed = 7): Match {
  const m = new Match(data, STAGE, new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  return m;
}

function frame(m: Match): void {
  if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
  m.step(M1);
}

function live(m: Match): number {
  return m.state.enemies.filter((e) => e.hp > 0 && !e.dead).length;
}

function killAll(m: Match): void {
  for (const en of [...m.state.enemies]) if (en.hp > 0 && !en.dead) m.combat.applyDamage(en, 1e9, 'orb');
  m.combat.processDeaths();
}

/** Arena vazia, um inimigo parado no meio e o relógio a um frame do limite. */
function atLimit(m: Match, typeId = 'goblin'): void {
  m.state.enemies.length = 0;
  addEnemy(m.state, data, typeId, 180, 100);
  m.state.enemies[0]!.hp = 1e9;
  m.state.realtime!.clock = DUR - 0.001;
}

describe('Fim do tempo em fase sem chefe (decisão 112)', () => {
  it('param os nascimentos, o relógio para no limite e a run segue enquanto houver inimigo', () => {
    const m = match();
    atLimit(m);
    frame(m);
    expect(m.timeUp).toBe(true);
    expect(m.state.realtime!.clock).toBe(DUR);
    for (let i = 0; i < 20 * 60; i++) frame(m);
    expect(m.state.phase).toBe('aim');
    expect(m.state.realtime!.clock).toBe(DUR);
    expect(m.state.enemies.length).toBe(1);
    killAll(m);
    frame(m);
    expect(m.state.phase).toBe('won');
    expect(m.bossDefeated).toBe(false);
  });

  it('nascimentos atrasados (pendentes) não saem depois do limite', () => {
    const m = match();
    m.state.enemies.length = 0;
    // Relógio salta do início para além do limite: o diretor teria vários nascimentos em atraso.
    m.state.realtime!.clock = DUR + 30;
    frame(m);
    expect(m.state.enemies.length).toBe(0);
    expect(m.state.phase).toBe('won');
  });

  it('sem inimigo vivo no limite: vitória na hora', () => {
    const m = match();
    m.state.enemies.length = 0;
    m.state.realtime!.clock = DUR - 0.001;
    frame(m);
    expect(m.state.phase).toBe('won');
  });

  it('invocadores não invocam depois do limite', () => {
    const summoner = Object.values(data.enemies).find((e) => e.summon)!;
    const m = match();
    atLimit(m, summoner.id);
    frame(m);
    for (let i = 0; i < 30 * 60; i++) frame(m);
    expect(m.state.enemies.length).toBe(1);
    expect(live(m)).toBe(1);
  });

  it('derrota continua possível depois do limite', () => {
    const m = match();
    atLimit(m);
    m.state.hp = 1;
    frame(m);
    for (let i = 0; i < 120 * 60 && m.state.phase !== 'lost'; i++) frame(m);
    expect(m.state.phase).toBe('lost');
  });

  it('fase com chefe não muda: o relógio passa de durationSec e nada de timeUp', () => {
    const id = Object.keys(data.stages).find((k) => data.stages[k]!.timing.bossAtSec !== null)!;
    const m = new Match(data, id, new Rng(3), {}, undefined, { realtime: cfg });
    m.state.hp = m.state.maxHp = 1e9;
    m.state.realtime!.clock = data.stages[id]!.timing.durationSec + 1;
    frame(m);
    expect(m.timeUp).toBe(false);
    expect(m.state.realtime!.clock).toBeGreaterThan(data.stages[id]!.timing.durationSec + 1);
  });

  it('RunController emite o banner "Derrote os inimigos restantes" uma vez', () => {
    const bus = new EventBus<GameEvents>();
    const texts: string[] = [];
    bus.on('run:banner', ({ text }) => texts.push(text));
    const run = new RunController({ data, stageId: STAGE, rng: new Rng(4), bus, recordRun: async () => {}, profile: null, realtime: cfg });
    run.state.hp = run.state.maxHp = 1e9;
    atLimit(run.match);
    for (let i = 0; i < 120; i++) {
      if (run.state.phase === 'draft') run.match.pickPerk(run.state.draftOptions[0]!);
      run.frame();
    }
    expect(texts.filter((x) => x === t('run.bannerClearRest'))).toHaveLength(1);
    expect(t('run.bannerClearRest')).toBe('Derrote os inimigos restantes');
    expect(run.isEnded).toBe(false);
    run.dispose();
  });
});

describe('HUD — banner fixo do fim do tempo', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fica visível até o fim da run (reset esconde); os outros somem sozinhos', () => {
    vi.useFakeTimers();
    const hud = createHud(data, { onPause() {}, onToggleSpeed() {}, onRecall() {} });
    const b = hud.root.querySelector<HTMLElement>('[data-ui="hud-banner"]')!;
    const text = t('run.bannerClearRest');
    expect(isStickyBanner(text)).toBe(true);
    expect(isStickyBanner('ONDA 3/15')).toBe(false);
    hud.banner(text);
    vi.advanceTimersByTime(BANNER_MS * 10);
    expect(b.classList.contains('is-shown')).toBe(true);
    expect(b.textContent).toBe(text);
    expect(b.classList.contains('is-two')).toBe(false);
    hud.reset();
    expect(b.classList.contains('is-shown')).toBe(false);
    hud.banner('ONDA 3/15');
    vi.advanceTimersByTime(BANNER_MS + 1);
    expect(b.classList.contains('is-shown')).toBe(false);
    hud.destroy();
  });
});
