# Balanceamento M12 — Cap. 2 (T-167, AG04)

Método do M11 (`docs/balanceamento-m11.md`): campanha do bot `bom` (decisão 123), Draft esperto (o AUTO do jogo usa Draft aleatório, decisão 132), compra `orbsFirst`, refazendo a fase atual até vencer. Agora a campanha continua do fim do Cap. 1 até a vitória no Presa Velha (`darkwood_10`). Arenas novas da T-174 (decisão 139) em todas as fases dos Caps. 1 e 2.

Relatórios: `docs/qa/sim/m12-cap1-arenas-antes.txt` (Cap. 1 com as arenas novas, antes de qualquer ajuste) e **`m12-campanha-t167.txt`** (final, 60 campanhas, seeds 1–60).

## Simulador
`scripts/sim/campaign.ts`: linha "runs Cap1/Cap2" (runs, horas e ouro/min por capítulo, a partir de quando cada fase foi vencida) e `--until <fase>` (para a campanha ao vencer essa fase). `parallel.mjs` repassa `--until`.

## Mudanças de dados

| Dado | Antes (T-166) | Depois |
| :--- | :--- | :--- |
| `hpMult` Mata Sombria 1–10 | 22 / 23,5 / 25 / 26,5 / 26,5 / 28 / 29,5 / 30,5 / 32 / 32 | 12,5 / 14 / 16 / 12,5 / 20,5 / 27 / 20 / 26,5 / 24 / 21,5 |
| Cogumelo-Avô (`miniboss_mushroom.hpMult`, Cap. 1) | 2,4 | 1,9 (Gosmas 5 saía da meta com as arenas novas) |

Com os dados da T-166 a campanha não fechava o Cap. 2: Mata Sombria 4 levava ~260 tentativas e 0 de 8 campanhas venciam em 400 runs.

## Resultado contra as metas (60 campanhas)

| Meta | Meta | Cap. 1 arenas novas, antes | Depois |
| :--- | :--- | :--- | :--- |
| Runs para fechar o Cap. 1 | 30–40 | 33,7 (mediana 34) | **33,8** (mediana 34; 22–46; 2,19 h) |
| Ouro chegada G5 / G10 | 700–900 / 2.000–2.800 | 836 / 2.496 | **836 / 2.404** |
| Ouro/min Cap. 1 | 35–45 | 35,7 | **36,0** |
| Runs para fechar o Cap. 2 (do fim do Cap. 1) | ~30–40 | não fecha | **35,5** (mediana 33; 12–99; 1,86 h) |
| Ouro/min Cap. 2 | — | — | 64,0 |

Tentativas por fase (Cap. 1, meta → antes → depois): G1 1,1–1,2 → 1,58 → 1,58; G2 1,2–1,3 → 1,92 → 1,92; G3 1,4–1,5 → 1,80 → 1,80; G4 1,6–1,8 → 2,32 → 2,32; **G5 3–4 → 4,82 → 3,72**; G6 2–2,5 → 2,05 → 2,55; G7 2,5–3 → 1,53 → 1,38; G8 3 → 3,30 → 3,62; G9 3–4 → 2,23 → 2,02; **G10 6–8 → 9,17 → 9,88**.

Tentativas por fase (Cap. 2, curva crescente com picos na 5 e na 10): MS1 1,32; MS2 1,53; MS3 2,45; MS4 2,63; **MS5 4,98**; MS6 3,25; MS7 3,47; MS8 3,75; MS9 3,50; **MS10 8,63** (1ª tentativa 12% na 5 e 17% na 10).

Ouro e talentos no Cap. 2: chega com ~4.700 de ouro ganho e atk 8 / hp 8 / crit 5 / Cobiça 4 / cdr 4 / Orbes 2 (o farm do Rei paga a trilha P4); os talentos chegam ao máximo na Mata Sombria 6–7 e o ouro sobra (gasto 81/19 talentos/baús, 12 baús, 34,7 itens na campanha inteira).

## Fora da meta / observações
- **Bot e arenas:** o bot mira direto no alvo e ignora a geometria (obstáculos, portais, trechos de parede). Os obstáculos o atrapalham e os trechos que multiplicam/aceleram o ajudam sem querer, então a dificuldade **por arena** varia muito para o bot (ex.: com o mesmo perfil, MS4 é bem mais difícil e MS6/MS8 bem mais fáceis que as vizinhas). Por isso o `hpMult` do Cap. 2 ficou **não monótono**: compensa o efeito da arena no bot, que pode não valer para um jogador. Mira com elementos: T-175.
- **Decisão 141:** vale a meta de partidas (30–40 runs por capítulo), não `hpMult` sempre subindo; `tests/data/stages-cap2.test.ts` passou a checar só sanidade (hpMult > 0, Urso na 5 e Presa Velha na 10 acima da média das fases normais).
- Cap. 1: G10 em 9,9 (meta 6–8; o Rei Gosma fica como está, decisão 138); G7 e G9 mais fáceis que a meta e G1–G4 um pouco acima, efeito das arenas; o total segue na meta.
- Talentos no máximo na metade do Cap. 2: o ouro deixa de ter onde ser gasto além de baús (regra do bot: baús ≤20%); um jogador que compra mais baús fica mais forte que o bot. Teto de talentos fica para decisão (M14).

## Não verificado
Perfis fixos P0–P4 (decisão 127, M14) e combate em 1.000 partidas por fase; bot `medio` no Cap. 2; Draft aleatório (AUTO) no Cap. 2; 1º Draft até 0:20.
