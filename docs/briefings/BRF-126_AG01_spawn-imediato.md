# BRF-126 — AG01 — T-137 Monstros desde o segundo 1
**Leia:** `docs/decisoes.md` 116, `src/data/realtime.json` (`spawn.firstSpawnSec` já é 1), `src/data/stages.json` (`spawn`), `src/match/realtime.ts` (~184, spawn e posição de nascimento), `src/scenes/BattleScene.ts` (início da partida, banners/intro). **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** O dono sente tempo morto no início: o dado diz 1 s, mas algo atrasa (nasce fora da tela e demora a descer, o relógio só começa depois da intro, o 1º intervalo é longo, etc.). Achar a causa e garantir que **no segundo 1 já há monstro visível na arena** em toda fase (Cap. 0, Cap. 1 e Cripta), sem mexer no ritmo do resto da fase. Dizer em 1 linha qual era a causa. Testes.
**Permitido:** `src/match/`, `src/scenes/`, `src/data/realtime.json`, `src/data/stages.json` (só `spawn`), `tests/`. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
