/** Perfil persistente do jogador: banco de ouro, progresso, talentos (GDD §5.1) e ajustes. */
import { SaveManager, type SaveStorage } from '../core/SaveManager';
import type { RunSpeed } from '../core/events';
import { loadGameData, type GameData } from '../data/types';
import type talentsJson from '../data/talents.json';
import type { ItemRarity, ItemSlot } from '../data/types';
import type { RandomSource } from '../match/rng';
import { talentCost as talentCostFormula } from './formulas';
import * as itemsLogic from './items';
import { buildMaxSave } from './maxSave';
import { emptyItems, sanitizeItems, type ItemRef, type ItemsState } from './items';
import {
  applyStageWin,
  defaultSelectedStage,
  isUnlocked,
  migrateSelectedStageId,
  migrateStagesFromV2,
  migrateTrainingStages,
  sanitizeStagesProgress,
  type StagesProgress,
} from './stages';

export type TalentId = keyof typeof talentsJson;

/** Preferência de "Reduzir movimento": seguir o sistema, sempre ligado ou sempre desligado. */
export type ReducedMotionPref = 'system' | 'on' | 'off';
export const REDUCED_MOTION_PREFS: readonly ReducedMotionPref[] = ['system', 'on', 'off'];

export interface PlayerSettings {
  readonly muted: boolean;
  /** Volume dos efeitos, 0–1 (decisão 42). */
  readonly sfxVolume: number;
  readonly reducedMotion: ReducedMotionPref;
  /** Última velocidade usada na partida (1 = 1×, 2 = 1,5×); a próxima run começa nela (T-090). */
  readonly runSpeed: RunSpeed;
  /** Auto-play ligado na última partida (decisão 129); ausente = desligado (save antigo carrega sem o campo). */
  readonly autoPlay?: boolean;
}

export const DEFAULT_SETTINGS: PlayerSettings = Object.freeze<PlayerSettings>({
  muted: false,
  sfxVolume: 0.8,
  reducedMotion: 'system',
  runSpeed: 1,
});

const isRunSpeed = (v: unknown): v is RunSpeed => v === 1 || v === 2 || v === 4;

/** Movimento reduzido efetivo: `on`, ou `system` com `prefers-reduced-motion` do sistema. */
export function effectiveReducedMotion(pref: ReducedMotionPref, systemPrefers: boolean): boolean {
  return pref === 'on' || (pref === 'system' && systemPrefers);
}

export interface PlayerData {
  readonly gold: number;
  readonly bestWave: number;
  readonly cleared: boolean;
  /** Recorde do tempo real: maior tempo sobrevivido, em segundos inteiros (decisão 87). */
  readonly bestTimeSec: number;
  /** Já venceu o chefe da Cripta pelo menos uma vez (marca do recorde; decisão 87). */
  readonly bossDefeated: boolean;
  readonly talents: Readonly<Record<TalentId, number>>;
  readonly settings: PlayerSettings;
  /** Inventário e equipados (M8; contrato de itens). */
  readonly items: ItemsState;
  /** Progresso por fase (v3, M10; decisão 97). */
  readonly stages: StagesProgress;
  /** Fase escolhida no mapa; sempre uma fase liberada. */
  readonly selectedStageId: string;
}

export interface RunResult {
  /** Onda alcançada na expedição. */
  wave: number;
  won: boolean;
  /** Ouro final da partida, já com Cobiça e bônus de vitória (decisão 17). */
  goldEarned: number;
  /** Tempo sobrevivido (s), no tempo real. Ausente (modo por ondas) → não mexe no recorde. */
  timeSec?: number;
  /** Venceu o chefe nesta run. */
  bossDefeated?: boolean;
  /** Fase jogada (M10). Ausente → não mexe no progresso das fases (fluxo antigo da Cripta). */
  stageId?: string;
}

/** O que `recordRun` fez além do ouro da partida. */
export interface RecordRunOutcome {
  /** Bônus da 1ª vitória na fase, já somado ao banco (0 se não houve). */
  firstWinGold: number;
  /** Fases liberadas por esta vitória. */
  newlyUnlocked: readonly string[];
}

/**
 * Versão do formato do save. Decisão 26: o save do vertical slice não é migrado. v2 (M8): itens.
 * M10 (fases) continua v2: campos novos e aditivos; save sem `stages` é migrado no sanitize (Cripta mantida, decisão 96); `training_ground` → Capítulo 0 (decisão 106).
 */
export const PROFILE_SAVE_VERSION = 2;

