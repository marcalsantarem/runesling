import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/events';
import { loadGameData, type PerkId } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import {
  addXp,
  comboIdleSec,
  createRealtimeProgress,
  enemySpeed,
  loadRealtimeDef,
  orbsPerShot,
  realtimeWave,
  spawnInterval,
  xpCost,
} from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';
import { RunController } from '../../src/match/RunController';
import { addEnemy, createRunState } from '../../src/match/RunState';
import { matchModeFrom } from '../../src/scenes/matchMode';

const data = loadGameData();
const chapter = data.stages['crypt_obsidian']!;
const cfg = loadRealtimeDef();
/** Frames de 60 Hz por segundo de jogo na velocidade 1× (2 ciclos por frame). */
const FPS = 60;
const M1 = data.rules.speed.multipliers[0]!;

function match(seed = 3): Match {
  return new Match(data, 'crypt_obsidian', new Rng(seed), {}, undefined, { realtime: cfg });
}

/** Avança `sec` segundos de jogo; escolhe a 1ª runa em cada Draft. Para no fim da run. */
function run(m: Match, sec: number, onFrame?: () => void): void {
  const frames = Math.round(sec * FPS);
  for (let i = 0; i < frames; i++) {
    if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
    if (m.state.phase === 'won' || m.state.phase === 'lost') return;
    m.step(M1);
    onFrame?.();
  }
}

describe('Tempo real — fórmulas (realtime.json)', () => {
  it('onda equivalente, intervalo de nascimento, velocidade e XP', () => {
    expect(realtimeWave(cfg, chapter, 0)).toBe(1);
    expect(realtimeWave(cfg, chapter, cfg.secondsPerWave)).toBe(2);
    expect(realtimeWave(cfg, chapter, 10_000)).toBe(chapter.totalWaves - 1);
    expect(spawnInterval(cfg, 0)).toBe(cfg.spawn.startIntervalSec);
    expect(spawnInterval(cfg, cfg.spawn.rampSec * 2)).toBeCloseTo(cfg.spawn.endIntervalSec);
    expect(enemySpeed(data.enemies['goblin']!, cfg)).toBeCloseTo((data.enemies['goblin']!.advancePx / cfg.secondsPerTurn) * 1.3);
    expect([xpCost(cfg, 1), xpCost(cfg, 2), xpCost(cfg, 3)]).toEqual([
      cfg.xp.firstLevel,
      cfg.xp.firstLevel + cfg.xp.perLevel,
      cfg.xp.firstLevel + 2 * cfg.xp.perLevel,
    ]);
    const rt = createRealtimeProgress(cfg);
    expect(addXp(rt, cfg, xpCost(cfg, 1) + xpCost(cfg, 2) + 1)).toBe(2);
    expect([rt.level, rt.xp, rt.xpNext]).toEqual([3, 1, xpCost(cfg, 3)]);
  });

  it('1 orbe por disparo; extra_orb soma orbes ao disparo; cooldownMult começa em 1', () => {
    const s = createRunState(data);
    expect(s.cooldownMult).toBe(1);
    expect(orbsPerShot(s, data, cfg)).toBe(cfg.fire.baseOrbs);
    s.orbs += data.perks.extra_orb.params.orbBonus;
    expect(orbsPerShot(s, data, cfg)).toBe(cfg.fire.baseOrbs + data.perks.extra_orb.params.orbBonus);
  });

  it('modo pela URL: tempo real por padrão, ondas só com ?modo=ondas', () => {
    expect(matchModeFrom('')).toBe('realtime');
    expect(matchModeFrom('?modo=tempo')).toBe('realtime');
    expect(matchModeFrom('?modo=ondas')).toBe('waves');
  });
});

