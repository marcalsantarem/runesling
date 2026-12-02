# BRF-133 — AG08 — T-118 Esteira de chão com emenda
**Leia:** `docs/backlog.md` (T-118), `scripts/build-assets.mjs`, `scripts/cut-assets.mjs`, `scripts/assets-manifest.json` (preset `floor_tile`), os chãos em `art-source/raw/tiles/`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** O preset `floor_tile` ganha a correção de emenda (tileável) dentro da esteira, com a mesma saída que os chãos têm hoje; `assets:all --force` não desfaz mais os chãos. Conferir os 4 chãos (crypt, training, forest, slime_field) lado a lado 2×2 sem costura visível. Testes de assets.
**Permitido:** `scripts/`, `tests/assets/`, `public/assets/tiles/`, `art-source/cut/tiles/`. **Proibido:** o resto.
**Pronto quando:** `assets:all --force` + build verdes e chãos iguais ou melhores. **Entrega:** até 2 linhas.