/** v1 → v2: mesmo perfil, inventário vazio. O sanitize completa o resto (inclusive as fases). */
export function migrateProfile(raw: unknown, fromVersion: number): unknown {
  if (fromVersion === 1 && typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return { ...(raw as Record<string, unknown>), items: emptyItems() };
  }
  return null;
}
/** Ouro inicial, igual ao do vertical slice v0.1. */
export const STARTING_GOLD = 40;

export interface ProfileOptions {
  storage?: SaveStorage;
  key?: string;
  data?: GameData;
}

function talentIds(data: GameData): TalentId[] {
  return Object.keys(data.talents) as TalentId[];
}

function freeze(d: PlayerData): Readonly<PlayerData> {
  Object.freeze(d.talents);
  Object.freeze(d.settings);
  Object.freeze(d.items);
  Object.freeze(d.stages);
  return Object.freeze(d);
}

function defaults(data: GameData): PlayerData {
  const talents = {} as Record<TalentId, number>;
  for (const id of talentIds(data)) talents[id] = 0;
  return { gold: STARTING_GOLD, bestWave: 0, cleared: false, bestTimeSec: 0, bossDefeated: false, talents, settings: { ...DEFAULT_SETTINGS }, items: emptyItems(), stages: {}, selectedStageId: defaultSelectedStage({}, data) };
}

const isNonNegInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

const isVolume = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

/** Saneia dados lidos do storage: campo inválido volta ao padrão; níveis limitados a [0, máx]. */
function sanitize(raw: unknown, data: GameData): PlayerData {
  const base = defaults(data);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;
  const talentsRaw =
    typeof r.talents === 'object' && r.talents !== null ? (r.talents as Record<string, unknown>) : {};
  const talents = { ...base.talents };
  for (const id of talentIds(data)) {
    const lv = talentsRaw[id];
    const max = data.talents[id]?.maxLevel ?? 0;
    if (isNonNegInt(lv)) talents[id] = Math.min(lv, max);
  }
  const settingsRaw =
    typeof r.settings === 'object' && r.settings !== null ? (r.settings as Record<string, unknown>) : {};
  // Save anterior ao M10 (sem `stages`): quem já venceu a Cripta mantém o acesso.
  // Save anterior à decisão 106: `training_ground` vira as 3 fases do Capítulo 0.
  const stages = sanitizeStagesProgress(r.stages === undefined ? migrateStagesFromV2(r) : migrateTrainingStages(r.stages, data), data);
  const selected = migrateSelectedStageId(r.selectedStageId, stages, data);
  return {
    gold: isNonNegInt(r.gold) ? r.gold : base.gold,
    bestWave: isNonNegInt(r.bestWave) ? r.bestWave : base.bestWave,
    cleared: typeof r.cleared === 'boolean' ? r.cleared : base.cleared,
    // Save antigo (sem recorde por tempo) → 0 e false.
    bestTimeSec: isNonNegInt(r.bestTimeSec) ? r.bestTimeSec : base.bestTimeSec,
    bossDefeated: typeof r.bossDefeated === 'boolean' ? r.bossDefeated : base.bossDefeated,
    talents,
    // Save antigo (só `muted`) ganha os padrões dos campos novos.
    settings: {
      muted: typeof settingsRaw.muted === 'boolean' ? settingsRaw.muted : base.settings.muted,
      sfxVolume: isVolume(settingsRaw.sfxVolume) ? settingsRaw.sfxVolume : base.settings.sfxVolume,
      reducedMotion: REDUCED_MOTION_PREFS.includes(settingsRaw.reducedMotion as ReducedMotionPref)
        ? (settingsRaw.reducedMotion as ReducedMotionPref)
        : base.settings.reducedMotion,
      runSpeed: isRunSpeed(settingsRaw.runSpeed) ? settingsRaw.runSpeed : base.settings.runSpeed,
      ...(settingsRaw.autoPlay === true ? { autoPlay: true } : {}),
    },
    items: sanitizeItems(r.items, data),
    stages,
    selectedStageId:
      typeof selected === 'string' && isUnlocked(selected, stages, data)
        ? selected
        : defaultSelectedStage(stages, data),
  };
}

export class PlayerProfile {
  private state: Readonly<PlayerData>;
  private readonly listeners = new Set<(data: Readonly<PlayerData>) => void>();
  private writing: Promise<void> = Promise.resolve();
  private lastOutcome: RecordRunOutcome = { firstWinGold: 0, newlyUnlocked: [] };

  private constructor(
    private readonly save: SaveManager<unknown>,
    private readonly game: GameData,
    initial: PlayerData,
  ) {
    this.state = freeze(initial);
  }

