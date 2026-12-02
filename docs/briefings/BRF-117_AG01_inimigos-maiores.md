# BRF-117 — AG01 — T-131 Inimigos 10% maiores
**Leia:** `docs/decisoes.md` 113, `src/data/enemies.json` (`radius`), onde o sprite do inimigo é dimensionado em `src/scenes/`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** Todos os inimigos, mini-chefes e chefes 10% maiores: sprite e área de acerto juntos. Preferir um fator único (ex.: `enemyScale: 1.1` em `realtime.json` ou `rules.json`) a editar cada `radius`. Conferir que chefes não saem pela borda nem nascem sob o HUD. Testes; captura em 390×844 em `docs/qa/`.
**Permitido:** `src/scenes/`, `src/match/`, `src/data/` (só o fator), `tests/`, `docs/qa/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
