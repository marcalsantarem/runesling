# Fases do M10 — proposta numérica (T-106, AG04)

Proposta para o dono aprovar **fase a fase**. Decisões 93, 95, 97, 101, 103 (duração fixa por tipo de fase, T-115), 106 (Campo de treino = Capítulo 0 em 3 fases, T-122), 108 e 110 (Cap. 1 = **Campo das Gosmas**, T-127; ids `forest_1..10` mantidos pelo save). Dados em `src/data/stages.json` e `src/data/enemies.json`; testes em `tests/data/stages-m10.test.ts`.

## Como ler
- **Tempo:** duração da fase; com chefe, ele entra no fim do tempo (como na Cripta) e a fase acaba ao vencê-lo. Sem chefe: sobreviveu ao tempo, venceu (decisão 95).
- **Inimigos (pesos):** mistura sorteada; "→ 40 s" = a mistura muda a partir desse instante (onda equivalente = 1 + t/20 s).
- **Nascimento:** intervalo entre inimigos, do início → fim da fase (linear). Menor = mais inimigos.
- **HP ×:** multiplica o HP da fórmula do GDD §3.2 (Cripta = ×1).
- **Ouro 1ª vitória:** `firstWinGold` (decisão 97). Ouro por abate na tabela de inimigos.

## Fases

| Fase | Tempo | Inimigos (pesos) | Nascimento | HP × | Chefe | Ouro 1ª vitória |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Treino 1 (Cap. 0) | 2:30 | Boneco 100 | 3,2 → 2,4 s | 0,50 | — | 25 |
| Treino 2 (Cap. 0) | 2:30 | Boneco 100 → 40 s: Boneco 70, B. Escudo 30 | 3,0 → 2,2 s | 0,55 | — | 25 |
| Treino 3 (Cap. 0) | 3:00 + chefe | Boneco 70, B. Escudo 30 → 60 s: 60/40 | 2,9 → 2,0 s | 0,60 | Boneco-Mestre | 30 |
| Gosmas 1 | 3:00 | **Gosma** 100 | 2,8 → 1,8 s | 0,60 | — | 30 |
| Gosmas 2 | 3:00 | Gosma 100 | 2,7 → 1,7 s | 0,65 | — | 35 |
| Gosmas 3 | 3:00 | Gosma 100 → 40 s: Gosma 70, **Cogumelo** 30 → 120 s: 60/40 | 2,6 → 1,6 s | 0,65 | — | 40 |
| Gosmas 4 | 3:00 | Gosma 70, Cogumelo 30 → 80 s: 55/45 | 2,6 → 1,5 s | 0,70 | — | 45 |
| Gosmas 5 | 4:00 + chefe | Gosma 70, Cogumelo 30 → 80 s: 55/45 | 2,5 → 1,4 s | 0,75 | **Cogumelo-Avô** (HP ~275) | 70 |
| Gosmas 6 | 3:00 | Gosma 70, Cog. 30 → 40 s: Gosma 55, Cog. 25, **Espinhoso** 20 → 100 s: 45/25/30 | 2,5 → 1,4 s | 0,75 | — | 55 |
| Gosmas 7 | 3:00 | Gosma 60, Cog. 25, Esp. 15 → 80 s: 45/25/30 | 2,4 → 1,3 s | 0,80 | — | 60 |
| Gosmas 8 | 3:00 | Gosma 60, Cog. 20, Esp. 20 → 40 s: + **Gosma Grande** 15 (45/20/20/15) → 100 s: 35/20/25/20 | 2,4 → 1,2 s | 0,80 | — | 65 |
| Gosmas 9 | 3:00 | Gosma 50, Cog. 20, Esp. 20, G. Grande 10 → 80 s: 35/20/25/20 | 2,3 → 1,2 s | 0,85 | — | 70 |
| Gosmas 10 | 5:00 + chefe | Gosma 45, Cog. 20, Esp. 20, G. Grande 15 → 120 s: 30/20/25/25 | 2,3 → 1,1 s | 0,90 | **Rei Gosma** (HP ~538) | 100 |
| *Cripta (extra, sem mudança)* | *5:00 + chefe* | *6 tipos + Guardião aos 2:30* | *2,4 → 0,9 s* | *1,00* | *Senhor Obsidiana (HP ~623)* | *100* |

Negrito = estreia (decisões 101, 108 e 110; o Cogumelo Espinhoso entra no lugar do Javali com os mesmos pesos, e Javali, Lobo, Goblin Fundeiro e Coveiro saem do Cap. 1). Capítulo 0 (decisão 106): ouro da 1ª vitória proporcional à duração na escala da fase 1 do Cap. 1 (30 por 3:00); itens no drop da vitória `itemDrops` 0 / 0 / 1; chão `floor_training`; `forest_1` libera após `training_3`. A Cripta segue mais difícil que a fase 10 do Cap. 1 em HP, ritmo, tipos e mini-chefe (mesma duração desde a decisão 103) (o ajuste da Cripta fácil, `qa-M9`, fica para o M11, decisão 98).

