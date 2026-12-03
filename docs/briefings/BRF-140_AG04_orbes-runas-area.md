# BRF-140 — AG04 — T-151 Orbes e runas de área
**Leia:** `docs/decisoes.md` 124 e 125, `src/data/talents.json` (`balls`), `src/data/perks.json` (runas e pesos do Draft), `src/data/types.ts`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** (1) Maestria de Orbes: `maxLevel` 2, custo ~300 e ~600; saves com nível 3 continuam válidos (limitar o efeito a 2, sem perder ouro; se precisar devolver ouro, reportar). (2) Runas de área (explosão, magma, cadeia, nuvem etc.): menos dano e raio (~−25% como ponto de partida) e peso menor no Draft. Só dados; se o Draft não tiver peso por runa nos dados, reportar arquivo e linha. A calibração fina vem na T-153 com o bot forte. Testes de dados.
**Permitido:** `src/data/talents.json`, `src/data/perks.json`, `src/data/types.ts` (só tipo de peso, se faltar), `src/meta/` (só o limite de nível em saves antigos), `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
