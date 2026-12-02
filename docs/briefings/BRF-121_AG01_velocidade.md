# BRF-121 — AG01 — T-134 Monstros mais rápidos
**Leia:** `docs/decisoes.md` 115, `src/match/realtime.ts` (velocidade = `advancePx / secondsPerTurn`, linha ~58), `src/data/realtime.json`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** No tempo real, inimigos normais **+30%** de velocidade e chefes/mini-chefes **+15%**, com dois fatores em `realtime.json` (ex.: `enemySpeedMult: 1.3`, `bossSpeedMult: 1.15`), sem editar cada `advancePx`. Vale também para invocados, divisões e o anel do Cogumelo-Avô (são normais). O Cogumelo Espinhoso continua parando na distância dele. O modo ondas não muda. Conferir que os testes de fase (T-130, stageDrops) seguem estáveis. Testes.
**Permitido:** `src/match/`, `src/data/realtime.json`, `src/data/types.ts` (só o tipo), `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