## Inimigos novos

Velocidade: **lento 7 px/s**, **médio 9 px/s** (= Cripta), rápido 12 px/s (sem uso no M10); bonecos 6 px/s; chefes 5 px/s. Em dados: `advancePx` = px/s × 4 (`secondsPerTurn`).

| id | Nome | HP × | Vel. | Ouro | Dano barreira | Mecânica (1 linha, para o AG01 na T-107) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `training_dummy` | Boneco de Treino | 0,7 | 6 | 1 | 1 | Sem habilidade; só anda. |
| `training_dummy_shield` | Boneco de Escudo | 0,9 | 6 | 2 | 1 | Escudo frontal estreito (`front_shield`, minNormalY 0,5): só tabela de lado/de cima. |
| `boss_training_dummy` | Boneco-Mestre | 4,0 | 5 | 15 | 2 | Chefe: invoca `training_dummy` (`summoner`, recarga 3, até 6 na arena). |
| `slime` | Gosma | 0,8 | 7 (lento) | 1 | 1 | Sem habilidade; HP baixo. |
| `mushroom` | Cogumelo Esporento | 0,7 | 7 (lento) | 2 | 2 | Ao morrer, esporos (`explodes`, raio 64 px, 1,5× ATK) ferem os vizinhos: reação em cadeia. |
| `boar` | Javali de Casca | 1,2 | 9 (médio) | 3 | 2 | Escudo frontal (`front_shield`, minNormalY 0,45). **Fora do Cap. 1** (vai para o Cap. 2, decisão 108); fica nos dados. |
| `mushroom_thorn` | Cogumelo Espinhoso | 0,5 | 7 (lento) | 2 | 1 | Atirador fraco (T-128): para a `holdRange.barrierGapPx` 160 px acima da Barreira e atira 1 espinho (1 de dano) a cada `shoot.intervalSec` 4 s. Até a T-128 usa o `shooter` atual. |
| `slime_big` | Gosma Grande | 1,4 | 7 (lento) | 2 | 2 | Ao morrer, vira 2 `slime` (`splits`). |
| `boss_gravedigger` | Coveiro Oco | 6,0 | 5 | 25 | 3 | **Fora do Cap. 1** (chefe do Cap. 4, decisão 108). Chefe: lápide na frente (`front_shield` 0,45) e convoca `slime` (`summoner`, recarga 2, até 8). |
| `miniboss_slime` | Rei Gosma | 8,0 | 5 | 35 | 3 | Chefe: convoca `slime` (recarga 2, até 10) e ao morrer vira 2 `slime_big` (`splits`). |
| `miniboss_mushroom` | Cogumelo-Avô | 6,0 | 5 | 25 | 3 | Chefe da fase 5 (T-128): `ring_summon` a cada 6 s brota anel de 4 `mushroom` (raio 56 px, até 10 na arena); `spore_cloud` ao chegar a 2/3 do HP (`atHpRatios` [0,667]) nuvem de raio 110 px, 2,0× ATK nos inimigos (detona os cogumelos em cadeia). Números iguais aos do Coveiro que ele substitui. |

As mecânicas usam comportamentos que já existem (`front_shield`, `explodes`, `splits`, `summoner`, `shooter`), menos os novos da T-127 (`holds_range`, `ring_summon`, `spore_cloud`, `shoot.intervalSec`; contrato em `src/data/types.ts`, comportamento na T-128). Sprites: `enemy_training_dummy`, `enemy_training_dummy_shield`, `boss_training_dummy`, `enemy_slime`, `enemy_mushroom`, `enemy_boar`, `enemy_slime_big`, `boss_gravedigger`, `miniboss_slime` (AG08). Provisórias (T-127, até a arte chegar): `mushroom_thorn` usa `enemy_mushroom` e `miniboss_mushroom` usa `boss_gravedigger`.

## Campos novos da fase (para o AG01, T-107)
- `hpMult` (opcional, padrão 1): HP = max(minHp, round(HP_base(w) · M_k · hpMult)).
- `spawn` (opcional, padrão `realtime.json` `spawn`): `firstSpawnSec`, `startIntervalSec`, `endIntervalSec`, `rampSec` (= duração).
- `timing.bossAtSec = durationSec` nas fases 5, 10 e no Treino 3; `null` nas outras. `minibossAtSec` sempre `null` no Cap. 1 e no Capítulo 0.
- `totalWaves` = ⌈duração/20⌉ + 2 (a onda equivalente cobre a fase; o chefe usa a última onda para o HP).
- `itemDrops` (opcional, decisão 106): `0` = sem item, `1` = exatamente 1; ausente = regra da decisão 105 (com chefe 1–2, sem chefe 1).
