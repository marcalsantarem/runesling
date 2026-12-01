# QA — M8 (validação, BRF-079 / T-083)

**Veredito: passa com ressalvas** (nenhum bloqueio; ressalvas são visuais e de baixo impacto).

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): **41 arquivos, 394 testes, 0 falhas** (antes do teste de QA novo). Teste novo `tests/qa/m8-items.test.ts`: 5/5 (rodado à parte).
- Build (`tsc && vite build`): ok, PWA com 97 entradas no precache. `dist/` = **2,5 MB** (< 4 MB).
- Versão: `package.json` 0.9.0; `src/scenes/BootScene.ts:2` lê do `package.json`.

## Regras (testes + Playwright com save preparado no IndexedDB)
- **Drop na partida real** (save forte, 390×844): onda 7 → 1 item ("Mini-chefe derrotado"); vitória sobre o chefe → 2 itens; Fim de run lista os 3 e o save gravou os 3. Sem erro no console.
- **Raridade (65)**: 20 000 sorteios por fonte (`tests/qa/m8-items.test.ts`): Épico/Lendário = 0; Comum > 70%; Raro < 7%; os 18 itens saem; chefe dá 1 ou 2, mini-chefe e baú dão 1.
- **Baú**: preço do catálogo (80); com 79 → null; na UI o ouro foi de 500 para 420.
- **Fusão**: cadeia Comum ×81 → 1 Lendário; Lendário não funde (`canFuse` false, `fuse` null).
- **Fundir tudo (75)**: save com 7 anéis Comuns, 3 orbes Incomuns, 3 cajados Épicos → selo "4", confirmação "Fazer 4 fusões de uma vez?", prévia com 4 células; após confirmar, inventário certo (1 Comum + 2 Incomuns de anel, 1 orbe Raro, 1 cajado Lendário) e revelação 1/4.
- **Largada da run**: Cajado Épico + Botas Lendárias + Anel Comum + talentos → HUD com 2 runas iniciais (Núcleo de Magma, Eco do Teto), ATK 11 (3 base + 2 talento + 3 item + 3 da runa), CRIT 10%, HP 14. Bate.
- **Lendários (66)**: os 18 `effectId` têm um caso cada em `tests/match/items.test.ts:231–405` (passam). Em jogo, só o `bounce_mult`/`bounce_kill_gold` estiveram equipados; efeito não medido a olho.
- **Save v2 / migração**: save v1 completo (ouro 500, talentos, ajustes) no navegador → regravado como v2, nada perdido, inventário vazio. Também coberto por `tests/qa/m8-items.test.ts` (v1 → v2 → adicionar item → recarregar).

## UI (390×844 e 360×640)
- Equipamentos, gaveta de comparação, Fundir tudo, resultado de fusão Lendário, baú, revelação de drop (coluna de luz na cor da raridade, `rs-beam`), Fim de run com itens: sem texto cortado (varredura de overflow vazia) e sem 404; ícones `item_*` carregam (128 px). Os 18 `.webp` estão no `dist/`.
- Bate com a direção C do mockup (resumo no topo, cartões dos 6 espaços, abas, células com moldura da A, pips, seta verde, Fundir tudo + Baú no polegar; gaveta igual).
- Reduzir movimento = "on": `data-reduced-motion="true"`, feixe sem animação, 0 de 6 faíscas visíveis.
- Fumaça: Menu, Talentos e partida até a onda 15 sem erro no console.
- Capturas: `docs/qa/m8-equip-390x844.jpg`, `m8-equip-360x640.jpg`, `m8-sheet-360x640.jpg`, `m8-fuseall-390x844.jpg`, `m8-fuse-reveal-360x640.jpg`, `m8-drop-360x640.jpg`, `m8-real-drop-1.jpg`, `m8-end-run-390x844.jpg`, `m8-reduced-360x640.jpg`.

## Achados
1. **[Baixo] Revelação sem a linha "Fusão ◆◇◇ 1/3" do mockup C.** `src/ui/itemReveal.ts:85` só mostra "melhor que o equipado"/"espaço vazio". Passo: ganhar um item que já se tem → a revelação não diz quanto falta para fundir. Dono: AG02 (se o dono quiser).
2. **[Baixo] Drop do chefe aparece por cima do Fim de run já aberto.** `src/ui/index.ts:227` e `:230`: os dois eventos chegam juntos; o Fim de run fica visível (esmaecido) atrás da revelação. Funciona, mas o mockup mostra a revelação sobre a partida. Passo: vencer o chefe. Dono: AG02/AG00 decidir.
3. **[Info] Gaveta**: linhas sem comparação ("Runa inicial", "Escola") terminam com "·" (`src/ui/equipment.ts:261`); o mockup usa ▲ para runa nova. Cosmético.

## Pendências (classificação)
- T-084 (2º AudioContext), T-085 (combo sob o banner): não bloqueiam o M8; seguem no backlog.
- T-086 (anéis de raio/fogo "pneu"): cosmético, adiada pelo dono; visível na tela de Equipamentos.
- Manchinhas do `item_boots_spectral`: imperceptíveis em 128 px nas capturas; não bloqueia.
- T-033, T-043, T-060: cosméticas/adiadas pelo dono; sem relação com o M8.
- T-061 (botão de reset): continua no menu; **remover antes do M11**.
- iPhone real: não testado (só Chromium emulando 390×844/360×640 com toque).

## Não verificado
- Aparelho real (iOS/Android), som, desempenho (FPS fora do escopo).
- Efeito dos Lendários em jogo a olho (só por testes unitários).

## Roteiro curto para o dono (celular)
1. Menu → Equipamentos: 6 cartões, abas, inventário; tocar num item abre a gaveta "comparar"; Equipar troca e o antigo volta ao inventário.
2. Baú (80 de ouro): revela 1 item com a cor da raridade; o ouro cai 80.
3. Ter 3 iguais → "Fundir tudo" mostra quantas fusões e pede confirmação; resultado aparece em revelação.
4. Jogar até a onda 7: revelação "Mini-chefe derrotado" com coluna de luz, segue sozinha ou no toque. Vencer o chefe: 1–2 itens; Fim de run lista os itens.
5. Ajustes → Reduzir movimento ligado: a revelação aparece sem animação.
