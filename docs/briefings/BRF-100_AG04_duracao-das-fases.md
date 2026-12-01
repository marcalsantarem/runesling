# BRF-100 — AG04 — T-115 Duração fixa por tipo de fase
**Leia:** `docs/decisoes.md` 103, `docs/fases-m10.md`, `src/data/stages.json`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** aplicar a decisão 103: Campo de treino 2:00 + chefe; Bosque 1–4 e 6–9 3:00; Bosque 5 (Coveiro Oco) 4:00 + chefe; Bosque 10 (Rei Gosma) 5:00 + chefe; Cripta sem mudança. Ajustar junto o que depende da duração (`spawn.rampSec`, `timing.bossAtSec`, `totalWaves`, instantes de troca da mistura proporcionais) e manter a curva crescente pelo HP ×, ritmo e mistura. Atualizar a tabela de `docs/fases-m10.md` e os testes.
**Permitido:** `src/data/stages.json`, `docs/fases-m10.md`, `tests/data/`, `tests/meta/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
