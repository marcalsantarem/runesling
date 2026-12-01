# QA — M9 (validação enxuta, BRF-095 / T-102)

**Veredito: passa com ressalvas** (sem bloqueio; uma ressalva de balanceamento para o dono decidir e três achados visuais baixos).

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): **48 arquivos, 455 testes, 0 falhas**.
- Build (`tsc && vite build`): ok, PWA com 98 entradas no precache. `dist/` = **2,7 MB** (< 4 MB). `icon_arcane_flow` no atlas (`dist/assets/atlases/icons.json`).
- Versão: `package.json` 0.10.0; `src/scenes/BootScene.ts:2` lê do `package.json`.

## Partidas reais (Playwright/Chromium, `vite preview`, sem parâmetro na URL, save gravado no IndexedDB)
| Partida | Save | Tela | Resultado |
|---|---|---|---|
| A | v2 antigo sem recorde (ouro 123, 2 anéis), sem talentos, 1× | 390×844 | **Vitória** em 5:14, nível 18, 266 abates, +769 ouro, 2 itens |
| B | forte (talentos médios, `cdr` 5, Botas Épicas, itens Raros), 1,5× | 360×640 | Vitória em 5:26, nível 18, 267 abates, 2 itens |
| C | igual ao B, 1,5×, com registro da revelação | 390×844 | Vitória em 5:09, 3 itens (1 do mini-chefe, 2 do chefe) |
| D | igual ao A, sem disparar (derrota forçada) | 390×844 | **Derrota** em 1:01, "Barreira rompida", selo Novo recorde |

- **Relógio, XP e Draft**: relógio `TEMPO m:ss` no topo; Draft por nível (9 a 14 Drafts por run, o 1º entre 0:08 e 0:14). Fluxo Arcano apareceu e foi pego várias vezes (repetível).
- **Mini-chefe** "Guardião de Ferro" anunciado em 2:30–2:32 nas 4 runs com disparo; **chefe** "Senhor Obsidiana" em 5:01. Aviso em 2 linhas (rótulo + nome), sem corte em 360 e 390.
- **Drops com revelação**: o relógio fica parado com a revelação aberta (mini-chefe 2:43 → 2:43; chefe 5:09 → 5:09 por 3,5 s); fecha no toque; com 2 itens, os dois passam na mesma revelação. Fim de run abre depois da revelação.
- **Fim de run**: tempo, nível, abates, ouro e itens; selos "Novo recorde" e "Chefe vencido" (este só na vitória).
- **Recorde**: o save gravou `bestTimeSec` (314 / 326 / 309 / 61) e `bossDefeated` (true nas vitórias, false na derrota); a tela inicial mostra "RECORDE 5:14" com coroa (chefe vencido) e "RECORDE 1:01" sem coroa.
- **1,5×**: a run B levou 251 s reais para 5:26 de jogo (com pausas de Draft). FPS médio no Chromium sem GPU: **~23–24** (só anotado; não representa aparelho).
- Console sem erros nas 5 sessões.

## Regras por tempo (testes + leitura de código)
- **Recarga**: `src/data/realtime.json` `fire.cooldownSec` 2,0; `fireCooldown` = 2,0 × `cooldownMult` (`src/match/realtime.ts:44`). Mão Ligeira −4%/nível, Botas 4/6/9/12/15%, Fluxo Arcano ×0,9 por pega, piso 0,5 (`src/match/loadout.ts:99`); ligados em `src/scenes/BattleScene.ts:152` e `src/core/CombatResolver.ts:209`. Cobertos por `tests/match/loadoutCdr.test.ts` e `tests/match/realtimeEffects.test.ts:170`. Tiro guardado durante a recarga (1 na fila, vale o último): `tests/match/realtime.test.ts:122`. Em jogo, a recarga não foi cronometrada.
- **Efeitos por tempo**: queimadura 3 ticks de 1 s, Choque 2 s, atirador 8 s (`realtime.json`; testes em `tests/match/realtimeEffects.test.ts:47`, `:69`, `:86`). Anel de carga visível na funda e no atirador (capturas). Recolher ausente no HUD do tempo real (`hud-recall` invisível) e presente no modo por ondas.
- **`?modo=ondas`**: abre o jogo antigo ("ONDA 1/15", Recolher visível). Captura `m9-ondas-390x844.png`.
- **Textos**: nenhum nome/descrição em `src/data/perks.json`, `items.json` e `talents.json` cita tacada, turno ou onda; nenhum Draft mostrou essas palavras. "ONDA" só sobra em `src/ui/strings.ts:166,167,190,214`, usadas no modo por ondas.
- **Save antigo** (v2 sem `bestTimeSec`/`bossDefeated`): carregou com ouro, `bestWave`, inventário e ajustes intactos; recorde começa em 0 e grava depois da run.

