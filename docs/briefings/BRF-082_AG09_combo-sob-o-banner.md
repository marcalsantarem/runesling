# BRF-082 — AG09 — T-085 Contador de combo ao vivo sob o banner
**Leia:** `docs/qa/qa-M6.md` (M6-02), `src/scenes/fx/combo.ts`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** o contador **ao vivo** também evita o banner da onda (hoje só o fecho desce, via `avoidBanner()`): enquanto o banner estiver na tela, o contador fica abaixo da fita, sem pular de lugar quando o banner some. Teste do posicionamento; captura em 390×844 com banner + combo ao vivo.
**Permitido:** `src/scenes/fx/`, `tests/` do fx, `docs/qa/` (captura). **Proibido:** o resto. **Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
