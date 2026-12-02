# QA — M10 (validação enxuta, BRF-123 / T-112)

**Veredito: passa com ressalvas.** Mapa, desbloqueio, fases, chefes, fim do tempo, "Próxima fase" e save antigo funcionam. Uma ressalva média de arte (o chão do Campo das Gosmas não aparece) e uma de texto (revelação diz "CHEFE DERROTADO" em fase sem chefe); o resto é baixo.

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): **59 arquivos, 540 testes, 0 falhas**.
- Build (`tsc && vite build`): ok, PWA com 101 entradas no precache (2,78 MB). `dist/` = **3,0 MB**.
- Versão: `package.json` 0.11.0.

## Partidas reais (Playwright/Chromium, 2×, `vite` dev para ler o estado da cena; mapa e save antigo no `vite preview`)
| Fase | Save | Tela | Resultado |
|---|---|---|---|
| Treino 1 | sem talentos/itens | 390×844 | Vitória 2:30; 3 dicas (mirar, recarga, XP/Draft); **sem item**; "Próxima fase" presente; "Jogar de novo" abriu `training_1` |
| Treino 2 (rejogo, Treino 3 já liberada) | forte | 360×640 | Vitória 2:30; **sem "Próxima fase"**; "Jogar de novo" abriu `training_2`; sem bônus de 1ª vitória |
| Treino 3 | forte | 360×640 | Dois anéis ×2 (x 76/284), sem bumpers/pilar; Boneco-Mestre 3:00; vitória 3:09, **1 item**; seleção pulou para Gosmas 1 |
| Gosmas 4 (sem chefe) | forte | 390×844 | 3:00 → "DERROTE OS INIMIGOS RESTANTES" com 1 vivo; 0 nascimentos depois; vitória com arena vazia; 1 item; "Próxima fase" abriu `forest_5` |
| Gosmas 5 | forte | 390×844 | Cogumelo-Avô em 4:00; anéis aos 6 s (ver achado 3); nuvem a 2/3 do HP matou 5 cogumelos de uma vez; vitória 4:19/4:28; 2 itens |
| Gosmas 6 | forte, sem disparar 60–125 s | 390×844 | Espinhoso para em y 258 (160 px da Barreira) e atira: intervalos 3,84–4,17 s de jogo, −1 HP por tiro |
| Gosmas 10 | forte | 360×640 | Rei Gosma em 5:00; vitória 5:20, nível 14, 278 abates, 1 item; seleção pulou para a Cripta |

- Console sem erros em todas as sessões.
- **10% maiores** (115/113): raio em jogo = base × 1,1 (Gosma 16→17,6; Rei Gosma 34→37,4; `rules.json` `enemyScale` 1,1). **Velocidade**: Espinhoso medido ~9,0 px/s (7 × 1,3) e Cogumelo-Avô 5,74 px/s (5 × 1,15).
- **Mapa**: 14 nós na ordem Cap. 0 (3) → Cap. 1 "Campo das Gosmas" (10) → Cripta extra; save novo só com Fase 1 liberada; toque em fase trancada não muda a seleção.
- **Fim de run**: em 360×640 o "Menu" termina em 607 px (com 1 item) e em 390×844 em 822 px (com 2 itens); nada cortado.
- **Save antigo (v0.10.0, sem `stages`)**: ouro, talentos, itens, ajustes e recorde intactos; Cripta "VENCIDA" e selecionada; Campo de treino Fase 1 "NOVA" (decisões 96 e 102).
- **Arte**: bonecos, Gosmas, Cogumelo, Espinhoso, Cogumelo-Avô e Rei Gosma com sprite próprio (atlas `enemies`); chão do treino ok. Chão do Cap. 1: ver achado 1.

