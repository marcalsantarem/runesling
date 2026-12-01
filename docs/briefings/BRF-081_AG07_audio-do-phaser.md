# BRF-081 — AG07 — T-084 Desligar o áudio do Phaser
**Leia:** `docs/qa/qa-M6.md` (M6-01), `src/main.ts`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** adicionar `audio: { noAudio: true }` à configuração do jogo em `src/main.ts` (o jogo só usa `src/audio`); conferir no Playwright que nenhum `AudioContext` existe antes do 1º toque e que o som continua tocando depois dele. Teste se couber.
**Permitido:** `src/main.ts`, `tests/`. **Proibido:** o resto. **Pronto quando:** typecheck e suíte verdes. **Entrega:** até 2 linhas.
