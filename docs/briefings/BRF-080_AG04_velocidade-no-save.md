# BRF-080 — AG04 — T-090 Velocidade 1,5× gravada no save
**Leia:** `src/meta/profile.ts` (settings: `muted`, `sfxVolume`, `reducedMotion`), `src/match/RunController.ts` (`speed`, `toggleSpeed`), `src/ui/hud.ts` (botão `hud-speed`, reset na linha ~185). **Regra:** respostas curtas; sem commit/push/branches.
**Pedido do dono:** a escolha 1× / 1,5× fica gravada; ao começar uma nova partida, ela já vem na última velocidade usada.
**Fazer:** (1) Nova preferência `runSpeed: 1 | 2` em `PlayerSettings` (padrão 1), lida com tolerância no carregamento (save antigo sem o campo → 1), sem subir a versão do save se não for preciso. (2) `RunController` começa a run com a velocidade salva e, ao alternar, grava no perfil. (3) HUD mostra o estado certo desde a largada (o reset para 1× não pode sobrescrever o salvo). (4) Testes: padrão, carregar save antigo, alternar grava, nova run começa na salva.
**Permitido:** `src/meta/profile.ts`, `src/match/RunController.ts`, `src/ui/hud.ts`, `src/ui/index.ts` (só se precisar repassar o valor), `src/core/events.ts` (só se precisar), testes correspondentes. **Proibido:** o resto.
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 3 linhas.