describe('Tempo real — Match', () => {
  it('decisão 115: normais × enemySpeedMult (1,3), chefe e mini-chefe × bossSpeedMult (1,15)', () => {
    expect([cfg.enemySpeedMult, cfg.bossSpeedMult]).toEqual([1.3, 1.15]);
    const m = match();
    m.state.hp = m.state.maxHp = 1e9;
    const ids = ['goblin', 'miniboss_iron', 'boss_obsidian'];
    const ens = ids.map((id, i) => addEnemy(m.state, data, id, 60 + i * 120, -200));
    for (const en of ens) en.hp = en.maxHp = 1e9;
    const y0 = ens.map((en) => en.y);
    for (let f = 0; f < FPS; f++) m.step(M1);
    const base = (id: string): number => data.enemies[id]!.advancePx / cfg.secondsPerTurn;
    expect(ens[0]!.y - y0[0]!).toBeCloseTo(base('goblin') * 1.3, 1);
    expect(ens[1]!.y - y0[1]!).toBeCloseTo(base('miniboss_iron') * 1.15, 1);
    expect(ens[2]!.y - y0[2]!).toBeCloseTo(base('boss_obsidian') * 1.15, 1);
  });

  it('começa sem inimigos; nascem por tempo no topo e descem sem parar', () => {
    const m = match();
    expect(m.state.enemies.length).toBe(0);
    expect(m.state.realtime!.clock).toBe(0);
    run(m, cfg.spawn.firstSpawnSec - 0.1);
    expect(m.state.enemies.length).toBe(0);
    run(m, 0.2);
    expect(m.state.enemies.length).toBe(1);
    const en = m.state.enemies[0]!;
    // Decisão 116: o 1º já nasce dentro da arena, abaixo do HUD.
    expect(en.y).toBeGreaterThanOrEqual(chapter.spawnLayout.normalY[0]);
    expect(en.y).toBeLessThan(chapter.spawnLayout.normalY[0] + enemySpeed(en.def, cfg) * 0.2);
    const y0 = en.y;
    run(m, 1);
    expect(en.y - y0).toBeCloseTo(enemySpeed(en.def, cfg), 1);
    run(m, 2.4);
    const second = m.state.enemies[1]!;
    // T-113: os demais também nascem dentro da arena (nenhum sob a faixa do topo).
    expect(second.y).toBeGreaterThanOrEqual(chapter.spawnLayout.normalY[0]);
    run(m, 20);
    expect(m.state.enemies.length).toBeGreaterThan(5);
    expect(m.state.realtime!.clock).toBeCloseTo(cfg.spawn.firstSpawnSec + 23.5, 1);
  });

  it('determinístico com a mesma semente', () => {
    const a = match(11);
    const b = match(11);
    run(a, 40);
    run(b, 40);
    expect(a.state.enemies.map((e) => [e.typeId, e.x, e.y])).toEqual(b.state.enemies.map((e) => [e.typeId, e.x, e.y]));
  });

  it('recarga: um disparo por vez; o próximo só depois de cooldownSec × cooldownMult', () => {
    const m = match();
    expect(m.launch(-Math.PI / 2, 10)).toBe(true);
    expect(m.engine.activeCount).toBe(1);
    run(m, cfg.fire.cooldownSec - 0.05);
    expect(m.canFire()).toBe(false);
    run(m, 0.1);
    expect(m.canFire()).toBe(true);
    const firstId = m.engine.getBall(0).id;
    expect(m.launch(-Math.PI / 3, 10)).toBe(true);
    expect(m.engine.getBall(0).id).toBe(firstId); // o 1º orbe segue voando
    expect(m.engine.getBall(m.engine.activeCount - 1).id).toBeGreaterThan(firstId);
    m.state.cooldownMult = 0.5;
    run(m, cfg.fire.cooldownSec); // recarga do 2º disparo foi a base
    expect(m.launch(-Math.PI / 3, 10)).toBe(true);
    expect(m.state.realtime!.fireCdMax).toBeCloseTo(cfg.fire.cooldownSec * 0.5);
  });

  it('soltar a mira na recarga guarda o tiro (1 na fila, vale o último) e ele sai quando a recarga acaba', () => {
    const m = match();
    m.launch(-Math.PI / 2, 10);
    const n = m.engine.activeCount;
    expect(m.launch(-Math.PI / 3, 10)).toBe(true); // guardado
    expect(m.launch(-Math.PI / 4, 10)).toBe(true); // substitui
    expect(m.hasQueuedShot).toBe(true);
    expect(m.engine.activeCount).toBe(n);
    run(m, cfg.fire.cooldownSec - 0.05);
    expect(m.hasQueuedShot).toBe(true);
    const before = m.engine.activeCount;
    run(m, 0.1);
    expect(m.hasQueuedShot).toBe(false);
    expect(m.engine.activeCount).toBe(before + 1); // só 1 tiro saiu
    expect(m.state.realtime!.fireCd).toBeGreaterThan(0); // recarga recomeçou
  });

  it('combo zera após comboIdleSec sem acerto, mesmo com a leva em curso (T-093)', () => {
    const limit = comboIdleSec(cfg);
    expect(limit).toBeGreaterThan(0);
    const m = match();
    m.state.turnCombo = 3;
    const turn = m.state.turn;
    run(m, limit - 0.1);
    expect([m.state.turnCombo, m.state.turn]).toEqual([3, turn]);
    run(m, 0.2);
    expect([m.state.turnCombo, m.state.turn]).toEqual([0, turn + 1]); // turno a mais = a cena fecha o combo
    expect(comboIdleSec({ ...cfg, comboIdleSec: 0 } as typeof cfg)).toBe(0);
  });

  it('orbes saem sozinhos ao parar; Recolher não existe no tempo real (decisão 88)', () => {
    const m = match();
    m.launch(-Math.PI / 2, 10);
    run(m, 15);
    expect(m.engine.activeCount).toBe(0);
    const turns = m.state.turn;
    expect(turns).toBeGreaterThan(0); // leva encerrada
    m.launch(-Math.PI / 2, 10);
    m.recall();
    expect(m.engine.activeCount).toBe(1);
    expect(m.state.turn).toBe(turns);
  });

  it('abate dá XP (ouro do tipo); barra cheia pausa no Draft; escolher volta ao jogo', () => {
    const m2 = match();
    run(m2, cfg.spawn.firstSpawnSec + 0.1);
    const target = m2.state.enemies[0]!;
    const rt2 = m2.state.realtime!;
    rt2.xp = rt2.xpNext - 1;
    target.hp = 1;
    target.burning = true;
    m2.combat.acquirePerk('ignite');
    for (let i = 0; i < (cfg.burnTickSec + 0.05) * FPS && m2.state.phase === 'aim'; i++) m2.step(M1);
    expect(m2.state.phase).toBe('draft');
    expect(rt2.level).toBe(2);
    expect(rt2.xp).toBe(target.def.gold * cfg.xp.perGold - 1);
    expect(rt2.xpNext).toBe(xpCost(cfg, 2));
    const clock = rt2.clock;
    m2.step(M1);
    expect(rt2.clock).toBe(clock); // pausado no Draft
    expect(m2.pickPerk(m2.state.draftOptions[0] as PerkId)).toBe(true);
    expect(m2.state.phase).toBe('aim');
  });

  it('mini-chefe em minibossAtSec; aos bossAtSec para o comum e entra o chefe; vitória ao limpar a arena', () => {
    const m = match(5);
    m.state.hp = m.state.maxHp = 1e9; // só o relógio importa aqui
    run(m, cfg.minibossAtSec - 0.5);
    expect(m.state.enemies.some((e) => e.typeId === 'miniboss_iron')).toBe(false);
    run(m, 1);
    expect(m.state.realtime!.minibossSpawned).toBe(true);
    expect(m.state.enemies.some((e) => e.typeId === 'miniboss_iron')).toBe(true);
    expect(m.takeArrival()).toBe('miniboss');
    run(m, cfg.bossAtSec - cfg.minibossAtSec);
    expect(m.state.realtime!.bossSpawned).toBe(true);
    expect(m.state.wave).toBe(chapter.totalWaves);
    const boss = m.state.enemies.find((e) => e.typeId === 'boss_obsidian');
    expect(boss).toBeDefined();
    // sem nascer comum depois do chefe (só invocações do chefe: goblins)
    const ids = new Set(m.state.enemies.map((e) => e.id));
    run(m, 10);
    for (const e of m.state.enemies) if (!ids.has(e.id)) expect(e.typeId).toBe('goblin');
    // derrota o que resta: vitória e drop do chefe
    while (m.state.enemies.length > 0) {
      for (const e of m.state.enemies) e.hp = 0;
      m.combat.processDeaths();
    }
    run(m, 0.05);
    expect(m.state.phase).toBe('won');
    expect(m.itemDrops.length).toBeGreaterThan(0);
  });

  it('derrota: sem disparar, os inimigos zeram a Barreira', () => {
    const m = match(9);
    run(m, 300);
    expect(m.state.phase).toBe('lost');
    expect(m.state.hp).toBe(0);
    expect(m.state.realtime!.clock).toBeLessThan(cfg.bossAtSec);
  });
});

