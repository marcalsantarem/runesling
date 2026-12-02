# BRF-131 — AG02 (+ AG01) — T-113 e T-142 Ressalvas e "CHEFE DERROTADO"
**Leia:** `docs/backlog.md` (T-113), `docs/qa/qa-M9.md` e `qa-M10.md` (achado 4), `src/ui/index.ts`, `src/ui/hud.ts`, `src/ui/strings.ts` (`reveal.src`), `src/core/events.ts` (origem do drop), `src/match/Match.ts` (~216), `src/match/realtime.ts` (~249). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) T-113: Draft e revelação do mini-chefe não abrem juntos (enfileirar); 7ª runa não corta em 360 px; chefes e inimigos não nascem sob a faixa do topo. (2) T-142: nova origem de drop `stage` para vitória em fase sem chefe; revelação diz "CHEFE DERROTADO" com chefe e "FASE CONCLUÍDA" sem. Testes e capturas em 360×640 e 390×844.
**Permitido:** `src/ui/`, `src/styles/`, `src/core/events.ts` (só a origem), `src/match/` (só nascimento e origem do drop), `tests/`, `docs/qa/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 3 linhas.
