# Contrato — Capítulo 0, Campo de treino em 3 fases (decisão 106)

- **Ids:** capítulo `training` (número 0, nome "Campo de treino") em `src/data/chapters.json`, com as fases `training_1`, `training_2`, `training_3` (`kind: 'chapter'`, `chapterId: 'training'`). A fase avulsa `training_ground` sai dos dados.
- **Sequência:** `training_1 → training_2 → training_3 → forest_1 → …`; `training_1` livre (`unlockAfter: null`), `forest_1` libera após `training_3`.
- **Drops — campo novo opcional em `StageDef`:** `itemDrops?: number`. `0` = sem item; `1` = exatamente 1 item; ausente = regra atual (com chefe 1–2, sem chefe 1, decisão 105). Fases 1 e 2: `itemDrops: 0`; fase 3: `itemDrops: 1`.
- **Save (migração):** quem venceu `training_ground` passa a ter `training_1`, `training_2` e `training_3` vencidas e pagas, e `forest_1` liberada; `selectedStageId` igual a `training_ground` vira `training_1` (ou a próxima liberada).
- **Dicas da 1ª vez:** só na `training_1`, enquanto ela não foi vencida.
- **Mapa:** o Capítulo 0 aparece como grupo próprio ("Capítulo 0 · Campo de treino", nós "Fase 1–3") antes do Bosque.
