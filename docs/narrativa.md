# Narrativa — Bíblia do mundo de RuneSling

> Dono: AG06 (Narrativa). Guia de lore para criar itens, inimigos, capítulos e runas (decisão 48). Não vai para o jogo agora (decisões 48 e 53).
> Fonte da verdade: dono > `docs/gdd.md` > `docs/decisoes.md` > este arquivo.
> Marcação: **[proposta]** = nome ou fato novo que ainda precisa de aprovação do dono. O resto só explica o que já existe no GDD e em `src/data/*.json`.

---

## 1. Premissa e tom

**Premissa**
- No fundo do mundo há uma escadaria de masmorras: Cripta, Forja e Santuário. Lá embaixo, algo antigo está acordando.
- Entre a escadaria e o mundo da superfície existe só uma linha de luz: a **Barreira Rúnica**, o selo que a antiga **Ordem do Selo** ergueu.
- A Ordem do Selo acabou. Sobrou um mago, uma funda de runas e uma barreira rachada.
- As criaturas sobem sem parar até a Barreira. O mago lança magias (orbes) para segurá-las até o chefe do andar cair.

**Tom:** fantasia sombria, com humor seco. O mundo é perigoso e decadente. O humor vem dos monstros (burros, vaidosos ou mal pagos) e do cansaço do mago, nunca da morte em si.
- *"Os goblins não sabem o que é a Barreira. Sabem que ela brilha, e para um goblin tudo o que brilha é comida."*
- *"O Cultista estudou sete anos de magia proibida para causar 1 de dano. Ele está muito orgulhoso disso."*

**Como orienta conteúdo:** todo conteúdo novo precisa ter (1) uma ameaça real e (2) no máximo uma piada, que vem do comportamento e não de frase de efeito.

---

## 2. O mago

- **Quem é:** o último aprendiz da Ordem do Selo. Ele não é o mais forte; é o único que sobrou. Não tem título: é só "o mago" (decisão 59). O nome próprio fica em aberto para o jogador imaginar.
- **Por que luta:** a Barreira é a última coisa que a Ordem do Selo deixou. Se ela cair, as masmorras se abrem para a superfície. Ele luta por dever e por teimosia, e só um pouco por coragem.
- **A funda:** um cajado em forma de forquilha que tensiona magia. "Funda" é nome comum (de *sling*) e não depende do título recusado; nome próprio do cajado fica para o M8 (§11). Puxar e soltar é o gesto do jogador (GDD §2).
- **Os orbes:** cada orbe é uma magia condensada, uma porção da vontade do mago, que ricocheteia até se apagar. "Quantidade de orbes" é quantas magias ele sustenta ao mesmo tempo; "ATK" é quanta força cabe em cada uma.
- **A Barreira (HP da base):** é feita de runas e se gasta quando um monstro a toca ou acerta. *Selo Restaurador* (`bastion_heal`) e *Barreira Rúnica* (talento) a reescrevem.
- **Mão Ligeira** (talento `cdr`): redução de recarga do disparo (decisões 82 e 86). *"Todo aprendiz da Ordem treinava recarregar a funda de olhos fechados. Este aqui treinou também de olhos abertos."*
- **Como orienta conteúdo:** talentos e equipamentos são treino ou herança da Ordem do Selo; runas do draft são conhecimento recuperado durante a expedição.

---

## 3. Escolas de magia

Cada sinergia de runas é uma escola (decisão 50). Cada escola tem um **eixo mecânico** próprio, e essa separação é a regra mais importante para não sobrepor runas.

### 3.0 Arcana (base) — `extra_orb`, `power_surge`, `bastion_heal`, `arcane_flow`
- **Origem:** a primeira lição da Ordem do Selo, magia sem elemento.
- **Filosofia:** "Mais, mais forte, mais tempo."
- **Regra de ouro:** só números puros (orbes, ATK, HP), sem gatilho de evento, sem elemento e repetível. Se a runa tem condição ou efeito visual próprio, ela não é Arcana.
- **Fluxo Arcano** (`arcane_flow`): runa repetível de redução de recarga (decisão 86). *"A primeira lição da Ordem: a magia não acaba, só demora a voltar. A segunda: faça ela demorar menos."*
- Nome conforme GDD §4 e decisão 58. "Arcana" fica só com esta escola (decisão 60): a runa `arcane_sight` (Espectral) se chama *Visão Espectral* e o talento `atk` se chama *Forja Rúnica*. Nome novo não usa "Arcana" fora da base.

### 3.1 Elétrica (ciano) — `chain_lightning`, `bumper_shock`, `static_crit`, `storm_orb`
- **Origem:** tempestades presas pela Ordem do Selo nos **Bumpers Rúnicos** da Cripta. Os bumpers são para-raios antigos que ainda zumbem.
- **Filosofia:** "Nada acerta um só." A energia sempre busca o próximo alvo.
- **Regra de ouro:** o efeito **salta** (de um alvo para outro, ou de um objeto da arena para os inimigos) ou **marca** alvos para o próximo golpe (*Choque*). Controle e reação em cadeia. Não faz área fixa (isso é Ígnea) nem mexe na trajetória (isso é Espectral).

