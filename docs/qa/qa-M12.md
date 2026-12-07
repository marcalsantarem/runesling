# QA — M12 (validação enxuta, BRF-166 / T-170)

**Veredito: passa com ressalvas.** Mata Sombria completa e liberada só após o Rei Gosma, com os 4 inimigos novos, Urso (investida) e Presa Velha (uivo chama 2 lobos); arenas por fase com os elementos e a arte nova; abertura da fase, AUTO, 2×/4× com desbloqueio; "POR TIRO" no menu e no HUD; save antigo intacto; a campanha do bot fecha os dois capítulos na meta. As ressalvas são de documentação (GDD) e visuais menores; nada bloqueia. **Pendência visual (dono):** os clareamentos do tronco/arbusto da Mata e do miolo dos portais (T-164) ainda aguardam aprovação.

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): **76 arquivos, 700 testes, 0 falhas** (M11: 589).
- Build (`tsc && vite build`): ok, PWA com 102 entradas no precache (3,07 MB). `dist/` = **3,3 MB**.
- Versão: `package.json` **0.13.0**.

## Simulador (`npm run sim:campaign -- --runs 20 --seed 1 --until darkwood_10 --out m12-campanha-t170`)
Relatório: `docs/qa/sim/m12-campanha-t170.txt` (20 campanhas, 4 processos, 96 s). 20/20 fecham os dois capítulos.

| Medida | Meta | T-167 (60 camp.) | T-170 (20 camp.) |
|---|---|---|---|
| Runs Cap. 1 | 30–40 | 33,8 (22–46) | **34,5** (mediana 35; 26–46; 2,24 h) |
| Runs Cap. 2 (do fim do Cap. 1) | 30–40 | 35,5 (12–99) | **34,4** (mediana 34; 14–97; 1,80 h) |
| Ouro/min Cap. 1 / Cap. 2 | 35–45 / — | 36,0 / 64,0 | 35,9 / 65,6 |
| Tentativas G5 / G10 | 3–4 / 6–8 | 3,72 / 9,88 | 3,15 / 10,50 |
| Tentativas MS5 / MS10 | picos | 4,98 / 8,63 | 4,00 / 8,60 |

Rei Gosma acima de 6–8 e ouro sobrando no Cap. 2: já classificados para o M14 (T-176, T-177; decisões 138 e 141).

## Partidas reais (Chrome headless via CDP, `vite` dev)
Save máximo (decisão 133) e 4×; HP mantido cheio por script nas fases de chefe para chegar ao chefe; em `darkwood_10` "não vencida" o piloto do AUTO foi ligado por script (o botão some, como deve).

| Item | Resultado |
|---|---|
| Abertura (128) | Treino 1: "FASE 1 · CAMPO DE TREINO" ~1,2 s com relógio em 0:00 e sem nascimentos; 1º inimigo com 1,0 s. Mata 10: faixa "CHEFE · FASE 10 · MATA SOMBRIA". HUD com "Treino 1", "Gosmas 10", "Mata 5", "Mata 10" ao lado do relógio |
| AUTO (129, 132) | Some em fase não vencida; toque liga/desliga; arrastar desliga na hora; fica ligado na partida seguinte; 4 runas escolhidas sem abrir o Draft; sorteio uniforme coberto por `tests/match/autoplay.test.ts:63` |
| Velocidade (130, 131) | Fase não vencida: botão travado em 1×. Capítulo concluído: ciclo 1×→2×→4×→1×. 1ª vitória na Mata 10: "Velocidade 4× desbloqueada!" (`m12-mata10-fim-4x`); save com `runSpeed` 4 |
| Cap. 2 (134, 135, 140) | `darkwood_1` TRANCADA com `forest_10` não vencida e NOVA após vencê-la. Mata 5: Urso, 7 avisos + 7 investidas, vitória 4:45. Mata 10: javali, lobo, corvo (x 34–326), texugo (148–179 `enemy:burrow`), Presa Velha com 12–20 uivos de 2 lobos; vitória 6:55 e 8:03 |
| Arenas (139) | Elementos batem com `src/data/arenas.json` (ex.: Mata 10 com 2 pedras e portal; Mata 9 com bumper móvel, parede-bumper, tronco, arbusto e portal), todos com a arte nova |
| Mira (T-175) | Mata 9: a linha quica no tronco e atravessa o arbusto (`m12-mira-mata9-elementos`) |
| ORBES × POR TIRO (138) | Menu "ATRIBUTOS INICIAIS · POR TIRO 3" e HUD "POR TIRO" batem |

Console sem erros nem avisos em todas as sessões.

## GDD × `src/data/`
Bate: Cap. 2, inimigos e chefes (`docs/gdd.md:75` × `src/data/enemies.json`, `stages.json`); chefe 1 item + 40% de 2º item a 75/19/6% e mini-chefe 85/13/2% (`docs/gdd.md:167-168` × `src/data/items.json:34-55`).

