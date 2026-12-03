# BRF-141 — AG01 — T-152 Resistência a dano de área
**Leia:** `docs/decisoes.md` 125, `src/data/enemies.json`, onde o dano de área é aplicado (`src/core/CombatResolver.ts`, `src/match/` — explosões, cadeia, magma, nuvem). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** Campo opcional `aoeResist` (0–1, fração do dano de área ignorada) por inimigo, aplicado a todo dano de área (não ao acerto direto do orbe). Valores iniciais: inimigos de escudo 0,5; mini-chefes e chefes 0,5. Tempo real e ondas. Testes.
**Permitido:** `src/core/`, `src/match/`, `src/data/enemies.json` (só o campo), `src/data/types.ts`, `tests/`. **Proibido:** o resto (o AG04 mexe em `talents.json`/`perks.json` em paralelo).
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
