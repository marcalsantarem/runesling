# QA — M11 (validação enxuta, BRF-145 / T-144)

**Veredito: passa com ressalvas.** Monstro visível desde o 1º segundo, Orbes no máximo 2 (300/600) com save antigo caindo de 3 para 2 sem reembolso, bônus de vitória +30, áreas mais fracas e mais raras, resistência de área em escudo e chefes, e a campanha do bot fecha o Cap. 1 em 32 runs. As ressalvas são de documentação e uma de texto da tela inicial; nada bloqueia.

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): **61 arquivos, 589 testes, 0 falhas** (M10: 540).
- Build (`tsc && vite build`): ok, PWA com 101 entradas no precache (2,79 MB). `dist/` = **3,0 MB**.
- Versão: `package.json` **0.12.0**.

## Simulador (`npm run sim:campaign -- --runs 20 --seed 1 --out m11-campanha-t144`)
Relatório: `docs/qa/sim/m11-campanha-t144.txt` (20 campanhas, 4 processos, 62 s). Todas fecham o Cap. 1.

| Medida | Meta | T-153 (120 camp.) | T-144 (20 camp.) |
|---|---|---|---|
| Runs para fechar o Cap. 1 | 30–40 | 32,1 (23–48) | **32,1** (mediana 33; 24–40) |
| Horas | ~2–2,5 | 2,03 | 2,06 |
| Ouro Cap. 0 / chegada G5 / chegada G10 | 230–280 / 700–900 / 2.000–2.800 | 272 / 816 / 2.489 | 272 / 824 / 2.427 |
| Ouro por minuto (Cap. 1) | 35–45 | 36,3 | 36,5 |
| Talentos / baús | ~80/20 | 81/19 | 81/19 (7,5 baús); itens 19,4 |
| Tentativas G5 / G10 | 3–4 / 6–8 | 3,58 / 8,08 | 3,40 / 8,80 |

Perfis P1–P4 fora da meta: aceitos (decisão 127), não refeitos aqui.

## Partidas reais (Chrome headless via CDP, `vite` dev, 2×)
O tiro foi dado por script (`match.launch` mirando o inimigo mais baixo), não por arrasto; o Draft foi escolhido clicando no 1º botão da tela.

| Fase | Save | Tela | Resultado |
|---|---|---|---|
| Treino 1 | sem talentos/itens, 1ª vitória | 360×640 | Inimigo em y 54 (r 19) com o relógio em 1,2 s; vitória 2:30, 54 abates, **+83 = round(54 × 0,5) + 30 + 26 (1ª vitória)** |
| Gosmas 1 | forte (save v0.11 migrado) | 390×844 | Inimigo visível em 1,1 s (`m11-f1-inicio`); "POR TIRO 3" (1 + 2 Orbes); vitória 3:00, +87, 1 item |
| Gosmas 5 | forte | 390×844 | Cogumelo-Avô aos 4:00 **dentro da arena** (`m11-f5-chefe`), `aoeResist` 0,5; vitória 4:58, +213 |
| Gosmas 10 | forte | 360×640 | Rei Gosma aos 5:00 dentro da arena (`m11-f10-chefe`), `aoeResist` 0,5; vitória 6:09, nível 15, 288 abates, **+458 = 328 + 30 + 100 (1ª vitória)**; "Próxima fase" presente; "Menu" termina em 600 px |

- Console sem erros nem avisos em todas as sessões.
- **Monstro desde o 1º segundo (116):** nas 4 fases o 1º inimigo já está dentro da arena com o relógio em 1,1–1,2 s (a amostragem começa ~0,4 s após "Jogar"). O achado 4 do M10 (chefe sob o topo) está resolvido.
- **Áreas (125):** dados conferidos (`src/data/perks.json`: Raio em Cadeia 75→56% e 155→116 px; Sobrecarga 85→64% e 92→69 px; Impacto Flamejante 45→34% e 60→45 px; Detonação 1,5→1,13× e 74→56 px; todas com `draftWeight` 0,5). Ofertas vistas: 8 runas de área em 45 (18%; sorteio uniforme daria ~25%). `aoeResist` 0,5 em escudo, bonecos de escudo/mestre, Javali e todos os chefes/mini-chefes (`src/data/enemies.json`), aplicada em `src/core/CombatResolver.ts:362-363`.
- **Orbes (124, 126):** save v0.11.0 com `balls` 3, ouro 1.234 → tela mostra "NV. 2/2 MÁX", ouro 1.234 (sem reembolso), run com 4 orbes no estado; no 1º save novo o nível gravado vira 2. Save novo: custo 300 no nível 0 (`m11-talentos-360x640`); 600 no nível 1 pelo dado.
- **Cobiça:** texto "+15% de ouro por nível." no menu de talentos.
- **Save antigo (v0.11.0):** ouro, talentos (Forja 8 → próximo 217, Barreira 8 → 196, Olho 4 → 142, Cobiça 3 → 119, Mão 4 → 180, batem com a fórmula), itens equipados e no inventário, fases vencidas, fase selecionada (Gosmas 10) e recorde intactos.
- **Telas:** menu e talentos em 360×640 e 390×844 sem rolagem horizontal (`scrollWidth` = largura); Fim de run cabe nas duas.