  /** Carrega o perfil do storage. Save ausente, corrompido ou ilegível → padrões. */
  static async load(options: ProfileOptions = {}): Promise<PlayerProfile> {
    const game = options.data ?? loadGameData();
    const save = new SaveManager<unknown>({
      version: PROFILE_SAVE_VERSION,
      defaults: () => defaults(game),
      migrate: migrateProfile,
      ...(options.storage ? { storage: options.storage } : {}),
      ...(options.key ? { key: options.key } : {}),
    });
    let raw: unknown;
    try {
      raw = await save.load();
    } catch {
      raw = null;
    }
    return new PlayerProfile(save, game, sanitize(raw, game));
  }

  data(): Readonly<PlayerData> {
    return this.state;
  }

  talentLevel(id: TalentId): number {
    return this.state.talents[id] ?? 0;
  }

  /** Custo do próximo nível (GDD §5.1) ou null se o talento está no máximo. */
  talentCost(id: TalentId): number | null {
    const def = this.game.talents[id];
    if (!def) throw new Error(`Talento desconhecido: ${id}`);
    const lv = this.talentLevel(id);
    return lv >= def.maxLevel ? null : talentCostFormula(id, lv, this.game);
  }

  canBuy(id: TalentId): boolean {
    const cost = this.talentCost(id);
    return cost !== null && this.state.gold >= cost;
  }

  async buyTalent(id: TalentId): Promise<boolean> {
    const cost = this.talentCost(id);
    if (cost === null || this.state.gold < cost) return false;
    await this.commit({
      ...this.state,
      gold: this.state.gold - cost,
      talents: { ...this.state.talents, [id]: this.talentLevel(id) + 1 },
    });
    return true;
  }

  /**
   * Soma o ouro ao banco, atualiza melhor onda, capítulo conquistado e o recorde por tempo (decisão 87).
   * Com `stageId` e vitória: marca a fase vencida, libera a seguinte e paga o bônus da 1ª vitória (decisão 97).
   */
  async recordRun({ wave, won, goldEarned, timeSec, bossDefeated, stageId }: RunResult): Promise<void> {
    if (!isNonNegInt(wave)) throw new RangeError(`Onda inválida: ${wave}`);
    if (!Number.isFinite(goldEarned) || goldEarned < 0) {
      throw new RangeError(`Ouro inválido: ${goldEarned}`);
    }
    if (timeSec !== undefined && (!Number.isFinite(timeSec) || timeSec < 0)) {
      throw new RangeError(`Tempo inválido: ${timeSec}`);
    }
    if (stageId !== undefined && !this.game.stages[stageId]) throw new RangeError(`Fase desconhecida: ${stageId}`);
    const win = won && stageId !== undefined ? applyStageWin(stageId, this.state.stages, this.game) : null;
    await this.commit({
      ...this.state,
      stages: win ? win.progress : this.state.stages,
      gold: this.state.gold + Math.floor(goldEarned) + (win?.firstWinGold ?? 0),
      bestWave: Math.max(this.state.bestWave, wave),
      cleared: this.state.cleared || won,
      bestTimeSec: Math.max(this.state.bestTimeSec, Math.floor(timeSec ?? 0)),
      bossDefeated: this.state.bossDefeated || bossDefeated === true,
    });
    this.lastOutcome = { firstWinGold: win?.firstWinGold ?? 0, newlyUnlocked: win?.newlyUnlocked ?? [] };
  }

  /** Resultado de fases do último `recordRun` (bônus da 1ª vitória e fases liberadas), para a tela de fim. */
  lastRunOutcome(): Readonly<RecordRunOutcome> {
    return this.lastOutcome;
  }

  /** A fase está liberada para este perfil. */
  isStageUnlocked(stageId: string): boolean {
    return isUnlocked(stageId, this.state.stages, this.game);
  }

  /** Escolhe a fase no mapa. Fase bloqueada ou desconhecida → false (não muda). */
  async selectStage(stageId: string): Promise<boolean> {
    if (!this.isStageUnlocked(stageId)) return false;
    if (this.state.selectedStageId !== stageId) await this.commit({ ...this.state, selectedStageId: stageId });
    return true;
  }

  /** Soma itens ganhos (drops da run) ao inventário e grava. */
  async addItems(refs: readonly ItemRef[]): Promise<void> {
    const items = itemsLogic.addItems(this.state.items, refs, this.game);
    if (items !== this.state.items) await this.commit({ ...this.state, items });
  }

  /** Equipa 1 unidade do inventário (o anterior volta). Sem a unidade → false. */
  async equipItem(itemId: string, rarity: ItemRarity): Promise<boolean> {
    return this.applyItems(itemsLogic.equip(this.state.items, itemId, rarity, this.game));
  }

  async unequipItem(slot: ItemSlot): Promise<boolean> {
    if (!this.state.items.equipped[slot]) return false;
    return this.applyItems(itemsLogic.unequip(this.state.items, slot));
  }