### 3.2 Ígnea (laranja/magma) — `fire_splash`, `ignite`, `supernova`, `molten_core`
- **Origem:** o magma da **Forja Abissal**, roubado pela Ordem do Selo e domado nas runas.
- **Filosofia:** "O que cai queima o vizinho." Força bruta e consequência.
- **Regra de ouro:** dano **em área** ao redor do impacto ou da morte, ou dano **ao longo do tempo** (queimar a cada segundo). Pode dar ATK bruto. Não salta entre alvos nem mexe na trajetória.

### 3.3 Espectral (violeta) — `ghost_ball`, `ricochet_crit`, `wall_clone`, `arcane_sight` (*Visão Espectral*)
- **Origem:** os mortos do **Santuário Espectral**. A Ordem do Selo aprendeu com os fantasmas que o caminho atravessa paredes e se repete.
- **Filosofia:** "O caminho importa mais que o alvo."
- **Regra de ouro:** mexe na **geometria do tiro**: quiques, clones, atravessar, mira e crítico de tabela. Recompensa a mira, não a sorte. Não causa área nem salta entre alvos.

### 3.4 Como nasce uma escola nova
1. Precisa de um **eixo mecânico livre** que as quatro escolas não cobrem (ex.: tempo e lentidão, terreno, sacrifício de HP).
2. Precisa de uma **origem num lugar** do mundo, de preferência o capítulo que a apresenta, e de uma **cor livre** na paleta *Obsidian Arcane* (GDD §6).
3. Começa com **4 runas**, como as outras: uma de impacto/morte, uma de tempo (efeito periódico), uma de cálculo de dano e uma de aquisição (`onAcquire`).
4. Tem filosofia de uma frase e regra de ouro com um "não faz" explícito.
- Exemplo **[proposta]**: *Escola Glacial* (tempo e lentidão), nascida das *Paredes Destrutíveis* de gelo (GDD §3.4). Ficaria para capítulos 4+ (decisão 51).
- Magias novas de uma escola existente seguem a regra de ouro dela; se não couberem, viram escola nova (decisão 50).

---

## 4. O inimigo maior e por que avançam

- **O inimigo maior:** **o Inimigo Selado**, algo sem forma, sob a última masmorra, que se alimenta de magia. A Ordem do Selo não o matou: selou. A Barreira é a tampa desse selo.
- **Por que as criaturas avançam:** a Barreira é a maior concentração de magia do mundo. O Inimigo Selado chama e as criaturas obedecem, por fome, fé ou medo. Cada uma avança por um motivo, e esse motivo é o gancho de lore dela (ver §6).
- **Os chefes** são os servos mais fortes do Inimigo Selado em cada andar; cada um guarda um pedaço do caminho.
- O Inimigo Selado não aparece nos capítulos 1 a 3. Ele é sentido (sussurros, cultistas, mortos inquietos). O confronto fica para capítulos 4+ (decisão 51).
- **Como orienta conteúdo:** todo inimigo novo precisa de um motivo para subir até a Barreira, ligado ao Inimigo Selado direta ou indiretamente.

---

## 5. Campanha e andares

### Sequência da campanha (decisões 92, 106, 108, 109 e 134)
Um **capítulo** é um grupo de **fases**; cada **fase** é uma run (decisão 92). As fases liberam em sequência: vencer uma libera a próxima (decisão 97). Cada capítulo tem 10 fases, mini-chefe na 5 e chefe na 10 (decisão 108); o Cap. 0 é a exceção, com 3 fases (decisão 106). Desenvolvido capítulo a capítulo, um marco por capítulo (decisão 109).

| Ordem | Nome | Papel no mundo |
| :--- | :--- | :--- |
| Cap. 0 | Campo de treino | Onde o mago aprende a funda antes de descer; 3 fases (decisão 106; §5.0). |
| Cap. 1 | Campo das Gosmas (decisão 110, §5.1) | O antigo conteúdo do Bosque: Gosmas e Cogumelos, Rei Gosma no fim (decisão 108; §5.1). |
| Fase extra | Cripta Obsidiana | A cripta atual (`chapter_1`), fase extra liberada ao terminar o Cap. 1 (o antigo Bosque), até o capítulo dela existir (decisões 96, 98 e 108). |
| Cap. 2 | Mata Sombria (decisão 134, §5.1b) | A entrada na floresta de verdade: animais, Urso Musgoso na 5 e Presa Velha, líder da matilha, na 10 (decisões 108, 134 e 135). |
| Cap. 3 | Bosque das Lápides | Cemitério-floresta dos goblins, General Goblin no fim (decisão 108; §5.1c). |
| Cap. 4 | Mausoléu Antigo | Prelúdio da Entrada da Cripta; chefe Coveiro Oco (decisão 108; §5.1d). |
| Depois | Entrada da Cripta, Cripta Obsidiana, Covil | Ordem e número de capítulo em aberto. |

- **Futuros (decisão 78):** Forja Abissal e Santuário Espectral. A lore abaixo continua valendo como guia, mas o número de capítulo deles fica em aberto.

