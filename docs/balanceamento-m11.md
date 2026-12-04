# Balanceamento M11 — metas (T-138, AG04)

Metas que o bot (decisão 117) deve bater por fase. Dificuldade **puxada** (decisão 118): Cap. 0 é tutorial; Cap. 1 exige farm a partir da fase 5; Rei Gosma (fase 10) bem difícil. Escopo: decisão 119. Substitui, para os Caps. 0–1, a meta por ondas do GDD §9.2 (escrita antes do tempo real, decisões 80–81).

## Base de cálculo (dados atuais)
- **Talento:** custo do nível n+1 = `baseCost + n · costStep` (`src/meta/formulas.ts`). Acumulado (níveis 1/2/3/4/5), valores da T-141: Forja (`atk`) 25/74/147/244/365; Barreira (`hp`) 20/62/126/212/320; Orbes (`balls`) 75/300/675; Olho (`crit`) 30/88/174; Cobiça (`gold`) 35/98/189; Mão Ligeira (`cdr`) 40/115/225.
- **XP = ouro base de abate** (`xp.perGold` 1, sem Cobiça). Nível L→L+1 custa `6 + 4(L−1)`; acumulado para nível 2/4/6/8/10/12: 6/30/70/126/198/278. **Drafts = nível final − 1.**
- **Ouro da run** = round(ouro de abate × `goldMult`) + 30 na vitória (`victoryGoldBonus`, sem Cobiça, decisão 17); `goldMult` = 0,5 + 0,075/nível de Cobiça (T-153) (+15% do base por nível). Guardado na vitória e na derrota; 1ª vitória soma `firstWinGold`. Baú = 110 de ouro, 1 item (`chest` 75/19/6%).
- Estimativa de abates = duração ÷ intervalo médio de nascimento (`fases-m10.md`); ouro médio por abate ~1 (Cap. 0), ~1,3–1,7 (Cap. 1).

## Perfis de save do bot

| Perfil | Quando | Ouro total ganho | Talentos (níveis) | Itens |
| :--- | :--- | :--- | :--- | :--- |
| **P0 novo** | 1ª run do jogo | 0 | nenhum | 0 |
| **P1 pós-Cap. 0** | chega na Gosmas 1 | ~250 | atk 2, hp 2, balls 1, crit 1 (~230) | 1 comum (Boneco-Mestre) |
| **P2 meio do Cap. 1** | chega na Gosmas 5 | ~800 | atk 4, hp 4, balls 1, crit 2, gold 1, cdr 1 (~640) + 1 baú | ~6 (1 incomum por fusão ou drop) |
| **P3 fim do Cap. 1** | chega na Gosmas 10 | ~2.400 | atk 6, hp 6, balls 2, crit 3, gold 2, cdr 3 (~1.600) + ~4 baús | ~14 (2–3 incomuns, ≤1 raro) |
| **P4 farm do Rei** | após farmar 9/10 | ~3.400 | atk 8, hp 8, balls 2, crit 4, gold 3, cdr 4 (~2.500) + ~6 baús | ~18 (4 incomuns, 1 raro) |

Regra de compra do bot (revista na T-141): segue a trilha P1→P4, comprando o talento mais barato entre os que estão abaixo do próximo perfil (Orbes incluso); baú (110) enquanto os baús forem ≤20% do gasto. Itens: funde trios e equipa o de maior raridade por espaço. Custos dos perfis com os dados da T-141: P1 ~241, P2 ~694, P3 ~1.757, P4 ~2.795 em talentos.

## Metas por fase

Tolerância do bot: ±5 pp na vitória; ±1 nível; ±20% no ouro. "Tentativas" = média até a 1ª vitória com o perfil de chegada evoluindo (farm incluso).

