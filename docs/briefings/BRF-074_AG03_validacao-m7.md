# BRF-074 — AG03 — T-071 Validação do M7 (enxuta)
**Leia:** `docs/agentes/AG03_QA.md`, `docs/decisoes.md` 55–60. Só o necessário. **Regra:** respostas curtas; sem commit/push/branches.
**Decisão do dono:** 18 — suíte **uma vez**. Validação enxuta: o M7 mexeu quase só em documentação e nomes; **sem** regressão de som, efeitos, telas, PWA nem desempenho.
**Fazer:** (1) Typecheck, suíte (anotar o total), build e versão 0.8.0. (2) Grep em `src/`, `docs/gdd.md` e `docs/narrativa.md` por sobras de "Visão Arcana", "Forja Arcana", "Núcleo" (na UI), "Ordem da Funda", "Funda-Runas" e "A Fome Abaixo"; ids `arcane_sight` e `atk` inalterados. (3) Uma captura em 390×844 do Draft ou dos Talentos mostrando "Arcana", "Visão Espectral" ou "Forja Rúnica". (4) `docs/qa/qa-M7.md` curto, com veredito e achados (arquivo:linha).
**Permitido:** `docs/qa/`. **Proibido:** o resto.
**Pronto quando:** `docs/qa/qa-M7.md` com veredito. **Entrega:** até 4 linhas.