## Achados
1. **[Médio — balanceamento, dono decide] Save novo vence a Cripta na 1ª run.** Partida A: sem talentos nem itens, mirando ao acaso a cada ~0,5 s, o bot venceu o chefe (nível 18, 35/35 de HP no fim da run B). O GDD §9.2 (`docs/gdd.md:547`) pede 3 a 5 runs para vencer. Números em `src/data/realtime.json` (XP, ritmo de surgimento). Dono: AG00/AG01.
2. **[Baixo] Draft e revelação do mini-chefe abrem juntos.** O abate do mini-chefe dá nível e drop no mesmo frame; a revelação fica por cima do Draft (`src/ui/index.ts:261` e `:266`). Um toque fecha a revelação e o Draft segue; nada se perde. Passo: matar o mini-chefe com a barra de XP quase cheia.
3. **[Baixo] Faixa de runas corta a 7ª runa em 360×640** (`src/ui/hud.ts:81`; captura `m9-vitoria-banner-2-360x640.png`, canto direito). Em 390×844 cabem 7.
4. **[Info] Inimigos recém-chegados ficam meio escondidos sob a faixa do topo** (número de HP cortado no limite da faixa; `m9-derrota-banner-1-390x844.png`, `m9-vitoria-hud-360x640.png`). Não atrapalha HP e ouro, que estão legíveis.
5. **[Info] Popup de combo aparece atrás do Fim de run** (`m9-vitoria-fim-360x640.png`, "COMBO ×5" sob "Itens ganhos"). Cosmético, parecido com a T-085.

## Pendências (classificação)
- T-086 (anéis "pneu"): cosmética, adiada pelo dono; não bloqueia.
- T-061 (botão "Resetar save" na tela inicial): continua lá; **remover antes do M12**.
- GDD ainda citando turnos/ondas fora do modo guardado: §2.2 (`docs/gdd.md:46`), §3.3 (`:85–93`, atirador/curandeiro/mini-chefe/chefe em turnos e ondas), §4 (`:115` "restante do turno", `:122` `onTurnEnd`), §5.3 (`:174`), §5.4 (`:177`, placar por turnos), §6 (`:203`, `:208` HUD com Onda e Recolher, `:212`), §9.2 (`:547`, meta em ondas). Em §1.2 não achei menção. Não bloqueia o jogo; é doc para o AG06/AG00.

## Não verificado
- iPhone/Android real, som, toque real (só mouse no Chromium), FPS real.
- Recarga cronometrada em jogo e ganho de cada Fluxo Arcano a olho (só testes).
- Derrota com disparos normais (a derrota foi forçada sem disparar; a run com disparos venceu).
- Efeitos dos Lendários no tempo real.

## Capturas
`m9-derrota-menu-390x844.png` (recorde com coroa), `m9-derrota2-fim-390x844.png` (derrota), `m9-derrota-banner-1-390x844.png` (partida 2:32), `m9-mini2-banner-2-390x844.png` e `m9-vitoria-banner-2-360x640.png` (aviso do chefe), `m9-mini2-draft-fluxo-390x844.png` e `m9-vitoria-draft-fluxo-360x640.png` (ícone Fluxo Arcano), `m9-mini2-reveal-1-390x844.png` e `m9-vitoria-reveal-1-360x640.png` (revelação), `m9-vitoria-fim-360x640.png`, `m9-vitoria-hud-360x640.png`, `m9-ondas-390x844.png`.

## Roteiro curto para o dono (iPhone)
1. Abrir o jogo sem parâmetro → Jogar: topo com HP, ouro e TEMPO legíveis; sem botão Recolher.
2. Disparar e soltar de novo durante a recarga: o tiro sai sozinho quando o anel enche.
3. Barra de XP cheia → Draft; pegar Fluxo Arcano 2–3 vezes e sentir a recarga mais curta.
4. ~2:30: aviso "Mini-chefe"; ao matá-lo, a revelação para o relógio e fecha no toque.
5. 5:00: aviso do chefe em 2 linhas; vencer → Fim de run com tempo, nível, abates, "Novo recorde" e "Chefe vencido"; Menu mostra RECORDE com coroa.
6. Abrir com `?modo=ondas`: jogo antigo com ONDA 1/15 e Recolher.