| Fase | Perfil de chegada | Vitória 1ª tentativa | Tentativas até vencer | Nível final (vitória) | Ouro da run (vitória, sem 1ª vit.) | Drop |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Treino 1 | P0 | ≥97% | 1,0 | 4 | ~50 | 0 |
| Treino 2 | P0 (+compras) | ≥95% | 1,0 | 4–5 | ~55 | 0 |
| Treino 3 | P0 + 2–3 talentos | ≥93% | 1,1 | 5–6 | ~95 (+15 chefe) | 1 |
| Gosmas 1 | P1 | 85–90% | 1,1–1,2 | 6 | ~80 | 1 |
| Gosmas 2 | P1+ | 75–85% | 1,2–1,3 | 6–7 | ~90 | 1 |
| Gosmas 3 | P1+ | 65–75% | 1,4–1,5 | 7 | ~110 | 1 |
| Gosmas 4 | ~P2− | 55–65% | 1,6–1,8 | 7–8 | ~120 | 1 |
| **Gosmas 5** (Cogumelo-Avô) | P2 | **25–35%** | **3–4** (farm) | 9 | ~190 (+25 chefe) | 1–2 |
| Gosmas 6 | P2+ | 40–50% | 2–2,5 | 8–9 | ~150 | 1 |
| Gosmas 7 | P2+ | 35–45% | 2,5–3 | 9 | ~170 | 1 |
| Gosmas 8 | entre P2 e P3 | 30–40% | 3 | 9–10 | ~190 | 1 |
| Gosmas 9 | ~P3− | 25–35% | 3–4 | 10 | ~210 | 1 |
| **Gosmas 10** (Rei Gosma) | P3 | **8–15%** | **6–8** (farm) | 12–13 | ~320 (+35 chefe) | 1–2 |
| Gosmas 10 (controle) | P4 | 35–45% | — | 12–13 | ~350 | 1–2 |
| **Cripta** (extra) | P4 | 10–20% | 6–10 | 13–14 | ~380 | 1–2 |

Controles negativos (o bot deve confirmar): **P0 na Gosmas 5 ≤5%**, **P1 na Gosmas 10 ≤2%**, **P0 na Cripta ≤1%** (decisão 98), **P2 na Gosmas 10 ≤5%**. Derrota típica nas fases 5–10: chega a 60–80% do tempo e leva ~50–60% do ouro de uma vitória.

## Metas de economia

| Item | Meta |
| :--- | :--- |
| Ouro ganho no Cap. 0 (3 vitórias) | 230–280 → 4–6 níveis de talento |
| Ouro ganho até chegar na Gosmas 5 | 700–900 |
| Ouro ganho até chegar na Gosmas 10 | 2.000–2.800 |
| Runs totais para fechar o Cap. 1 (P0 → vitória no Rei) | 30–40 (~2–2,5 h) |
| Ouro por minuto (Cap. 1, média com derrotas) | 35–45 |
| Fatia gasta em talentos / baús | ~80% / ~20% |
| Itens ao fim do Cap. 1 | 14–18; 1º incomum até a Gosmas 5; 1º raro até a Gosmas 10 |
| Drafts por run | Cap. 0: 3–5; Gosmas 1–4: 5–7; 6–9: 7–9; chefes 5 e 10: 8 e 11–12 |
| 1º Draft | até 0:20 em qualquer fase (6 XP) |

## O que o bot mede (por fase × perfil, ≥1.000 runs)
% de vitória, tempo médio de derrota, nível final, ouro da run, abates, HP restante da Barreira na vitória. Ajuste nesta ordem: `hpMult` e `spawn` da fase → HP/ATK do chefe → ouro por abate/`firstWinGold` → custos de talento → `xp`.

## Ajuste de combate (T-140)
Bot humano com a reação corrigida fora do repo (bug em `scripts/sim/bot.ts:183-184`, ver `docs/qa/sim/m11-combate.txt`), 100 partidas, seed 1. Alavanca: `hpMult` da fase (1ª da ordem acima) e HP do chefe; ritmo, velocidade e dano sem mudança.

| Dado | Antes | Depois | Vitória (perfil): antes → depois |
| :--- | :--- | :--- | :--- |
| `forest_1.hpMult` | 0,6 | 4,7 | P1: 100% → 89% |
| `forest_2.hpMult` | 0,65 | 4,9 | P1: 100% → 80% |
| `forest_3.hpMult` | 0,65 | 6,3 | P1: 100% → 71% |
| `forest_4.hpMult` | 0,7 | 8,7 | P1/P2: 100/100% → 33/90% |
| `forest_5.hpMult` | 0,75 | 8,7 | P2: 100% → 35% (P0: 0%) |
| `forest_6.hpMult` | 0,75 | 11,6 | P2: 100% → 45% |
| `forest_7.hpMult` | 0,8 | 12,9 | P2: 100% → 37% |
| `forest_8.hpMult` | 0,8 | 13,0 | P2/P3: 100/100% → 4/80% |
| `forest_9.hpMult` | 0,85 | 13,5 | P2/P3: 100/100% → 2/81% |
| `forest_10.hpMult` + Rei Gosma `hpMult` | 0,9 + 8,0 | 13,5 + 13,9 | P3: 100% → 11%; P4: 100% → 32%; P1/P2: 0% |
| `crypt_obsidian.hpMult` | (×1) | 13,7 | P4: 100% → 12%; P0: 0% |

