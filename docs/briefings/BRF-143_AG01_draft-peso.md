# BRF-143 — AG01 — T-154 Draft com peso por runa
**Leia:** `docs/decisoes.md` 125, `src/data/perks.json` (`draftWeight`, padrão 1), `src/match/waves.ts` (~84, `rollDraft`). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** `rollDraft` sorteia ponderado por `draftWeight` (sem repetição na mesma oferta, determinístico pelo rng). Vale para o tempo real e as ondas. Teste estatístico (runas de peso 0,5 aparecem ~metade das vezes).
**Permitido:** `src/match/`, `tests/`. **Proibido:** o resto (o AG07 mexe em `scripts/sim/`).
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