## Achados
1. **[Médio] O chão do Campo das Gosmas não carrega; as fases usam o chão da Cripta.** `src/data/stages.json:134` (e seguintes) pede `floor_slime_field`, que existe em `public/assets/tiles/`, mas não está em `OPTIONAL_ASSETS` (`src/core/assetManifest.ts:31-33`, só `floor_training` e `floor_forest`). `floorTextureFor` cai no `floor_crypt` (`src/scenes/views/sprites.ts:113`). Passo: abrir qualquer Gosmas N; captura `m10-f4-hud-390x844.png`. Dono: AG08/AG07.
2. **[Baixo] A revelação do item em fase sem chefe diz "CHEFE DERROTADO".** O drop da vitória por tempo usa a fonte `boss` (`src/match/Match.ts:216`), e o rótulo vem de `reveal.src.boss` (`src/ui/strings.ts:168`). Passo: vencer Gosmas 1–4 ou 6–9; captura `m10-f4-reveal-390x844.png`. Dono: AG01/AG02.
3. **[Baixo] O Cogumelo-Avô brota 2 cogumelos por anel, não 4, enquanto está no alto.** Com o chefe em y < 52, as 4 posições ficam presas em `minY` (`src/match/enemyRealtime.ts:94` e `:101`) e se sobrepõem em pares. Medido: +2 aos 246 s e aos 258 s, nada aos 252 s. Dono: AG01.
4. **[Baixo, T-113 aberta] Chefes ainda nascem sob a faixa do topo.** `spawnFixed` ignora o `y` de `fixedSpawnPos` e usa `-raio` (`src/match/realtime.ts:249`). O chefe fica uns 6 s de jogo meio escondido sob o topo e sobre a barra de XP (`m10-f5b-chefe-390x844.png`, `m10-f10-chefe-360x640.png`). O item 5 do briefing ("chefes sem nascer sob o HUD") **não está atendido**.
5. **[Baixo] Ícones avulsos sem `?v=`**: `src/ui/dom.ts:231` (`item_*`, `icon_*` pedidos sem versão no build). Mesmo caso da T-121 (`index.html:47`, que continua sem `?v=`). Os assets do jogo (`tiles`, `atlases`) levam `?v=`.

## Pendências fora de marco (classificação)
- T-086 (anéis "pneu"): cosmética, adiada pelo dono; não bloqueia.
- T-113 (Draft + revelação juntos, 7ª runa em 360, chefes sob o topo, combo atrás do Fim de run): a parte dos chefes foi confirmada aqui (achado 4). Vale fazer no M11.
- T-114 (GDD com turnos/ondas): doc; não bloqueia.
- T-118 (esteira de arte para chão tileável): risco de desfazer os chãos com `assets:all --force`; fazer antes da arte do Cap. 2 (M12).
- T-121 (`ui_map_bg` sem `?v=`): continua; juntar com o achado 5.
- T-061 ("Resetar save" na tela inicial): continua lá (`m10-mapa-fresh-360x640.png`); **remover antes do M15**.

## Não verificado
- iPhone/Android real, toque real, som, FPS.
- Gosmas 1–3 e 7–9, Treino 2 com save novo, a Cripta como extra (só no mapa), derrota em fase com chefe.
- Divisão do Rei Gosma em 2 Gosmas Grandes ao morrer (venceu, mas não rastreei).
- O nome da fase no banner do início da run.

## Capturas (`docs/qa/`)
`m10-mapa-fresh-360x640.png`, `m10-mapa-old-390x844.png`, `m10-mapa-old-cripta-390x844.png`, `m10-t1-restantes-390x844.png`, `m10-t1-fim-390x844.png`, `m10-rp-fim-360x640.png` (sem "Próxima fase"), `m10-t3-hud-360x640.png` (anéis 2×), `m10-t3-fim-360x640.png`, `m10-f4-*` (chão da Cripta, restantes, revelação, fim), `m10-f5b-chefe/fim`, `m10-f6-fim-360x640.png`, `m10-f6d-t110-390x844.png` (Espinhosos), `m10-f10-chefe/fim-360x640.png`.

## Roteiro curto para o dono (iPhone)
1. Tela inicial: Capítulo 0 (3 fases), Campo das Gosmas (10) e Cripta no fim; só a próxima fase aberta.
2. Treino 1: 3 dicas; aos 2:30, "Derrote os inimigos restantes"; vitória só com a arena vazia; sem item; "Próxima fase" abre a Fase 2.
3. Rejogar uma fase já vencida: só "Jogar de novo" e "Menu"; o botão repete a mesma fase.
4. Treino 3: dois anéis ×2 e o Boneco-Mestre; 1 item.
5. Gosmas 5: o Cogumelo-Avô brota cogumelos e solta a nuvem a 2/3 do HP. Gosmas 6: o Espinhoso para no meio e atira mais ou menos a cada 4 s.
6. Conferir o chão do Campo das Gosmas (hoje sai o da Cripta, achado 1) e o chefe entrando sob o topo (achado 4).