describe('Tempo real — RunController', () => {
  it('run:state com relógio/XP, fase flight com orbes no ar e banner do mini-chefe', () => {
    const bus = new EventBus<GameEvents>();
    const states: GameEvents['run:state'][] = [];
    const banners: string[] = [];
    bus.on('run:state', (s) => states.push(s));
    bus.on('run:banner', (b) => banners.push(b.text));
    // Sem a abertura (T-155, testada à parte): o disparo sai no 1º frame.
    const noIntro = { ...cfg, introSec: 0 } as typeof cfg;
    const rc = new RunController({ data, stageId: 'crypt_obsidian', rng: new Rng(2), bus, recordRun: async () => {}, profile: null, realtime: noIntro });
    expect(banners).toEqual([]);
    expect(states.at(-1)).toMatchObject({ clock: 0, level: 1, xp: 0, xpNext: cfg.xp.firstLevel, orbs: 1, phase: 'aim' });
    expect(rc.launch(-Math.PI / 2, 10)).toBe(true);
    rc.frame();
    expect(states.at(-1)!.phase).toBe('flight');
    rc.state.hp = rc.state.maxHp = 1e9;
    for (let i = 0; i < cfg.minibossAtSec * FPS + 30; i++) {
      if (rc.state.phase === 'draft') bus.emit('ui:pickPerk', { perkId: rc.state.draftOptions[0]! });
      rc.frame();
    }
    expect(banners).toContain('MINI-CHEFE: GUARDIÃO DE FERRO');
    expect(states.at(-1)!.clock).toBe(Math.floor(rc.state.realtime!.clock));
    rc.dispose();
  });
});

describe('decisão 116: monstro visível no segundo 1', () => {
  it.each(Object.keys(data.stages))('%s: no 1º segundo há inimigo vivo dentro da arena, abaixo do HUD', (id) => {
    const m = new Match(data, id, new Rng(5), {}, undefined, { realtime: cfg });
    const L = data.stages[id]!.spawnLayout;
    const frames = Math.round(FPS * (data.stages[id]!.spawn ?? cfg.spawn).firstSpawnSec) + 1;
    for (let i = 0; i < frames; i++) m.step(M1);
    expect(m.state.realtime!.clock).toBeLessThan(1.1);
    const seen = m.state.enemies.filter((e) => e.hp > 0 && !e.dead && e.y >= L.normalY[0] && e.y - e.r >= 0);
    expect(seen.length).toBeGreaterThan(0);
  });
});
