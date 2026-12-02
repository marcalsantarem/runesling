# BRF-118 — AG02 — T-132 Seleção pula para a fase liberada
**Leia:** `docs/decisoes.md` 111, `src/ui/index.ts`, `src/ui/menu.ts`, `src/meta/profile.ts` (`selectedStageId`). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** Ao vencer uma fase que libera a próxima, `selectedStageId` passa para a fase recém-liberada (salvo no perfil); o mapa e o botão de jogar já mostram ela. Revencer uma fase antiga não muda a seleção. Testes de UI.
**Permitido:** `src/ui/`, `src/meta/profile.ts` (só se a seleção precisar ser gravada ali), `tests/ui/`, `tests/meta/`. **Proibido:** o resto.
**Pronto quando:** typecheck e testes verdes. **Entrega:** até 2 linhas.