  canFuseItem(itemId: string, rarity: ItemRarity): boolean {
    return itemsLogic.canFuse(this.state.items, itemId, rarity, this.game);
  }

  /** Funde `fuseCount` iguais em 1 da raridade seguinte. Não pode → false. */
  async fuseItem(itemId: string, rarity: ItemRarity): Promise<boolean> {
    return this.applyItems(itemsLogic.fuse(this.state.items, itemId, rarity, this.game));
  }

  /** Compra o baú: debita o ouro e devolve o que saiu. Sem ouro → null. */
  async openChest(rng: RandomSource = { next: Math.random }): Promise<ItemRef[] | null> {
    const res = itemsLogic.openChest(this.state, rng, this.game);
    if (!res) return null;
    await this.commit({ ...this.state, gold: res.gold, items: res.items });
    return res.drops;
  }

  /** Bônus dos equipados para a partida (a T-078 soma aos talentos). */
  runLoadout(): itemsLogic.RunLoadout {
    return itemsLogic.runLoadout(this.state.items.equipped, this.game);
  }

  private async applyItems(items: ItemsState | null): Promise<boolean> {
    if (!items) return false;
    await this.commit({ ...this.state, items });
    return true;
  }

  /** Volume fora de 0–1 é limitado; valor inválido é ignorado. */
  async updateSettings(partial: Partial<PlayerSettings>): Promise<void> {
    const p: { -readonly [K in keyof PlayerSettings]?: PlayerSettings[K] } = { ...partial };
    if (p.sfxVolume !== undefined) {
      if (Number.isFinite(p.sfxVolume)) p.sfxVolume = Math.min(1, Math.max(0, p.sfxVolume));
      else delete p.sfxVolume;
    }
    if (p.reducedMotion !== undefined && !REDUCED_MOTION_PREFS.includes(p.reducedMotion)) delete p.reducedMotion;
    if (p.runSpeed !== undefined && !isRunSpeed(p.runSpeed)) delete p.runSpeed;
    if (p.autoPlay !== undefined && typeof p.autoPlay !== 'boolean') delete p.autoPlay;
    partial = p;
    await this.commit({ ...this.state, settings: { ...this.state.settings, ...partial } });
  }

  /**
   * Volta ao estado inicial (ouro inicial, talentos e itens zerados, melhor onda 0, recorde 0, capítulo e chefe não conquistados)
   * e grava no save. Mantém as configurações (som, volume, movimento, velocidade). Usado pelo botão temporário da T-061.
   */
  async reset(): Promise<void> {
    await this.commit({ ...defaults(this.game), settings: { ...this.state.settings } });
  }

  /** TEMP T-161 (decisão 133): remover antes do M15. Aplica o "Save máximo" e grava; ouro e configurações mantidos. */
  async maxOut(): Promise<void> {
    await this.commit(buildMaxSave(this.state, this.game).data);
  }

  /** Assina mudanças; devolve a função para cancelar. */
  onChange(cb: (data: Readonly<PlayerData>) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    for (const cb of this.listeners) cb(this.state);
  }

  /** Atualiza o estado, avisa os ouvintes e grava (escritas em fila, na ordem). */
  private async commit(next: PlayerData): Promise<void> {
    const snapshot = freeze(next);
    this.state = snapshot;
    this.emit();
    this.writing = this.writing.then(async () => {
      try {
        await this.save.save(snapshot);
      } catch (e) {
        console.warn('[profile] falha ao gravar o save', e);
      }
    });
    await this.writing;
  }
}

let instance: Promise<PlayerProfile> | null = null;
let loaded: PlayerProfile | null = null;
let generation = 0;

/** Carrega e, ao resolver, guarda o perfil para acesso síncrono (se nenhum reset veio depois). */
function startLoad(options?: ProfileOptions): Promise<PlayerProfile> {
  const gen = generation;
  return PlayerProfile.load(options).then((profile) => {
    if (gen === generation) loaded = profile;
    return profile;
  });
}

/** Perfil único do jogo, carregado na primeira chamada. */
export function getProfile(): Promise<PlayerProfile> {
  if (!instance) {
    instance = startLoad().catch((e: unknown) => {
      instance = null;
      throw e;
    });
  }
  return instance;
}

/** O perfil único, se já carregou (senão null). Usado pela run para a velocidade salva (T-090). */
export function loadedProfile(): PlayerProfile | null {
  return loaded;
}

/** Só para testes: troca o storage do singleton (ou limpa com undefined). */
export function resetProfileForTests(options?: ProfileOptions): void {
  generation++;
  loaded = null;
  instance = options ? startLoad(options) : null;
}