## GDD §5.1 × `src/data/`
Bate: `goldMult` 0,5 e Cobiça 0,075 (`rules.json:24`, `talents.json`), bônus 30 (`rules.json:23`), baú 110 e 75/19/6% no baú e na vitória (`items.json:40-57`), e os 6 talentos (efeito, nível máx., custo base e passo). `firstWinGold` fica por conta do `stages.json`, como o GDD diz.
**Falta no GDD:** a tabela `dropOdds.miniboss` **85/13/2%** (`src/data/items.json:35-39`), usada no drop do mini-chefe (`src/match/Match.ts:235-236`; o briefing a chama de "raridades da derrota"), e a chance de 2º item do chefe (`bossDrops.extraChance` 0,4). Ponto de inserção: `docs/gdd.md:166`.

## Achados
1. **[Baixo] Tela inicial e HUD contam orbes diferente.** "ATRIBUTOS INICIAIS · ORBES" mostra `runStart.orbs` + Orbes (2 com save novo, 4 com Orbes 2; `src/ui/menu.ts:519`), e o HUD mostra "POR TIRO" = `baseOrbs` 1 + Orbes (1 e 3; `src/match/realtime.ts:136`). Com o Orbes a 300/600 o jogador compara os dois. Passo: save novo, olhar o menu (2) e começar uma fase (POR TIRO 1). Não é do M11 (vem da T-091). Dono: AG02/AG04.
2. **[Baixo, doc] `docs/balanceamento-m11.md:6`** ainda lista Orbes 75/300/675 (hoje 300/900 acumulado), e o "Não verificado" (`:175`) diz que o texto da Cobiça e o GDD §5.1 não foram atualizados (a T-148 já fez). Dono: AG04.
3. **[Baixo, doc] `docs/backlog.md:27`, `:28` e `:30`**: T-113, T-118 e T-114 seguem "a fazer" na tabela Fora de marco, mas estão "feita" no M11 (`:207-210`). Dono: AG00.
4. **[Observação] Rei Gosma.** Na campanha, 1ª tentativa 0% (20 camp.) / 3% (120 camp., T-153) contra a meta 8–15%, e tentativas 8,8 / 8,1 contra 6–8. Para o bot `medio`, o Rei é um muro (8 de 20 vencem em 200 runs; `docs/balanceamento-m11.md`, seção T-153). Vale o dono sentir no celular.

## Pendências fora de marco (classificação)
- T-086 (anéis "pneu"): cosmética, adiada pelo dono; não bloqueia.
- M14 (decisão 127): refazer P1–P4 a partir das chegadas da campanha; proposta de P2 com 4 espaços e recalibrar a Gosmas 5 (`docs/balanceamento-m11.md`); Gosmas 8–9 com P3 acima da meta e Cripta muito sensível ao `hpMult`. Não bloqueiam o M11 (a campanha está na meta). Juntar o achado 1 se o dono quiser.
- T-061 ("Resetar save" na tela inicial): continua (`m11-menu-360x640.png`); remover antes do M15.

## Não verificado
- iPhone/Android real, toque e arrasto reais, som, FPS.
- Mira por arrasto (o tiro foi por script); derrota em fase com chefe; Cripta; Gosmas 2–4 e 6–9.
- Drop do mini-chefe e as raridades na prática (só os dados); 1º Draft até 0:20.
- Proporção de runas de área com amostra grande (só 45 ofertas; o peso tem teste na suíte).
- Divisão do Rei Gosma ao morrer.

## Capturas (`docs/qa/`)
`m11-t1-inicio/fim-360x640.png`, `m11-f1-inicio-390x844.png` (monstro em 0:02), `m11-f5-chefe/fim-390x844.png`, `m11-f10-chefe/fim-360x640.png`, `m11-talentos-old-390x844.png` (save v0.11: Orbes 2/2 MÁX), `m11-talentos-360x640.png` (Orbes 300), `m11-menu-360x640.png`, `m11-menu-390x844.png`.

## Roteiro curto para o dono (celular)
1. Abrir com o save atual: o ouro e os talentos são os mesmos; se tinha Orbes 3, aparece "2/2 MÁX" e o ouro não muda.
2. Talentos: Orbes custa 300 (depois 600); Cobiça diz "+15% de ouro por nível".
3. Começar qualquer fase: já há monstro na arena no 1º segundo.
4. Draft: runas de área (Raio em Cadeia, Sobrecarga, Impacto Flamejante, Detonação) aparecem menos e batem menos; em chefes e escudos o dano de área é metade.
5. Vencer uma fase: "OURO GANHO" = ouro da run + 30 (+ bônus da 1ª vitória).
6. Gosmas 5 e Gosmas 10: chefe entra visível; sentir se o Rei Gosma está duro demais (achado 4).
