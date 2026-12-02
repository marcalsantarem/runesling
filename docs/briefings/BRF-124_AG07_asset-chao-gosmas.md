# BRF-124 — AG07 — T-135 Chão do Campo das Gosmas e `?v=` nos ícones
**Leia:** `docs/qa/qa-M10.md` (achados 1 e 5), `src/core/assetManifest.ts`, `src/ui/dom.ts` (~231), `index.html` (~47), `vite.config.ts` (`__RS_ASSET_VERSIONS__`). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) `floor_slime_field` carrega no jogo (hoje cai no chão da Cripta). Melhor: o manifesto de assets do jogo ler os chãos usados em `stages.json` (ou falhar num teste quando faltar um), para não repetir o erro. (2) Ícones avulsos e `ui_map_bg.webp` com `?v=<hash>` como o resto (fecha a T-121). Testes.
**Permitido:** `src/core/`, `src/ui/dom.ts`, `index.html`, `vite.config.ts`, `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck, suíte e build verdes. **Entrega:** até 2 linhas.
