# Balanceamento M11 — metas (T-138, AG04)

Metas que o bot (decisão 117) deve bater por fase. Dificuldade **puxada** (decisão 118): Cap. 0 é tutorial; Cap. 1 exige farm a partir da fase 5; Rei Gosma (fase 10) bem difícil. Escopo: decisão 119. Substitui, para os Caps. 0–1, a meta por ondas do GDD §9.2 (escrita antes do tempo real, decisões 80–81).

## Base de cálculo (dados atuais)
- **Talento:** custo do nível n+1 = `baseCost + n · costStep` (`src/meta/formulas.ts`). Acumulado (níveis 1/2/3/4/5): Forja (`atk`) 25/70/135/220/325; Barreira (`hp`) 20/58/114/188/280; Orbes (`balls`) 75/240/495; Olho (`crit`) 30/84/162; Cobiça (`gold`) 35/98/189; Mão Ligeira (`cdr`) 40/110/210.
- **XP = ouro de abate** (`xp.perGold` 1). Nível L→L+1 custa `6 + 4(L−1)`; acumulado para nível 2/4/6/8/10/12: 6/30/70/126/198/278. **Drafts = nível final − 1.**
- **Ouro da run** é guardado na vitória e na derrota (`recordRun.goldEarned`); 1ª vitória soma `firstWinGold`. Baú = 80 de ouro, 1 item (`chest` 80/17/3%).
- Estimativa de abates = duração ÷ intervalo médio de nascimento (`fases-m10.md`); ouro médio por abate ~1 (Cap. 0), ~1,3–1,7 (Cap. 1).

## Perfis de save do bot

| Perfil | Quando | Ouro total ganho | Talentos (níveis) | Itens |
| :--- | :--- | :--- | :--- | :--- |
| **P0 novo** | 1ª run do jogo | 0 | nenhum | 0 |
| **P1 pós-Cap. 0** | chega na Gosmas 1 | ~250 | atk 2, hp 2, balls 1, crit 1 (~230) | 1 comum (Boneco-Mestre) |
| **P2 meio do Cap. 1** | chega na Gosmas 5 | ~800 | atk 4, hp 4, balls 1, crit 2, gold 1, cdr 1 (~640) + 1 baú | ~6 (1 incomum por fusão ou drop) |
| **P3 fim do Cap. 1** | chega na Gosmas 10 | ~2.400 | atk 6, hp 6, balls 2, crit 3, gold 2, cdr 3 (~1.600) + ~4 baús | ~14 (2–3 incomuns, ≤1 raro) |
| **P4 farm do Rei** | após farmar 9/10 | ~3.400 | atk 8, hp 8, balls 2, crit 4, gold 3, cdr 4 (~2.500) + ~6 baús | ~18 (4 incomuns, 1 raro) |

Regra de compra do bot: o talento mais barato entre atk/hp/crit/cdr, Orbes assim que couber; baú quando sobrar ≥80 sem talento comprável. Itens: equipa o de maior raridade por espaço e funde trios.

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

## Não verificado
Perfis, ouros e níveis são estimativas a partir dos dados (abates = duração ÷ intervalo médio); nada foi simulado. Não conferi se `goldMult` também multiplica XP nem o ouro guardado na derrota além de `recordRun`.
