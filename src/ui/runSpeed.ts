/**
 * Velocidades liberadas por fase (decisão 131, T-160). Puro: lê só o progresso do save.
 * Usado pela UI (botão e Fim de run) e pela BattleScene (`maxSpeed` do RunController).
 */
import type { RunSpeed } from '../core/events';
import type { GameData } from '../data/types';
import { isWon, type StagesProgress } from '../meta/stages';

/**
 * Capítulo da fase: o dela; fase extra (Cripta, sem capítulo) segue o capítulo da fase que a libera
 * (`unlockAfter`), na cadeia até achar um. Sem nenhum → undefined.
 */
export function stageChapterId(stageId: string, game: GameData): string | undefined {
  const seen = new Set<string>();
  let id: string | null = stageId;
  while (id && !seen.has(id)) {
    seen.add(id);
    const s: GameData['stages'][string] | undefined = game.stages[id];
    if (!s) return undefined;
    if (s.chapterId) return s.chapterId;
    id = s.unlockAfter;
  }
  return undefined;
}

/** Capítulo concluído = última fase dele (chefe da fase 10; Cap. 0 = fase 3) vencida. */
export function isChapterCleared(chapterId: string, progress: StagesProgress, game: GameData): boolean {
  const ids = game.campaignChapters[chapterId]?.stageIds ?? [];
  const last = ids[ids.length - 1];
  return last !== undefined && isWon(last, progress);
}

/** Decisão 131: 1× se a fase nunca foi vencida; 2× se já foi; 4× se, vencida, o capítulo dela está concluído. */
export function stageMaxSpeed(stageId: string, progress: StagesProgress, game: GameData): RunSpeed {
  if (!game.stages[stageId] || !isWon(stageId, progress)) return 1;
  const ch = stageChapterId(stageId, game);
  return ch !== undefined && isChapterCleared(ch, progress, game) ? 4 : 2;
}

/** Velocidade salva → válida e limitada ao teto da fase (save antigo ou inválido → 1×). */
export function clampSpeed(v: unknown, max: RunSpeed): RunSpeed {
  const s: RunSpeed = v === 4 || v === 2 ? v : 1;
  return s > max ? max : s;
}
