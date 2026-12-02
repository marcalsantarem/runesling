# BRF-125 — AG01 — T-136 Texto da revelação e anel do Cogumelo-Avô
**Leia:** `docs/qa/qa-M10.md` (achados 2 e 3), `src/match/Match.ts` (~216), `src/match/enemyRealtime.ts` (~94–101). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) Em fase sem chefe, a revelação do item não diz "CHEFE DERROTADO"; usar "FASE CONCLUÍDA" (ou equivalente já existente em `src/ui/strings.ts`). (2) O anel do Cogumelo-Avô sai com 4 cogumelos também quando ele está no alto da arena: ajustar as posições para caberem na área válida (abaixo do HUD, dentro de minX..maxX) em vez de descartá-las; só pular as ocupadas. Testes.
**Permitido:** `src/match/`, `src/ui/strings.ts` (só a string), `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
