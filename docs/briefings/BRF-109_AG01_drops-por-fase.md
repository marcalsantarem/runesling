# BRF-109 — AG01 — T-123 Drops por fase (`itemDrops`)
**Leia:** `docs/decisoes.md` 105 e 106, `docs/briefings/_contrato-m10-treino.md`, o sorteio de drop em `src/match/Match.ts` (T-116). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** respeitar `stage.itemDrops` quando existir (0 = nenhum item, nem do chefe; N = exatamente N); ausente = regra atual. Ler o campo de forma tolerante (o AG04 adiciona o tipo em paralelo). Testes com fases falsas cobrindo 0, 1 e ausente; trocar referências a `training_ground` nos testes de `tests/match/` pelos ids novos.
**Permitido:** `src/match/`, `src/scenes/` (só se citar `training_ground`), `tests/match/`. **Proibido:** o resto.
**Pronto quando:** typecheck e testes de match verdes. **Entrega:** até 2 linhas.