Fora da meta: Gosmas 9 com P3 puro (81%; meta 25–35%). A curva monótona de `hpMult` (decisão 103) e "Cripta > fase 10" com os inimigos da Cripta presos ao GDD limitam a fase 9 a ≤ 13,7. Efeito colateral: P0 faz 0% em todo o Cap. 1 (precisa dos talentos do Cap. 0).

## Ajuste de economia (T-141)
Medido por uma **campanha do bot** (P0 → vitória no Rei Gosma, refazendo a fase atual até vencer, compra pela regra acima; 120 campanhas, habilidade padrão): `docs/qa/sim/m11-economia-campanha.txt`. Combate conferido com os perfis fixos em 1.000 partidas: `docs/qa/sim/m11-economia-1000.txt`.

| Dado | Antes | Depois | Por quê |
| :--- | :--- | :--- | :--- |
| `rules.runStart.goldMult` | 1,0 | 0,45 | ouro de abate ~2× a meta; não mexe no XP (XP usa o ouro base) |
| `talents.gold.effect.perLevel` | 0,15 | 0,0675 | mantém "+15% de ouro" sobre o novo base |
| `rules.victoryGoldBonus` | 60 | 30 | com 60, o Cap. 0 passa de 280 só com bônus (GDD §5.1 e decisão 17 citam +60: **pede decisão**) |
| `firstWinGold` Treino 1/2/3 | 25/25/30 | 20/20/24 | Cap. 0 em 230–280 (24 por 3:00, proporcional à duração) |
| `training_dummy_shield.gold` / `boss_training_dummy.gold` | 2 / 15 | 1 / 10 | Cap. 0 com nível 5/5/6 (Drafts 4/4/5; antes 5/5,6/7) e menos ouro |
| `costStep` atk/hp/crit/cdr/balls | 20/18/24/30/90 | 24/22/28/35/150 | runs para fechar o Cap. 1: 16 → 31; Orbes 2 sai do pós-Fase 5 para a Fase 9 |
| `chest.priceGold` | 80 | 110 | itens ao fim do Cap. 1 perto de 14–18 com baús em ~20% do gasto |
| `dropOdds` chefe / baú | 75/20/5, 80/17/3 | 75/19/6, 75/19/6 | 1º raro até a Gosmas 10 em 75% das campanhas (antes 35% sem raro); teto da decisão 65 (raro <7%) |

| Meta de economia | Meta | Antes (T-140) | Depois |
| :--- | :--- | :--- | :--- |
| Ouro ganho no Cap. 0 | 230–280 | 521 | **243** |
| Ouro ganho ao chegar na Gosmas 5 | 700–900 | 1.469 | **755** |
| Ouro ganho ao chegar na Gosmas 10 | 2.000–2.800 | 4.024 | **2.513** |
| Runs para fechar o Cap. 1 | 30–40 (~2–2,5 h) | 16 (1,05 h) | **31,4** (mediana 31; 19–55; 2,06 h) |
| Ouro por minuto (Cap. 1) | 35–45 | 91 | **34,5** (−1,5%, na tolerância) |
| Gasto talentos / baús | ~80/20 | 81/19 | **82/18** (7 baús) |
| Itens obtidos no Cap. 1 | 14–18 | 24,7 | **18,9** (P2: 6 itens + 1 baú na Gosmas 5; P3: 14 + 4 na 10) |
| 1º incomum até a Gosmas 5 | sim | — | **87%** das campanhas |
| 1º raro até a Gosmas 10 | sim | — | **75%** |
| Drafts por run (vitória) | Cap. 0 3–5; G1–4 5–7; G6–9 7–9; G5 8; G10 11–12 | 4/4,5/6; ~5–6,5; 7–8,5; 9,8; 13,1 | **4/4/5; 4,8–6,3; 7–8,4; 9,8; 13,0** |

