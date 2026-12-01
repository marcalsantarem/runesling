import { LEGACY_STAGE_ID, type GameData } from '../data/types';

/** Modo da partida (T-091): tempo real é o padrão; `?modo=ondas` abre o modo por ondas (guardado, decisão 77). */
export type MatchMode = 'realtime' | 'waves';

export function matchModeFrom(search: string): MatchMode {
  return new URLSearchParams(search).get('modo') === 'ondas' ? 'waves' : 'realtime';
}

/**
 * Fase da partida (contrato M10): a selecionada no perfil; `?modo=ondas`, sem perfil ou id inválido abrem a
 * Cripta antiga (`crypt_obsidian`).
 */
export function battleStageId(data: GameData, mode: MatchMode, selected: string | null | undefined): string {
  if (mode === 'waves' || !selected || !data.stages[selected]) return LEGACY_STAGE_ID;
  return selected;
}