### 5.0 Capítulo 0 — Campo de treino (3 fases, decisão 106) [proposta]
- **Lugar:** o pátio de treino da Ordem do Selo, na beira do bosque, sob a luz da Barreira. Grama aparada, alvos de palha e runas de giz no chão. Ainda não é dark: é a última vez que o mundo parece seguro.
- **Tom:** leve e com humor; os bonecos foram animados por uma runa de treino que ninguém desligou quando a Ordem acabou.
- **Inimigos:**
  - `training_dummy` — **Boneco de Treino**: saco de palha num poste com pernas de runa; anda devagar e reclama baixinho quando apanha. Lento; ensina mirar e a recarga.
  - `training_dummy_shield` — **Boneco de Escudo**: o mesmo boneco com uma tampa de barril pregada na frente; nunca entendeu por que os orbes vêm de lado. Lento; ensina tabela (antes do `boar`).
- **Chefe:** `boss_training_dummy` — **Boneco-Mestre**: o boneco que treinou três gerações de aprendizes e ainda acha que é ele quem dá a aula; convoca `training_dummy` como "alunos". Ensina chefe, reforços e o fim da fase.
- **Como orienta conteúdo:** nada do Campo de treino serve ao Inimigo Selado; os bonecos são da Ordem e só testam o mago.

### 5.1 Capítulo 1 — Campo das Gosmas (decisões 108 e 110)
A pastagem da Ordem do Selo, entre o Campo de treino e a floresta. Sem ninguém para cuidar, a terra azedou: gosmas brotaram da lama e cogumelos tomaram as cercas. Os monstros daqui não sabem do Inimigo Selado, mas sentem a Barreira (§9). Ainda é cedo no dark: o humor pesa mais que o medo.

**Nome (decisão 110):** **Campo das Gosmas** — pasto onde as gosmas "pastam" o musgo e, quando falta musgo, as cercas. Nos dados, o capítulo e as fases mantêm os ids `forest` e `forest_1..10` (save).

As fases aparecem como **"<Nome do capítulo> — Fase N"** (decisões 100 e 101, revistas pela 108). Só as fases 5 e 10 têm chefe; as outras terminam ao sobreviver até o fim do tempo (decisões 95 e 108).

| Fase | Estreia |
| :--- | :--- |
| 1 | `slime` (Gosma) |
| 2 | — (mistura) |
| 3 | `mushroom` (Cogumelo Esporento) |
| 4 | — (mistura) |
| 5 | mini-chefe **Cogumelo-Avô** (`miniboss_mushroom`) |
| 6 | `mushroom_thorn` (Cogumelo Espinhoso) |
| 7 | — (mistura) |
| 8 | `slime_big` (Gosma Grande) |
| 9 | — (mistura) |
| 10 | chefe **Rei Gosma** (`miniboss_slime`) |

- **Inimigo novo (decisão 110):** `mushroom_thorn` — **Cogumelo Espinhoso**: cogumelo que nasceu numa cerca de espinheiro e pegou o gênio dela. **Papel:** atirador fraco (pré-`goblin_slinger`/`shooter`): desce devagar, para a uma distância fixa e atira 1 espinho na Barreira a cada ~4 s (1 de dano); HP baixo, morre de um disparo bem mirado. Lento.
- **Chefe da fase 5 (decisão 110):** `miniboss_mushroom` — **Cogumelo-Avô**: cogumelo do tamanho de um celeiro que acha que o campo inteiro é a raiz dele (e é). **Papel:** lento; a cada ~6 s brota um anel de `mushroom` à volta e, ao perder um terço do HP, solta uma nuvem de esporos que explode em raio (ensina reação em cadeia em chefe).
- **Chefe da fase 10:** `miniboss_slime` — **Rei Gosma** (§9): Gosma Grande que comeu uma coroa e agora se acha rei; divide-se e convoca `slime`. É o chefe final do Cap. 1 (decisão 108). Se virar chefe nos dados, sugerir o id `boss_slime_king`.
- **Pista do próximo:** a coroa que o Rei Gosma comeu é de um morto da Ordem do Selo; quem a trouxe até o campo foram os lobos, que roubam tudo o que brilha na floresta.
- **Saíram do Cap. 1 (decisão 108):** `boar` e `wolf` vão para o Cap. 2; `goblin_slinger` para o Cap. 3; o Coveiro Oco (`boss_gravedigger`) para o Cap. 4. `moss_sprite` (Duende do Musgo) vai para o Cap. 3 (decisão 110).

### 5.1b Capítulo 2 — Mata Sombria (decisões 108, 134 e 135)
Onde o pasto acaba e as árvores fecham o céu: a primeira vez que o mundo fica escuro de verdade. Troncos negros, musgo nas pedras e olhos no escuro. Os bichos daqui viviam do que a Ordem do Selo deixava cair; com a Ordem morta, passaram fome, e a Barreira brilha como comida. A matilha da Presa Velha manda na mata. O humor ainda existe, mas o medo já pesa igual.

**Nome (decisão 134):** **Mata Sombria**. Nos dados: capítulo `darkwood`, fases `darkwood_1`…`darkwood_10`. Na tela: "Mata Sombria — Fase N".