Tentativas na campanha (meta → depois): G1 1,1–1,2 → 1,47; G2 1,2–1,3 → 1,30; G3 1,4–1,5 → 1,27; G4 1,6–1,8 → 1,74; **G5 3–4 → 5,9**; G6 2–2,5 → 1,82; G7 2,5–3 → 1,96; G8 3 → 3,64; G9 3–4 → 1,88; **G10 6–8 → 7,35**. A Gosmas 5 fica difícil demais e a 6–9 fáceis porque o P2 (T-140) equipa 6 espaços, e com 6 itens sorteados a campanha enche só ~3,9 (os talentos chegam iguais ao P2). Teste: `forest_5.hpMult` 8,2 dá 4,4 tentativas, mas tira o P2 da meta (36%); não aplicado. Proposta para o M14: P2 com 4 espaços e recalibrar a Gosmas 5.

### Combate final (1.000 partidas, seed 1)
`m11-combate-1000.txt` (T-140) e `m11-economia-1000.txt` (T-141) dão **os mesmos números no Cap. 1 e na Cripta** (ouro e drops mudaram; vitória, nível e abates não). Único efeito no combate: o Cap. 0 com P0 vai a 100/100/95% (antes 100/100/98%; meta ≥97/95/93%). `hpMult` e `skill` sem mudança.

| Fase | Meta (perfil) | Vitória por perfil (P0/P1/P2/P3/P4) |
| :--- | :--- | :--- |
| Treino 1/2/3 | ≥97/95/93% (P0) | P0 100/100/95% |
| Gosmas 1 | 85–90% (P1) | 0/88/100/100/100% |
| Gosmas 2 | 75–85% (P1+) | 0/82/100/100/100% |
| Gosmas 3 | 65–75% (P1+) | 0/73/98/100/100% |
| Gosmas 4 | 55–65% (~P2−) | 0/40/93/100/100% |
| Gosmas 5 | 25–35% (P2) | 0/1/29/89/97% |
| Gosmas 6 | 40–50% (P2+) | 0/1/50/99/100% |
| Gosmas 7 | 35–45% (P2+) | 0/0/40/97/100% |
| Gosmas 8 | 30–40% (P2–P3) | 0/0/4/83/94% |
| Gosmas 9 | 25–35% (~P3−) | 0/0/3/82/94% (P3 fora, aceito até o M14) |
| Gosmas 10 | 8–15% (P3); 35–45% (P4) | 0/0/0/9/38% |
| Cripta | 10–20% (P4) | 0/0/0/1/14% |

Controles negativos: P0 na Gosmas 5 0%, P1 na Gosmas 10 0%, P0 na Cripta 0%, P2 na Gosmas 10 0% (todos ok).

## Reajuste com o bot forte (T-153)
Bot `bom` (decisão 123), Draft esperto com `draftWeight` (T-154), compra `orbsFirst`, Orbes 300/600 (decisão 124), áreas mais fracas (T-151/T-152). "Antes" = dados da T-141 com esse bot: perfis em `docs/qa/sim/m11-bot-forte-t154.txt` (200 partidas); campanha em `m11-campanha-bot-forte.txt` (antes da T-154). "Depois": `m11-bot-forte-t153.txt` (1.000 partidas, seed 1) e `m11-campanha-t153.txt` (120 campanhas). Prioridade dada à **campanha**: com Orbes a 300/600 ela chega a cada fase mais fraca que os perfis fixos (ex.: Gosmas 10 com atk 4,6/hp 5,2 contra atk 6/hp 6 do P3), então os perfis P3/P4 ficam acima da meta na Gosmas 10.

| Dado | Antes | Depois |
| :--- | :--- | :--- |
| `hpMult` Gosmas 1–10 | 4,7 / 4,9 / 6,3 / 8,7 / 8,7 / 11,6 / 12,9 / 13,0 / 13,5 / 13,5 | 4,2 / 7 / 10 / 12,5 / 12,5 / 18 / 20 / 20 / 21 / 21 |
| `crypt_obsidian.hpMult` | 13,7 | 21,2 (muito sensível: 21,5 → P4 8%; 23,5 → 3%) |
| `spawn` Gosmas 8 / 9 / 10 | fim 1,2 / início 2,3 / início 2,3 | fim 1,3 / início 2,25 + fim 1,1 / início 2,25 |
| Cogumelo-Avô / Rei Gosma `hpMult` | 6,0 / 13,9 | 2,4 / 13 |
| `goldMult` base / Cobiça por nível | 0,45 / 0,0675 | 0,5 / 0,075 (+15% do base) |
| `firstWinGold` Treino 1/2/3 | 20/20/24 | 26/26/31 (31 por 3:00; Orbes 1 cabe ao fim do Cap. 0) |

