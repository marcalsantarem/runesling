import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { loadGameData } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef, realtimeTiming } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';
import { COOLDOWN_MULT_FLOOR, runCooldownMult } from '../../src/match/loadout';
import { addEnemy, talentBonuses } from '../../src/match/RunState';
import type { RunLoadout } from '../../src/meta/items';

const data = loadGameData();
const cfg = loadRealtimeDef();
const tm = realtimeTiming(cfg);
const FPS = 60;
const M1 = data.rules.speed.multipliers[0]!;

function match(seed = 3): Match {
  const m = new Match(data, 'crypt_obsidian', new Rng(seed), {}, undefined, { realtime: cfg });
  m.state.hp = m.state.maxHp = 1e9;
  return m;
}

function steps(m: Match, sec: number, onFrame?: () => void): void {
  for (let i = 0; i < Math.round(sec * FPS); i++) {
    if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
    m.step(M1);
    onFrame?.();
  }
}

describe('Tempo real — efeitos por tempo (T-097)', () => {
  it('tempos próprios no realtime.json (sem secondsPerTurn)', () => {
    const t = cfg as typeof cfg & { timers?: Record<string, number>; burnTicks?: number; shockSec?: number };
    expect(tm).toMatchObject({
      burnTicks: t.burnTicks,
      shockSec: t.shockSec,
      stormCloakSec: t.timers!['stormCloakSec'],
      healerSec: t.timers!['healerSec'],
      shooterSec: t.timers!['shooterSec'],
      summonSec: t.timers!['summonSec'],
    });
    expect(tm.burnTicks).toBeGreaterThan(1);
  });

  it('queimadura dura burnTicks ticks e se renova no acerto', () => {
    const m = match();
    m.combat.acquirePerk('ignite');
    const en = addEnemy(m.state, data, 'goblin', 180, 100);
    en.hp = en.maxHp = 1e6;
    m.combat.applyDamage(en, 1, 'orb');
    expect([en.burning, en.burnLeft]).toEqual([true, tm.burnTicks]);
    for (let i = 1; i < tm.burnTicks; i++) {
      const hp = en.hp;
      m.combat.burnTick();
      expect(en.hp).toBeLessThan(hp);
      expect(en.burning).toBe(true);
    }
    m.combat.applyDamage(en, 1, 'orb'); // renova
    expect(en.burnLeft).toBe(tm.burnTicks);
    for (let i = 0; i < tm.burnTicks; i++) m.combat.burnTick();
    expect([en.burning, en.burnLeft]).toEqual([false, 0]);
    const hp = en.hp;
    m.combat.burnTick();
    expect(en.hp).toBe(hp);
  });

  it('Choque dura shockSec e não some com um disparo novo', () => {
    const m = match();
    m.combat.acquirePerk('chain_lightning');
    m.state.chainChanceBonus = 10;
    const a = addEnemy(m.state, data, 'goblin', 150, 100);
    const b = addEnemy(m.state, data, 'goblin', 175, 100);
    a.hp = a.maxHp = b.hp = b.maxHp = 1e6;
    m.combat.applyDamage(a, 1, 'orb');
    expect(b.shocked).toBe(true);
    expect(m.launch(-Math.PI / 2, 10)).toBe(true);
    expect(b.shocked).toBe(true);
    steps(m, tm.shockSec - 0.1);
    expect(b.shocked).toBe(true);
    steps(m, 0.2);
    expect([b.shocked, b.shockLeft]).toEqual([false, 0]);
  });

  it('atirador dispara a cada shooterSec', () => {
    const m = match();
    const sh = addEnemy(m.state, data, 'shooter', 180, 40);
    sh.hp = sh.maxHp = 1e6;
    const times: number[] = [];
    steps(m, tm.shooterSec * 2 + 0.2, () => {
      for (let i = 0; i < m.combat.eventsCount; i++) {
        const ev = m.combat.getEvent(i);
        if (ev.type === 'shot' && ev.enemyId === sh.id) times.push(m.state.realtime!.clock);
      }
    });
    expect(times.length).toBe(2);
    expect(times[0]).toBeCloseTo(tm.shooterSec, 1);
    expect(times[1]).toBeCloseTo(tm.shooterSec * 2, 1);
  });
});

