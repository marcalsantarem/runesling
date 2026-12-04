# BRF-138 — AG07 — T-149 Campanha do bot no repo
**Leia:** `/tmp/claude-0/-home-user-runesling/ad99626e-0913-53fe-8406-70f9c21e8993/scratchpad/campaign-ref.ts` (escrito pelo AG04 na T-141), `docs/balanceamento-m11.md` (regra de compra P1→P4), `scripts/sim/`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** Trazer a campanha para `scripts/sim/campaign.ts` com `npm run sim:campaign -- --runs N --seed S` (P0 até vencer o Rei Gosma, refazendo a fase até vencer, compras pela regra do doc), reaproveitando o bot e o `parallel.mjs`. Relatório em `docs/qa/sim/`. Conferir que reproduz `docs/qa/sim/m11-economia-campanha.txt` (mesma seed). Teste curto (determinismo).
**Permitido:** `scripts/sim/`, `package.json` (só o script), `tests/sim/`, `docs/qa/sim/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