| Campanha (bot `bom`) | Meta | Antes | Depois |
| :--- | :--- | :--- | :--- |
| Runs para fechar o Cap. 1 | 30–40 | 23,8 (1,46 h) | **32,1** (mediana 32; 23–48; 2,03 h) |
| Ouro Cap. 0 / chegada G5 / chegada G10 | 230–280 / 700–900 / 2.000–2.800 | 243 / 745 / 2.132 | **272 / 816 / 2.489** |
| Ouro por minuto (Cap. 1) | 35–45 | 33,7 | **36,3** |
| Talentos / baús | ~80/20 | 82/18 | **81/19** (7,4 baús); itens 19,1 |
| Tentativas G1–G4 | 1,1–1,2 / 1,2–1,3 / 1,4–1,5 / 1,6–1,8 | 5,78 / 1,09 / 1,01 / 1,11 | **1,38 / 1,55 / 1,48 / 1,77** |
| Tentativas G5 | 3–4 | 4,29 | **3,58** |
| Tentativas G6–G9 | 2–2,5 / 2,5–3 / 3 / 3–4 | 1,06 / 1,13 / 1,51 / 1,16 | **2,45 / 2,67 / 3,35 / 2,81** |
| Tentativas G10 | 6–8 | 2,67 | **8,08** (1ª tentativa 3%) |

| Fase | Meta (perfil) | Vitória P0/P1/P2/P3/P4 (1.000 partidas) |
| :--- | :--- | :--- |
| Treino 1/2/3 | ≥97/95/93% (P0); ~100% ok | P0 100/100/100% |
| Gosmas 1 | 85–90% (P1) | 9/100/100/100/100% |
| Gosmas 2 | 75–85% (P1+) | 0/94/100/100/100% |
| Gosmas 3 | 65–75% (P1+) | 0/76/100/100/100% |
| Gosmas 4 | 55–65% (~P2−) | 0/53/99/100/100% |
| Gosmas 5 | 25–35% (P2) | 0/5/66/100/100% |
| Gosmas 6 | 40–50% (P2+) | 0/1/62/100/100% |
| Gosmas 7 | 35–45% (P2+) | 0/0/48/100/100% |
| Gosmas 8 | 30–40% (P2–P3) | 0/0/6/95/100% |
| Gosmas 9 | 25–35% (~P3−) | 0/0/3/95/100% |
| Gosmas 10 | 8–15% (P3); 35–45% (P4) | 0/0/0/23/78% |
| Cripta | 10–20% (P4) | 0/0/0/0/10% |

Controles negativos: P0 na Gosmas 5 0%, P1 na Gosmas 10 0%, P0 na Cripta 0%, P2 na Gosmas 10 0% (ok). Fora da meta nos perfis: G1/G2 com P1 (o bot chega ao Cap. 1 com Orbes 1 e nada mais, mais fraco que o P1), G5–G7 com P2 (a campanha chega com atk ~2,5–4) e G10 com P3/P4 (Rei mais fraco para a campanha fechar em 6–8; com Rei 17 a campanha pede 11,5 tentativas). G8–G9 com P3: presas pela curva monótona e por "Cripta > fase 10" (Cripta muito sensível). Proposta: refazer os perfis P1–P4 a partir das chegadas da campanha.

**Bot `medio`** (`m11-campanha-t153-medio.txt`, 20 campanhas, teto 200 runs): todas chegam à Gosmas 10 (G1–G9 em 3,5–20 tentativas); 8 de 20 vencem o Rei dentro de 200 runs (média 76 tentativas no Rei). Não trava antes do Rei; o Rei é um muro para o jogador médio.

## Não verificado
1º Draft até 0:20 não é medido pelo bot (XP do Boneco e da Gosma não mudou; só o Boneco de Escudo e o Boneco-Mestre). Campanha refaz sempre a fase atual (sem farm em fases anteriores) e não usa anúncios. Texto do talento Cobiça ("+15% de ouro por run") e o GDD §5.1 (custos, +60) não foram atualizados (fora do escopo). Saves antigos: só níveis e ouro são guardados, nada se perde; o mesmo nível de Cobiça passa a render menos ouro absoluto.
