# BRF-172 — AG01 — T-183 Lápide quebrável
**Leia:** decisão 145, `src/data/arenas.json` (`crates`), `src/core/PhysicsEngine.ts`, `CombatResolver.ts`, `src/scenes/views/CrateView.ts`, `src/match/aim.ts`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** a lápide como variante do caixote: mesmo comportamento (bloqueia, quebra com N golpes, `respawn`), com um campo de tipo (ex.: `kind: "crate"|"tombstone"`, padrão `crate`) para escolher a arte; forma pode ser mais alta que larga. Sprites provisórios até a arte (T-187). Linha de mira trata igual ao caixote. Arenas atuais sem mudança. Testes.
**Permitido:** `src/core/`, `src/data/types.ts`, `src/match/`, `src/scenes/views/`, `tests/`. **Pronto quando:** typecheck e suíte verdes. **Entrega:** até 3 linhas.
