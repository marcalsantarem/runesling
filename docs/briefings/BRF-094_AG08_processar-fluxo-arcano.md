# BRF-094 — AG08 — T-103 Processar o ícone da Fluxo Arcano
**Leia:** `docs/arte-prompts.md` (`icon_arcane_flow`, linha "Situação"), `scripts/assets-manifest.json`, `docs/arte.md` (como a T-081 tratou halos e vãos). **Regra:** respostas curtas; sem commit/push/branches.
**Entrada:** `art-source/raw/icons/icon_arcane_flow.png` (1024², fundo branco).
**Fazer:** (1) Processar só esse ícone pela esteira (sem regravar outras peças; como na T-081, empacotar à parte se o `assets:pack` inteiro mexer em arquivos fora do escopo). Tratar a espiral e as faíscas de borda suave sem halo branco e os vãos entre as colunas. (2) Trocar o `iconKey` de `arcane_flow` em `src/data/perks.json` para `icon_arcane_flow`. (3) Conferir o ícone no Draft em 390×844 sobre o fundo escuro; "Situação" → processado. Typecheck, suíte e build verdes.
**Permitido:** `public/assets/` (só o necessário para esse ícone), `scripts/assets-manifest.json`, `docs/arte-prompts.md`, `src/data/perks.json` (só o `iconKey` da `arcane_flow`), `docs/qa/` (captura). **Proibido:** o resto, `art-source/raw/`.
**Pronto quando:** o ícone aparece no Draft sem halo. **Entrega:** até 3 linhas.