describe('Tempo real — RunController (T-097)', () => {
  function controller(bus: EventBus<GameEvents>, records: unknown[] = []): RunController {
    return new RunController({
      data,
      stageId: 'crypt_obsidian',
      rng: new Rng(4),
      bus,
      recordRun: async (r) => {
        records.push(r);
      },
      profile: null,
      realtime: { ...cfg, introSec: 0 } as typeof cfg, // sem a abertura (T-155, testada à parte)
    });
  }

  it('revelação do drop pausa a simulação até ui:dropClosed (ou dropRevealHoldSec)', () => {
    const bus = new EventBus<GameEvents>();
    let drops = 0;
    bus.on('run:itemDrop', () => drops++);
    const rc = controller(bus);
    rc.state.hp = rc.state.maxHp = 1e9;
    rc.frame();
    rc.state.minibossDefeated = true;
    rc.frame();
    expect(drops).toBe(1);
    expect(rc.holdingForDrop).toBe(true);
    expect(rc.canAim()).toBe(false);
    const clock = rc.state.realtime!.clock;
    for (let i = 0; i < 10; i++) rc.frame();
    expect(rc.state.realtime!.clock).toBe(clock);
    bus.emit('ui:dropClosed', {});
    rc.frame();
    expect(rc.state.realtime!.clock).toBeGreaterThan(clock);
    // sem aviso da UI: solta sozinha após dropRevealHoldSec
    const rc2 = controller(new EventBus<GameEvents>());
    rc2.state.minibossDefeated = true;
    rc2.frame();
    expect(rc2.holdingForDrop).toBe(true);
    for (let i = 0; i < Math.round(tm.dropRevealHoldSec * FPS); i++) rc2.frame();
    expect(rc2.holdingForDrop).toBe(false);
    rc.dispose();
    rc2.dispose();
  });

  it('Recolher ignorado; run:ended com timeSec, level, kills e bossDefeated', async () => {
    const bus = new EventBus<GameEvents>();
    const ended: GameEvents['run:ended'][] = [];
    bus.on('run:ended', (e) => ended.push(e));
    const records: unknown[] = [];
    const rc = controller(bus, records);
    rc.launch(-Math.PI / 2, 10);
    rc.frame();
    bus.emit('ui:recall', {});
    expect(rc.match.engine.activeCount).toBe(1);
    for (let i = 0; i < 3 * FPS; i++) rc.frame();
    rc.state.kills = 7;
    rc.state.hp = 0;
    rc.frame();
    await rc.ended;
    expect(ended).toHaveLength(1);
    expect(ended[0]).toMatchObject({ won: false, timeSec: 3, level: rc.state.realtime!.level, kills: 7, bossDefeated: false });
    expect(records[0]).toMatchObject({ timeSec: 3, kills: 7, bossDefeated: false });
    rc.dispose();
  });
});

describe('Tempo real — CDR na recarga (T-096 × T-097)', () => {
  it('recarga efetiva cai com talento, Botas e Fluxo Arcano, com piso 0,5', () => {
    const talents = talentBonuses({ cdr: 5 }, data);
    const boots: RunLoadout = { stats: { cdr: 0.1 }, startRunes: [], legendaryEffects: [] };
    const mult = runCooldownMult(talents, boots);
    expect(mult).toBeCloseTo((1 - 0.2) * (1 - 0.1));
    const m = new Match(data, 'crypt_obsidian', new Rng(3), talents, undefined, { realtime: cfg, cooldownMult: mult });
    expect(m.launch(-Math.PI / 2, 10)).toBe(true);
    expect(m.state.realtime!.fireCdMax).toBeCloseTo(cfg.fire.cooldownSec * mult);
    m.combat.acquirePerk('arcane_flow');
    const after = mult * (1 - data.perks.arcane_flow.params.cdr);
    expect(m.state.cooldownMult).toBeCloseTo(after);
    for (let i = 0; i < 20; i++) m.combat.acquirePerk('arcane_flow');
    expect(m.state.cooldownMult).toBe(COOLDOWN_MULT_FLOOR);
    expect(data.stages['crypt_obsidian']!.perkPool).toContain('arcane_flow');
    // RunController repassa o multiplicador inicial
    const rc = new RunController({ data, stageId: 'crypt_obsidian', rng: new Rng(1), bus: new EventBus<GameEvents>(), recordRun: async () => {}, profile: null, realtime: cfg, cooldownMult: mult });
    expect(rc.state.cooldownMult).toBeCloseTo(mult);
    rc.dispose();
  });
});
