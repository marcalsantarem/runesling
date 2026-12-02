# BRF-136 — AG07 — T-147 Bug do relógio do bot
**Leia:** `docs/balanceamento-m11.md` (seção da T-140), `scripts/sim/bot.ts` (~181–184), `src/match/Match.ts` (~349, relógio trava em `durationSec`, decisão 112), `/tmp/claude-0/-home-user-runesling/ad99626e-0913-53fe-8406-70f9c21e8993/scratchpad/botfix.ts` (correção de referência do AG04). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) A reação do bot conta num relógio próprio (soma de dt), não em `rt.clock`; o laço de partida ganha timeout. (2) Teste que reproduz o bug (fase sem chefe com inimigo vivo após o limite: o bot continua atirando). (3) Rodar todas as fases × perfis com ≥1.000 partidas (em processos paralelos) e salvar `docs/qa/sim/m11-combate-1000.txt`/`.json`.
**Permitido:** `scripts/sim/`, `tests/sim/`, `docs/qa/sim/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes e relatório gerado. **Entrega:** até 3 linhas, com a tabela-resumo vs meta.
