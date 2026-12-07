# BRF-168 — AG02 — T-179 "Save máximo" cobrindo o "RECORDE"
**Leia:** `docs/qa/qa-M12.md` (achado 2), `src/ui/menu.ts` (~345, botão temporário da T-161, `style: 'top: 18px'`), captura `docs/qa/m12-menu-save-v012-390x844.png`. **Regra:** respostas curtas; sem commit/push/branches.
**Fazer:** reposicionar o botão temporário "Save máximo" para não cobrir o "RECORDE" (nem outro elemento) em 390×844 e 360×640; continua temporário (sai antes do M15, decisão 133). Capturas nas duas telas em `docs/qa/t179-*.png`. Typecheck e suíte verdes.
**Permitido:** `src/ui/menu.ts`, CSS do menu, `tests/ui/`, `docs/qa/`. **Proibido:** o resto. **Entrega:** até 2 linhas.
