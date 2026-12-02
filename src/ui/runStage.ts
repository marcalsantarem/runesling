/**
 * Fase pedida pela UI para a próxima run (decisão 114). O `ui:startRun` não leva dados (contrato do EventBus),
 * então a UI grava aqui a fase antes de emiti-lo e a `BattleScene` lê ao criar. Vazio → a seleção do mapa.
 */
let requested: string | null = null;

export function requestRunStage(stageId: string | null): void {
  requested = stageId || null;
}

export function requestedRunStage(): string | null {
  return requested;
}
