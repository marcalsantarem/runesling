/** Fases e progresso (decisões 92, 93, 96, 97). Funções puras para o perfil, o mapa (AG02) e a run (AG01). */
import { LEGACY_STAGE_ID, loadGameData, type CampaignChapterDef, type GameData, type StageDef } from '../data/types';

/** Progresso de uma fase no save. */
export interface StageProgress {
  /** Liberada explicitamente (por vitória da anterior ou migração). `isUnlocked` também deriva da cadeia. */
  readonly unlocked: boolean;
  readonly won: boolean;
  /** Bônus da 1ª vitória já pago (decisão 97). */
  readonly firstWinPaid: boolean;
}

export type StagesProgress = { readonly [stageId: string]: StageProgress };

export const EMPTY_STAGE_PROGRESS: StageProgress = Object.freeze({ unlocked: false, won: false, firstWinPaid: false });

export function stageById(id: string, data: GameData = loadGameData()): StageDef | undefined {
  return data.stages[id];
}

/** Capítulos na ordem do número. */
export function chapterList(data: GameData = loadGameData()): CampaignChapterDef[] {
  return Object.values(data.campaignChapters).sort((a, b) => a.number - b.number);
}

/** Fases que a vitória em `id` libera (as com `unlockAfter === id`), na ordem do JSON. */
export function stagesUnlockedBy(id: string, data: GameData = loadGameData()): StageDef[] {
  return Object.values(data.stages).filter((s) => s.unlockAfter === id);
}

/** Próxima fase da sequência (a 1ª liberada por `id`), ou undefined no fim. */
export function nextStage(id: string, data: GameData = loadGameData()): StageDef | undefined {
  return stagesUnlockedBy(id, data)[0];
}

/** Todas as fases na ordem da campanha: raízes (sem `unlockAfter`) e depois a cadeia de liberação. */
export function stageOrder(data: GameData = loadGameData()): StageDef[] {
  const out: StageDef[] = [];
  const seen = new Set<string>();
  const visit = (s: StageDef): void => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    out.push(s);
    for (const n of stagesUnlockedBy(s.id, data)) visit(n);
  };
  for (const s of Object.values(data.stages)) if (s.unlockAfter === null) visit(s);
  for (const s of Object.values(data.stages)) visit(s); // órfãs (dado inválido): no fim
  return out;
}

/** Liberada: sem pré-requisito, pré-requisito vencido ou marcada como liberada no save. */
export function isUnlocked(id: string, progress: StagesProgress, data: GameData = loadGameData()): boolean {
  const s = data.stages[id];
  if (!s) return false;
  if (s.unlockAfter === null || progress[id]?.unlocked === true) return true;
  return progress[s.unlockAfter]?.won === true;
}

export function isWon(id: string, progress: StagesProgress): boolean {
  return progress[id]?.won === true;
}

/** Fase padrão da seleção: a última liberada na ordem da campanha. */
export function defaultSelectedStage(progress: StagesProgress, data: GameData = loadGameData()): string {
  let pick = stageOrder(data)[0]?.id ?? LEGACY_STAGE_ID;
  for (const s of stageOrder(data)) if (isUnlocked(s.id, progress, data)) pick = s.id;
  return pick;
}

export interface StageWinOutcome {
  readonly progress: StagesProgress;
  /** Ouro da 1ª vitória (0 se já pago). */
  readonly firstWinGold: number;
  /** Fases liberadas agora (antes bloqueadas). */
  readonly newlyUnlocked: readonly string[];
}

/** Aplica uma vitória: marca vencida, paga a 1ª vez e libera as seguintes. Fase desconhecida → sem mudança. */
export function applyStageWin(id: string, progress: StagesProgress, data: GameData = loadGameData()): StageWinOutcome {
  const s = data.stages[id];
  if (!s) return { progress, firstWinGold: 0, newlyUnlocked: [] };
  const cur = progress[id] ?? EMPTY_STAGE_PROGRESS;
  const gold = cur.firstWinPaid ? 0 : s.firstWinGold;
  const next: Record<string, StageProgress> = { ...progress, [id]: { unlocked: true, won: true, firstWinPaid: true } };
  const newlyUnlocked: string[] = [];
  for (const n of stagesUnlockedBy(id, data)) {
    if (!isUnlocked(n.id, progress, data)) newlyUnlocked.push(n.id);
    next[n.id] = { ...(next[n.id] ?? EMPTY_STAGE_PROGRESS), unlocked: true };
  }
  return { progress: next, firstWinGold: gold, newlyUnlocked };
}

/** Saneia o progresso lido do save: ids desconhecidos saem, campos inválidos viram false. */
export function sanitizeStagesProgress(raw: unknown, data: GameData = loadGameData()): StagesProgress {
  const out: Record<string, StageProgress> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!data.stages[id] || typeof v !== 'object' || v === null) continue;
    const r = v as Record<string, unknown>;
    const won = r.won === true;
    out[id] = { unlocked: r.unlocked === true || won, won, firstWinPaid: won && r.firstWinPaid === true };
  }
  return out;
}

/** Migração do save v2: quem já venceu a Cripta (`cleared` ou `bossDefeated`) mantém o acesso a ela (decisão 96). */
export function migrateStagesFromV2(raw: Record<string, unknown>): StagesProgress {
  const beatCrypt = raw.cleared === true || raw.bossDefeated === true;
  return beatCrypt ? { [LEGACY_STAGE_ID]: { unlocked: true, won: true, firstWinPaid: true } } : {};
}