- **Inimigos (decisão 134):**
  - `boar` — **Javali de Casca**: javali com uma crosta de pedra na testa; só sabe atacar de frente, e é melhor nisso. **Papel:** escudo frontal (pré-`shield`, ensina tabela). Médio.
  - `wolf` — **Lobo Cinzento**: lobo faminto que segue o cheiro da magia até a Barreira. **Papel:** corredor (HP baixo, ensina priorizar alvo). Rápido.
  - `raven` — **Corvo Agourento** [novo]: corvo das lápides que rouba tudo o que brilha e acha que os orbes são moedas. **Papel:** voa em zigue-zague; difícil de mirar, ensina a ler a trajetória. HP baixo. Médio.
  - `badger` — **Texugo Cavador** [novo]: texugo que cava túneis sob a mata há tanto tempo que esqueceu como é andar por cima. **Papel:** some sob a terra e reaparece mais perto da Barreira; ensina a não esperar o alvo chegar. Médio.
- **Chefe da fase 5 (decisão 135):** `miniboss_bear` — **Urso Musgoso**: urso que dormiu cem anos e acordou com musgo nas costas e muito mau humor. **Papel:** lento e muito resistente; de tempos em tempos dá uma investida curta para a frente (ensina a gastar dano num alvo grande e a não deixá-lo chegar perto).
- **Chefe da fase 10 (decisão 135):** `boss_pack_leader` — **Presa Velha, líder da matilha**: lobo de focinho branco que já enterrou três gerações de caçadores e guia a matilha até a Barreira. **Papel:** uiva e chama `wolf`; o uivo acelera a matilha por alguns segundos (ensina limpar os reforços antes do uivo seguinte).
- **Pista do próximo:** no covil da Presa Velha há uma funda de goblin roída e ossos marcados com runas da Ordem: os lobos não descem mais para o cemitério desde que os goblins começaram a saquear os túmulos (Cap. 3, Bosque das Lápides). Os corvos vêm de lá.
- **Como orienta conteúdo:** a Mata Sombria é o capítulo dos animais com fome; inimigo novo aqui é bicho da mata com **um** truque de movimento (correr, voar, cavar, investir). Nada daqui serve ao Inimigo Selado; só sentem a Barreira.

**Entrada fase a fase (base da T-166).** No máximo um papel novo por fase (decisão 134). Só as fases 5 e 10 têm chefe; as outras terminam ao sobreviver até o fim do tempo. [proposta: `slime` e `mushroom` do Cap. 1 entram como base conhecida nas fases 1–4, sem papel novo, para a fase 1 não ser só escudo.]

| Fase | Estreia | Quem entra |
| :--- | :--- | :--- |
| 1 | `boar` (Javali de Casca) | `boar` + base conhecida (`slime`, `mushroom`) |
| 2 | — (mistura) | `boar`, `slime`, `mushroom` |
| 3 | `wolf` (Lobo Cinzento) | `boar`, `wolf`, `slime` |
| 4 | — (mistura) | `boar`, `wolf`, `mushroom` |
| 5 | mini-chefe **Urso Musgoso** (`miniboss_bear`) | `boar`, `wolf` + Urso no fim |
| 6 | `raven` (Corvo Agourento) | `boar`, `wolf`, `raven` |
| 7 | — (mistura) | `boar`, `wolf`, `raven` |
| 8 | `badger` (Texugo Cavador) | `boar`, `wolf`, `raven`, `badger` |
| 9 | — (mistura) | os 4 animais |
| 10 | chefe **Presa Velha** (`boss_pack_leader`) | os 4 animais + Presa Velha no fim (chama `wolf`) |

**Textos de jogo para `enemies.json` (AG04 copia):**
```
boar             | Javali de Casca | Só sabe atacar de frente, e é melhor nisso. Acerte pelos lados.
wolf             | Lobo Cinzento   | Segue o cheiro da magia até a Barreira. Rápido e frágil.
raven            | Corvo Agourento | Voa em zigue-zague e acha que seus orbes são moedas.
badger           | Texugo Cavador  | Some sob a terra e reaparece mais perto da Barreira.
miniboss_bear    | Urso Musgoso    | Dormiu cem anos e acordou de mau humor. Lento, duro, investe de repente.
boss_pack_leader | Presa Velha     | Líder da matilha. Seu uivo chama lobos e os deixa mais rápidos.
```

### 5.1c Capítulo 3 — Bosque das Lápides [esqueleto, proposta]
- **Lugar:** o cemitério-floresta sobre a cripta, tomado por goblins que saqueiam os túmulos da Ordem do Selo.
- `goblin_slinger` — **Goblin Fundeiro**: copiou a funda do mago; mira mal, mas tenta muito (atirador).
- `goblin_shieldbearer` — **Goblin Tampeiro** [novo]: usa tampa de caixão como escudo (escudo frontal de goblin).
- `goblin_shaman` — **Goblin Rezador** [novo]: reza para as lápides e cura os goblins à volta (curandeiro).
- `moss_sprite` — **Duende do Musgo** (decisão 110): espírito do bosque que cura qualquer coisa que pareça uma planta, e de longe tudo parece; curandeiro fraco, fica atrás dos outros (pré-`healer`).
- **Fase 5:** 2× `miniboss_goblin_soldier` — **Goblin Soldado**: goblin com armadura enferrujada de um morto da Ordem; anda em dupla.
- **Fase 10:** `boss_goblin_general` — **General Goblin** + 2 Goblins Soldados: o goblin que achou o elmo de um capitão da Ordem e se promoveu sozinho.

