import { describe, expect, it } from 'vitest';
import { loadGameData, rawGameData, validateGameData, PERK_IDS, type GameData } from '../../src/data/types';

describe('dados do jogo (GDD §7.3)', () => {
  const data = loadGameData();

  it('carrega e valida sem erros', () => {
    expect(validateGameData(data)).toEqual([]);
  });

  it('tem os 9 inimigos da Cripta e os do Campo de treino e dos Caps. 1–4 (T-106, T-127, T-166)', () => {
    expect(Object.keys(data.enemies).sort()).toEqual(
      [
        'badger', 'boar', 'bomb', 'boss_gravedigger', 'boss_obsidian', 'boss_pack_leader', 'boss_training_dummy', 'goblin', 'healer', 'mini',
        'miniboss_bear', 'miniboss_iron', 'miniboss_mushroom', 'miniboss_slime', 'mushroom', 'mushroom_thorn', 'raven', 'shield', 'shooter', 'slime',
        'slime_big', 'splitter', 'training_dummy', 'training_dummy_shield', 'wolf',
      ],
    );
  });

  it('números-chave dos inimigos batem com o GDD §3.3', () => {
    const e = data.enemies;
    expect(e.shield?.shieldArc?.minNormalY).toBe(0.3);
    expect(e.bomb?.explode).toEqual({ radiusPx: 92, atkRatio: 2.5 });
    expect(e.splitter?.split?.offsetsXPx).toEqual([-20, 20]);
    expect(e.healer?.heal?.maxHpRatio).toBe(0.22);
    expect(e.healer?.heal?.rangePx).toBe(130);
    expect(e.miniboss_iron?.advancePx).toBe(22);
    expect(e.miniboss_iron?.barrierDmg).toBe(4);
    expect(e.miniboss_iron?.barrierRecoilPx).toBe(72);
    expect(e.boss_obsidian?.shoot).toEqual({ cooldown: 2, damage: 2 });
  });

  it('tem as 16 runas; só as de núcleo (Arcana) são repetíveis', () => {
    expect(Object.keys(data.perks).sort()).toEqual([...PERK_IDS].sort());
    const rep = Object.values(data.perks).filter((p) => p.repeatable).map((p) => p.id).sort();
    expect(rep).toEqual(['arcane_flow', 'bastion_heal', 'extra_orb', 'power_surge']);
    for (const id of rep) expect(data.perks[id as keyof typeof data.perks].synergy).toBe('core');
    expect(data.perks.chain_lightning.params.chance).toBe(0.45);
  });

  it('CDR: runa arcane_flow −10% por vez e talento cdr 5 × −4% (decisões 82 e 86)', () => {
    const r = data.perks.arcane_flow;
    expect(r).toMatchObject({ synergy: 'core', repeatable: true, trigger: 'onAcquire', params: { cdr: 0.1 } });
    expect(r.iconKey).toMatch(/^icon_[a-z0-9_]+$/);
    expect(data.talents.cdr).toMatchObject({ maxLevel: 5, baseCost: 40, costStep: 35, effect: { stat: 'cdr', perLevel: 0.04 } });
  });

  it('decisão 124: Maestria de Orbes no máximo 2, custos 300 e 600', () => {
    expect(data.talents.balls).toMatchObject({ maxLevel: 2, baseCost: 300, costStep: 300, effect: { stat: 'orbs', perLevel: 1 } });
  });

  it('decisão 125: runas de área com ~−25% de dano e raio e peso 0,5 no Draft', () => {
    const P = data.perks;
    expect(P.chain_lightning.params).toMatchObject({ damageRatio: 0.56, rangePx: 116 });
    expect(P.bumper_shock.params).toMatchObject({ damageRatio: 0.64, radiusPx: 69 });
    expect(P.fire_splash.params).toMatchObject({ damageRatio: 0.34, radiusPx: 45, radiusPxWithMoltenCore: 57 });
    expect(P.supernova.params).toMatchObject({ damageRatio: 1.13, radiusPx: 56 });
    const area = ['bumper_shock', 'chain_lightning', 'fire_splash', 'supernova'];
    const weighted = Object.values(P).filter((p) => p.draftWeight !== undefined).map((p) => p.id).sort();
    expect(weighted).toEqual(area);
    for (const id of area) expect(P[id as keyof typeof P].draftWeight).toBe(0.5);
  });

  it('validação recusa draftWeight não positivo', () => {
    const raw = rawGameData();
    const broken: GameData = { ...raw, perks: { ...raw.perks, supernova: { ...raw.perks.supernova, draftWeight: 0 } } };
    expect(validateGameData(broken).join('\n')).toMatch(/supernova.draftWeight/);
  });

  it('validação recusa cdr inválido na runa e no talento', () => {
    const raw = rawGameData();
    const broken: GameData = {
      ...raw,
      perks: { ...raw.perks, arcane_flow: { ...raw.perks.arcane_flow, params: { cdr: 1.2 } } },
      talents: { ...raw.talents, cdr: { ...raw.talents.cdr!, maxLevel: 30 } },
    };
    const errs = validateGameData(broken).join('\n');
    expect(errs).toMatch(/arcane_flow.params.cdr/);
    expect(errs).toMatch(/talents.cdr: cdr total/);
  });

  it('capítulo 1 referencia arena, chefes e ondas de draft', () => {
    const c = data.chapters.chapter_1!;
    expect(c.arenaId).toBe('arena_crypt_standard');
    expect(c.totalWaves).toBe(15);
    expect(c.draftWaves).toEqual([2, 4, 6, 7, 9, 11, 13]);
    expect(c.fixedSpawns['7']).toEqual(['miniboss_iron']);
    expect(c.fixedSpawns['15']).toEqual(['boss_obsidian']);
  });

  it('arena e regras globais seguem o contrato', () => {
    const a = data.arenas.arena_crypt_standard!;
    expect(a.launch).toEqual({ x: 180, y: 468 });
    expect(a.barrierY).toBe(436);
    expect(data.rules.maxActiveOrbs).toBe(28);
    expect(data.rules.victoryGoldBonus).toBe(30);
    expect(data.rules.damage).toEqual({ minDamage: 1, ricochetMult: 2, tempCloneMult: 0.7, critMult: 1.75, shockMult: 1.35 });
  });

  it('detecta referências cruzadas quebradas', () => {
    const raw = rawGameData();
    const ch = raw.chapters.chapter_1!;
    const broken: GameData = {
      ...raw,
      enemies: {
        ...raw.enemies,
        splitter: { ...raw.enemies.splitter!, split: { ...raw.enemies.splitter!.split!, spawnId: 'nope' } },
      },
      chapters: {
        chapter_1: {
          ...ch,
          arenaId: 'arena_x',
          fixedSpawns: { '7': ['miniboss'] },
          poolByWave: [{ fromWave: 1, weights: { orc: 10 } }],
          perkPool: ['laser'],
          draftWaves: [16],
        },
      },
    };
    const errs = validateGameData(broken).join('\n');
    for (const s of ['"nope"', 'arena_x', '"miniboss"', '"orc"', '"laser"', 'onda 16']) expect(errs).toContain(s);
  });
});