## Save antigo (formato v0.12.0)
Save v2 com ouro 1.234, talentos 6/5/2/3/2/2, 13 fases vencidas, itens equipados (Cajado Raro, Anel Incomum) e inventário (Cajado Fogo ×2, Orbe Incomum), recorde 6:09, `runSpeed` 2 e sem `autoPlay`: tudo intacto; Mata 1 aparece NOVA; o 1º save novo grava `autoPlay: false`.

## Telas (390×844 e 360×640)
Menu, mapa (4 cabeçalhos: Cap. 0, Cap. I, Cap. II, Fase extra), talentos, itens, HUD e Fim de run sem rolagem horizontal (`scrollWidth` = largura).

## Achados
1. **[Baixo, doc] GDD não acompanha o M12.** `docs/gdd.md:103-111` (§3.4) ainda lista portais como "Expansões Planejadas" e não tem parede-bumper/multiplicadora/aceleradora, bumper móvel, caixote, tronco/pedra/arbusto (139); `docs/gdd.md:40` diz "1× / 2×" sem 4× e desbloqueio (130, 131), sem AUTO (129, 132) e sem a abertura da fase (128). Dono: AG06.
2. **[Baixo, visual, temporário] "Save máximo" cobre o "RECORDE"** no canto superior direito do menu quando há recorde (`src/ui/menu.ts:345`, `top: 18px`, sobre `.rs-record` de `:183`); visto em 390 e 360 (`m12-menu-save-v012-390x844.png`). Sai antes do M15 com o botão. Dono: AG02.
3. **[Observação] Faixa da abertura.** Fase normal usa a fita escura (`is-defeat`, `src/ui/hud.ts:192`), vinho escuro; a de chefe é vermelha viva com "CHEFE". Distingue, mas as duas são avermelhadas; o dono decide se a normal deveria ser outra cor.
4. **[Observação] 1ª vitória no chefe do capítulo** mostra só "Velocidade 4× desbloqueada!" (o 2× também libera ali). Coerente; anotar se o dono quiser as duas linhas.

## Pendências fora de marco (classificação)
- T-176 (ouro sobrando no Cap. 2) e T-177 (`hpMult` do Cap. 2 oscilando por causa do bot): M14; confirmados de novo (65,6 ouro/min no Cap. 2). Não bloqueiam.
- M14 (127): perfis P1–P4, Rei Gosma (10,5 tentativas; 0% na 1ª). Não bloqueiam.
- Clareamentos da Mata (tronco/arbusto) e do miolo dos portais: aguardam o dono (T-164). Não bloqueiam.
- T-061 (Resetar) e Save máximo (133): temporários, remover antes do M15. T-086: adiada pelo dono.

## Não verificado
- iPhone/Android real, toque real, som, FPS.
- Vitória real sem HP mantido por script; derrota em chefe do Cap. 2; Mata 1–4 e 6–8 jogadas (só dados e capturas T-164).
- Mensagem "Velocidade 2× desbloqueada!" na tela (coberta por `tests/ui/runSpeed.test.ts`); zigue-zague do corvo só pela faixa de x e pelos testes da T-165.
- Linha de mira com portal, caixote e paredes especiais no navegador (só nos testes `tests/match/aimElements.test.ts`).
- Save gravado de fato pelo app v0.12.0 (o save foi montado no mesmo formato v2).

## Capturas (`docs/qa/`)
`m12-intro-treino1-390x844.png`, `m12-intro-chefe-mata10-390x844.png`, `m12-menu-save-v012-390x844.png`, `m12-talentos-save-v012-390x844.png`, `m12-mapa-mata-trancada-360x640.png`, `m12-mira-mata9-elementos.png`, `m12-mata5-urso-360x640.png`, `m12-mata10-arena-360x640.png`, `m12-mata10-presa-velha-390x844.png`, `m12-mata10-fim-4x-360x640.png`.

## Roteiro curto para o dono (celular)
1. Abrir com o save atual: ouro, talentos e itens iguais; no mapa aparecem 4 títulos e a Mata Sombria (liberada se o Rei Gosma já caiu).
2. Entrar numa fase: faixa "FASE N" por ~1,5 s com o relógio parado; nome curto da fase ao lado do relógio.
3. Fase já vencida: tocar AUTO (atira e escolhe runas sozinho); arrastar desliga. Velocidade: 2× em fase vencida, 4× em capítulo concluído.
4. Mata 5 (Urso investe) e Mata 10 (Presa Velha uiva e chama lobos): sentir a dificuldade.
5. Olhar as arenas (paredes coloridas, bumper que anda, caixote, tronco/pedra/arbusto, portal) e a linha de mira quicando no tronco.
6. Aprovar ou não os clareamentos do tronco/arbusto e do miolo dos portais; o botão "Save máximo" cobre o recorde (achado 2).