### 5.1d Capítulo 4 — Mausoléu Antigo [esqueleto, proposta]
- **Lugar:** o mausoléu dos mestres da Ordem do Selo, na beira do bosque; prelúdio da Entrada da Cripta. Inimigos a definir.
- **Chefe (fase 10):** `boss_gravedigger` — **Coveiro Oco**: coveiro que cava há cem anos rumo à cripta porque a terra sussurra que lá embaixo tem alguém que paga bem; levanta lápides como escudo. Primeiro servo do Inimigo Selado que o mago encontra, e nem sabe disso.
- **Pista do próximo:** o túnel do Coveiro termina na Entrada da Cripta.

Descida em andares. Cada capítulo **planta** uma pista do próximo.

### 5.2 Cripta Obsidiana — capítulo futuro (`chapter_1`; hoje fase extra, decisão 96)
- **Lugar:** o túmulo da Ordem do Selo, logo abaixo da Barreira. Azul-marinho e ouro, obsidiana e runas que ainda acendem. Bumpers, Pilar de Obsidiana e Anel 2×.
- **História:** os mortos da Ordem do Selo estão enterrados aqui com suas relíquias. O Inimigo Selado mandou ocupar a cripta para chegar à Barreira pelo caminho mais curto.
- **Quem manda:** o **Senhor Obsidiana** (`boss_obsidian`), o antigo guardião-mor da Ordem do Selo, que se deixou cobrir de obsidiana em troca de não morrer. Ele não esqueceu as runas; só esqueceu de qual lado estava.
- **Mini-chefe:** o **Guardião de Ferro** (`miniboss_iron`), autômato de vigia da Ordem do Selo. Ainda segue ordens, só que do novo dono. Por isso usa escudo frontal e convoca goblins "para reforçar a guarda".
- **Pistas:** Golem de Magma (vem da Forja) e Espectro (vem do Santuário).

### Forja Abissal — capítulo futuro (decisão 78)
- **Lugar:** abaixo da cripta. Carvão e magma, rios de lava e bigornas do tamanho de casas. Zonas de Fogo (GDD §3.4 e §5.3).
- **História:** aqui o magma esfria e vira obsidiana. Foi nesta forja que o Senhor Obsidiana ganhou a armadura, e é daqui que saem os golems. A Ordem do Selo roubou daqui o fogo da Escola Ígnea.
- **Quem manda:** o **Titã de Lava**, o ferreiro do Inimigo Selado. Ele forja corpos para quem aceita servir.
- **Novidades:** Golems Blindados (GDD §5.3). Os nomes e ids ainda não existem nos dados.
- **Ligação:** o Titã forjou a casca do Senhor Obsidiana. Vencer o Titã explica de onde veio o chefe da Cripta Obsidiana.

### Santuário Espectral — capítulo futuro (decisão 78)
- **Lugar:** o andar mais fundo conhecido. Índigo e violeta, onde as almas deveriam descansar. Portais Gêmeos e inimigos invisíveis por 1 turno (GDD §5.3).
- **História:** a Ordem do Selo aprendeu a Escola Espectral com estes mortos. O Inimigo Selado os acordou e agora as almas sobem em vez de descansar.
- **Quem manda:** o **Lich**, o primeiro mestre da Ordem do Selo, que fez o selo do Inimigo Selado e foi o primeiro a ceder a ele. Ele sabe onde o Inimigo Selado dorme.
- **Ligação:** os Espectros e Fagulhas da cripta são almas que fugiram daqui. O Lich é a ponte para os capítulos 4+.

### Corrente entre os chefes
Guardião de Ferro (serve ao Senhor) → Senhor Obsidiana (forjado pelo Titã) → Titã de Lava (forja para o Inimigo Selado; recebe as almas que o Lich manda) → Lich (traiu a Ordem do Selo e abriu caminho para o Inimigo Selado).

---

## 6. Inimigos da Cripta Obsidiana — uma linha cada

| id | Nome | Lore (por que sobe até a Barreira) |
| :--- | :--- | :--- |
| `goblin` | Goblin | Saqueador da superfície que desceu atrás das relíquias da cripta e agora sobe atrás da Barreira, porque ela brilha mais. |
| `shield` | Cavaleiro | Antigo soldado da Ordem do Selo preso à armadura; o escudo ainda aponta para baixo, onde o juramento mandava proteger, e só as costas ficam abertas. |
| `shooter` | Cultista | Devoto do Inimigo Selado que ouve sussurros e responde com raios; cada disparo é uma oração mal pronunciada. |
| `bomb` | Golem de Magma | Peça defeituosa da Forja Abissal, mandada para cima; transborda quando quebra, e por isso explode. |
| `splitter` | Espectro | Alma fugida do Santuário que não aguenta ser ferida inteira e se parte em duas. |
| `mini` | Fagulha | Metade de um Espectro: pequena, frágil e brava por ser só metade; corre para a Barreira antes que alguém note. |
| `healer` | Clérigo Sombrio | Sacerdote da cripta que trocou de deus e manteve as bênçãos; cura qualquer um, desde que esteja do lado errado. |
| `miniboss_iron` | Guardião de Ferro | Autômato de vigia da Ordem do Selo que obedece a quem tem a chave, e quem tem a chave agora é o Senhor Obsidiana. |
| `boss_obsidian` | Senhor Obsidiana | Guardião-mor da Ordem do Selo que trocou a morte por uma casca de obsidiana e manda reforços sem parar porque tem medo de ficar sozinho. |

