/** Modo da partida (T-091): tempo real é o padrão; `?modo=ondas` abre o modo por ondas (guardado, decisão 77). */
export type MatchMode = 'realtime' | 'waves';

export function matchModeFrom(search: string): MatchMode {
  return new URLSearchParams(search).get('modo') === 'ondas' ? 'waves' : 'realtime';
}
