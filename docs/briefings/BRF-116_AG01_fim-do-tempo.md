# BRF-116 — AG01 — T-130 Fim do tempo em fase sem chefe
**Leia:** `docs/decisoes.md` 95 e 112, `docs/briefings/_contrato-m10-fases.md`, o ponto onde a run termina por tempo (`src/scenes/BattleScene.ts` / `src/match/`), o banner do HUD em `src/ui/`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** Em fase sem chefe, ao chegar no tempo limite: (1) param de nascer monstros (inclusive spawns pendentes); (2) aparece na tela **"Derrote os inimigos restantes"** (string em `src/ui/strings.ts`, reaproveitando o banner existente, que fica visível até o fim); (3) vitória só quando não restar inimigo vivo; se não houver nenhum no tempo limite, vitória na hora. Derrota continua possível nesse trecho. O relógio para no limite. Fases com chefe não mudam. Testes.
**Permitido:** `src/scenes/`, `src/match/`, `src/ui/` (só banner e string), `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