---

## 7. Equipamentos e fusão (gancho para o M8)

- **De onde vêm:** são **relíquias** dos mortos da Ordem do Selo, espalhadas pelos capítulos. Os 6 slots (GDD §5.2) são o kit de um mago da Ordem do Selo: Cajado, Orbe, Anel, Amuleto, Capa e Botas.
- **Por que fundir 3 em 1:** cada relíquia guarda um **eco** do dono. Três ecos do mesmo item lembram juntos uma lição completa. Por isso a fusão destrava um traço passivo (ex.: o Cajado Épico "lembra" *Tabela Letal*).
- **Raridades (o quanto o item lembra; decisões 62 e 66):**
  - Comum (cinza): ferramenta de aprendiz, sem memória. Só números.
  - Incomum (esmeralda [proposta de cor]): o eco desperta. Números maiores.
  - Raro (ciano): lembra uma técnica. Números maiores ainda.
  - Épico (violeta): lembra uma runa; começa a run com 1 runa da escola do item.
  - Lendário (ouro): pertenceu a um mestre da Ordem do Selo com nome próprio; efeito único ligado a ele (nomes em §12).
- **Fusão:** 3 iguais da mesma raridade viram 1 da raridade seguinte.
- **Como orienta conteúdo:** todo traço passivo de equipamento deve citar uma escola (§3) ou a Arcana. Itens lendários devem ter um dono histórico ligado a um capítulo.

---

## 8. Glossário oficial

| Termo | Significado | id |
| :--- | :--- | :--- |
| Mago | O herói, último aprendiz da Ordem do Selo (sem título; decisão 59) | — |
| Funda | O cajado-forquilha que lança os orbes (nome comum) | — |
| Orbe | Uma magia condensada lançada pela funda | — |
| Disparo | Um lançamento da funda; tem tempo de recarga (decisões 80 e 82). Não usar "tacada" | — |
| Leva de orbes | Os orbes de um disparo, do lançamento até voltarem todos (ou 1,5 s sem acerto) | — |
| Barreira Rúnica | Selo que protege a superfície; o HP da base | — |
| Runa | Magia recuperada no Draft; pertence a uma escola | `perks.json` |
| Escola de magia | Sinergia de runas: Arcana (base), Elétrica, Ígnea, Espectral | — |
| Choque | Marca elétrica que aumenta o dano recebido até o próximo disparo | — |
| Queimadura | Dano ígneo a cada 1 s (*Chama Persistente*) | `ignite` |
| Clone | Cópia temporária de orbe (70% do dano) | — |
| Visão Espectral | Runa Espectral (decisão 60) | `arcane_sight` |
| Forja Rúnica | Talento de ATK (decisão 60) | `atk` |
| Bumper Rúnico | Para-raios antigo da Ordem do Selo que acelera o orbe | — |
| Pilar de Obsidiana | Bloco de escuridão solidificada na arena | — |
| Anel Multiplicador | Portal da Ordem do Selo que duplica um orbe | — |
| Relíquia | Equipamento herdado da Ordem do Selo; cai do mini-chefe (~2:30) e do chefe (5:00) | — |
| Eco | A memória guardada numa relíquia; base da fusão | — |
| Expedição / run | Uma descida de ~5 min numa fase, medida por tempo; vence quem derrota o chefe (decisão 80) | — |
| Experiência (XP) | Ganha a cada abate; a barra cheia abre o Draft (decisão 81) | — |
| Draft | Escolha de 1 entre 3 runas ao subir de nível | — |
| Recarga | Tempo até o próximo disparo; reduzida por CDR | — |
| Fluxo Arcano | Runa Arcana repetível de recarga | `arcane_flow` |
| Mão Ligeira | Talento de recarga | `cdr` |
| Modo por ondas | Modo antigo por ondas e turnos, guardado para o futuro (decisão 77) | — |
| Ordem do Selo | A ordem extinta de magos que ergueu a Barreira (decisão 59) | — |
| O Inimigo Selado | O inimigo maior, selado sob as masmorras (decisão 59) | — |
| Capítulo | Grupo de fases (decisão 92) | — |
| Fase | Uma run dentro de um capítulo (decisão 92) | — |
| Campo de treino | Capítulo 0, 3 fases (decisão 106) | — |
| Campo das Gosmas | Capítulo 1, 10 fases (decisões 108 e 110) | `forest` |
| Mata Funda | Capítulo 2, a floresta; nome sugerido (decisão 108) [proposta] | — |
| Bosque das Lápides | Capítulo 3, dos goblins (decisão 108); deixou de ser o Cap. 1 | — |
| Mausoléu Antigo | Capítulo 4, prelúdio da Entrada da Cripta (decisão 108) | — |
| Entrada da Cripta | Capítulo depois do Mausoléu; número em aberto | — |
| Cripta Obsidiana | Capítulo futuro, número em aberto; hoje fase extra (decisão 96) | `chapter_1` |
| Covil | Capítulo futuro, número em aberto | — |
| Forja Abissal | Capítulo futuro (decisão 78) | — |
| Santuário Espectral | Capítulo futuro (decisão 78) | — |
| Inimigos e runas | Usar os nomes e ids de §6 e de `perks.json` | — |

