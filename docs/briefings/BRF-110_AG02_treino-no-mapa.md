# BRF-110 — AG02 — T-124 Capítulo 0 no mapa e dicas na Fase 1
**Leia:** `docs/decisoes.md` 106, `docs/briefings/_contrato-m10-treino.md`, `src/ui/menu.ts` (grupos e nós do mapa), `src/ui/index.ts` (dicas), `src/ui/strings.ts`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) O Campo de treino vira um capítulo no mapa: título "Capítulo 0 · Campo de treino" e nós "Fase 1", "Fase 2", "Fase 3" antes do Bosque; Boneco-Mestre no nó da Fase 3. Remover o tratamento especial de `kind === 'training'` que não fizer mais sentido. (2) Dicas só na `training_1` enquanto não vencida. (3) Nome nas telas: "Campo de treino — Fase N". Testes de UI (trocar `training_ground` pelos ids novos) e captura do mapa em 390×844.
**Permitido:** `src/ui/`, `src/styles/`, `tests/ui/`, `docs/qa/` (captura). **Proibido:** o resto.
**Pronto quando:** typecheck e testes de UI verdes (a suíte inteira fecha depois que AG04 e AG01 terminarem). **Entrega:** até 3 linhas.