---

## 9. Início do jogo mais longo (decisão 54)

**Ideia:** antes da obsidiana há a superfície em ruínas por onde o mago desce: o **Bosque das Lápides** (decisão 55), o cemitério-floresta sobre a cripta. Lá vivem monstros "de RPG" que nem sabem do Inimigo Selado, mas sentem a Barreira e ficam nervosos. *(Com a decisão 108 o Bosque das Lápides passou a ser o Cap. 3; os inimigos abaixo agora se dividem entre os Caps. 1–3, ver §5.1; a coluna Estreia é histórica.)* Cada inimigo novo é a **versão de treino** de um papel do Capítulo 1 (GDD §3.3), para o jogador aprender uma mecânica por vez.

### Inimigos novos [todos proposta; revistos para o tempo real, decisões 80 e 94]

| id sugerido | Nome | Lore (1 linha) | Papel (ensina) | Velocidade | Estreia |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `slime` | Gosma | Geleia que come musgo, moedas e às vezes botas; sobe porque a Barreira parece um doce. | Pressão básica, HP baixo (pré-`goblin`). | Lento | Fase 1 |
| `wolf` | Lobo Cinzento | Lobo faminto que segue o cheiro da magia até a Barreira. | **Corredor** (decisão 57): HP baixo, ensina priorizar alvo. | Rápido | Fase 2 |
| `mushroom` | Cogumelo Esporento | Fungo das lápides que estoura quando é incomodado, e ele é incomodado com facilidade. | Explosivo fraco: esporos em raio pequeno (pré-`bomb`, ensina reação em cadeia). | Lento | Fase 3 |
| `boar` | Javali de Casca | Javali com uma crosta de pedra na testa; só sabe atacar de frente, e é melhor nisso. | Escudo frontal (pré-`shield`, ensina tabela). | Médio | Fase 4 |
| `goblin_slinger` | Goblin Fundeiro | Goblin que viu o mago usar uma funda e copiou; mira mal, mas tenta muito. | Atirador: para a distância e dispara com recarga longa, 1 de dano (pré-`shooter`). | Médio | Fase 6 |
| `slime_big` | Gosma Grande | Gosma que comeu outras gosmas e se arrependeu. | Divisor: ao morrer gera 2 `slime` (pré-`splitter`). | Lento | Fase 7 |
| `moss_sprite` | Duende do Musgo | Espírito do bosque que cura qualquer coisa que pareça uma planta, e de longe tudo parece. | Curandeiro fraco, fica atrás dos outros (pré-`healer`). | Médio | Fase 8 |
| `miniboss_slime` | Rei Gosma | Gosma Grande que comeu uma coroa e agora se acha rei. | Chefe da fase 10: divide-se e convoca `slime`. | Lento | Fase 10 |

- **Velocidade** é a sensação para o jogador (lento, médio, rápido); os números ficam com o gameplay. As fases 5 e 9 não trazem papel novo (chefe e mistura).
- O `wolf` vem cedo para o tempo real cobrar reação desde o começo; os papéis que pedem tabela ou leitura de alvo (escudo, atirador, curandeiro) vêm depois.

**Entrada gradual dos inimigos da Cripta:** cada inimigo atual aparece **depois** do seu par de treino (ex.: `goblin` após `slime`, `shield` após `boar`, `bomb` após `mushroom`, `splitter` após `slime_big`, `shooter` após `goblin_slinger`, `healer` após `moss_sprite`). No máximo um papel novo por fase. Os da Cripta entram a partir do Mausoléu Antigo ou da Entrada da Cripta (em aberto; decisão 108).

### Estrutura antiga: Opção B — Capítulo 1 em fases (decisão 56; **revista pelas decisões 79 e 92**)
> Substituída: hoje o capítulo é um grupo de fases (decisão 92) e a ordem atual dos capítulos está em §5 (decisão 108). Fica só como histórico.
- A Cripta ganha 3 fases (runs separadas de 4 a 6 min): **Fase 1 Bosque** (só inimigos novos), **Fase 2 Entrada da Cripta** (mistura, inimigos atuais entrando), **Fase 3 Cripta** (o capítulo atual).
- Mantém capítulo, chefes, paleta e o mesmo arco (descer até o Senhor Obsidiana). Exige "fases" no schema de `chapters.json` e na seleção de capítulo.
- **Nota:** os detalhes mudam no marco de criação de capítulos.
- *Descartada:* Opção A (Capítulo 0 próprio antes do 1).

---

## 10. Guia de expansão (checklists)

**Inimigo novo**
- [ ] Tem um papel mecânico claro (GDD §3.3) ou um papel novo aprovado pelo dono.
- [ ] Tem um motivo para subir até a Barreira, ligado ao Inimigo Selado direta ou indiretamente (§4).
- [ ] Pertence a um capítulo e combina com a paleta dele; se vier de outro andar, a lore explica (como o Golem de Magma).
- [ ] O nome é curto e pt-BR, o id é em inglês e único em `enemies.json`, e entra no glossário.
- [ ] Lore de uma linha, com no máximo uma piada vinda do comportamento.

**Capítulo novo**
- [ ] Um andar com lugar, paleta, quem manda e uma mecânica de arena nova.
- [ ] Planta pista do próximo capítulo e explica algo do anterior.
- [ ] Mini-chefe que serve ao chefe; chefe que serve ao Inimigo Selado.
- [ ] Capítulos 4+ só depois de decisão do dono (decisão 51).

**Chefe**
- [ ] Tem história própria (quem era antes, o que trocou para servir ao Inimigo Selado).
- [ ] A mecânica reflete a história (ex.: medo de ficar sozinho → invoca reforços).
- [ ] Liga-se a pelo menos um chefe de outro capítulo.

**Escola ou magia (runa)**
- [ ] Magia nova: respeita a regra de ouro e o "não faz" da escola (§3).
- [ ] Escola nova: eixo livre, origem num lugar, cor livre e 4 runas (§3.4).
- [ ] O nome da runa evoca o efeito; o id é em inglês e único em `perks.json`.

**Equipamento**
- [ ] É relíquia da Ordem do Selo e cabe num dos 6 slots (GDD §5.2).
- [ ] O traço passivo cita uma escola ou a Arcana.
- [ ] Lendário tem dono histórico ligado a um capítulo.

**Texto no jogo:** só com briefing e pelo módulo de strings (decisão 53).

---

## 11. Nomes escolhidos (decisões 55, 59 e 60)

Ordem do Selo (a ordem de magos) · o mago, sem título (o herói) · o Inimigo Selado (o inimigo maior) · Visão Espectral (`arcane_sight`) · Forja Rúnica (talento `atk`). Propostos no M9: Fluxo Arcano (`arcane_flow`) e Mão Ligeira (talento `cdr`). Recusados: "Ordem da Funda", "Funda-Runas" e "A Fome Abaixo". O nome próprio do cajado, se o dono quiser, fica para o M8 junto dos lendários.

---

## 12. Itens do M8

6 espaços × 3 escolas (decisão 64: só nome e imagem, sem história por item). O nome muda só no Lendário.

| id | Nome base | Nome do Lendário |
| :--- | :--- | :--- |
| `staff_lightning` | Cajado Tempestuoso | Cajado de Vessa |
| `staff_fire` | Cajado de Brasa | Cajado de Kaldor |
| `staff_spectral` | Cajado Espectral | Cajado de Morwen |
| `orb_lightning` | Orbe de Faísca | Orbe de Ozric |
| `orb_fire` | Orbe de Magma | Orbe de Ignara |
| `orb_spectral` | Orbe do Além | Orbe de Sileas |
| `ring_lightning` | Anel Estático | Anel de Vessa |
| `ring_fire` | Anel de Cinzas | Anel de Kaldor |
| `ring_spectral` | Anel Errante | Anel de Morwen |
| `amulet_lightning` | Amuleto Para-raios | Amuleto de Ozric |
| `amulet_fire` | Amuleto da Forja | Amuleto de Ignara |
| `amulet_spectral` | Amuleto do Véu | Amuleto de Sileas |
| `cloak_lightning` | Capa de Tormenta | Capa de Vessa |
| `cloak_fire` | Capa Chamuscada | Capa de Kaldor |
| `cloak_spectral` | Capa da Névoa | Capa de Morwen |
| `boots_lightning` | Botas do Relâmpago | Botas de Ozric |
| `boots_fire` | Botas de Lava | Botas de Ignara |
| `boots_spectral` | Botas Silentes | Botas de Sileas |

**Mestres da Ordem do Selo** (2 por escola, ligados ao capítulo da escola; §3 e §5):
- **Vessa** (Elétrica, Cripta Obsidiana): prendeu as tempestades nos Bumpers Rúnicos.
- **Ozric** (Elétrica, Cripta Obsidiana): guardião dos para-raios; dizem que nunca parou quieto.
- **Kaldor** (Ígnea, Forja Abissal): roubou o magma da Forja e pagou com as mãos.
- **Ignara** (Ígnea, Forja Abissal): domou o magma nas runas; ninguém a viu esfriar.
- **Morwen** (Espectral, Santuário Espectral): a primeira a aprender com os fantasmas.
- **Sileas** (Espectral, Santuário Espectral): atravessou paredes até virar uma delas.

**Como orienta conteúdo:** item novo segue o padrão "<Espaço> <adjetivo da escola>" no nome base e "<Espaço> de <Mestre>" no Lendário; mestre novo precisa de escola e capítulo.
