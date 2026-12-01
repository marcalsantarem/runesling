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

### Sequência da campanha (decisões 79, 92–97)
Um **capítulo** é um grupo de **fases**; cada **fase** é uma run (decisão 92). As fases liberam em sequência: vencer uma libera a próxima (decisão 97).

| Ordem | Nome | Papel no mundo |
| :--- | :--- | :--- |
| Fase avulsa | Campo de treino | Fora de capítulo: onde o mago aprende a funda antes de descer (decisão 93; §5.0). |
| Cap. 1 | Bosque das Lápides | Cemitério-floresta sobre a cripta, 10 fases (decisão 94; §5.1). |
| Fase extra | Cripta Obsidiana | A cripta atual (`chapter_1`), jogável como fase extra ao terminar o Bosque, até o capítulo dela existir (decisão 96). |
| Cap. 2 | Entrada da Cripta | Onde o bosque vira pedra e os mortos da Ordem começam; outro marco (decisão 94). |
| Cap. 3 | Cripta Obsidiana | O capítulo da cripta, do Senhor Obsidiana (§5.2). |
| Cap. 4 | Covil | Abaixo da cripta; detalhes depois. |

- **Futuros (decisão 78):** Forja Abissal e Santuário Espectral. A lore abaixo continua valendo como guia, mas o número de capítulo deles fica em aberto.

### 5.0 Campo de treino (fase avulsa) [proposta]
- **Lugar:** o pátio de treino da Ordem do Selo, na beira do bosque, sob a luz da Barreira. Grama aparada, alvos de palha e runas de giz no chão. Ainda não é dark: é a última vez que o mundo parece seguro.
- **Tom:** leve e com humor; os bonecos foram animados por uma runa de treino que ninguém desligou quando a Ordem acabou.
- **Inimigos:**
  - `training_dummy` — **Boneco de Treino**: saco de palha num poste com pernas de runa; anda devagar e reclama baixinho quando apanha. Lento; ensina mirar e a recarga.
  - `training_dummy_shield` — **Boneco de Escudo**: o mesmo boneco com uma tampa de barril pregada na frente; nunca entendeu por que os orbes vêm de lado. Lento; ensina tabela (antes do `boar`).
- **Chefe:** `boss_training_dummy` — **Boneco-Mestre**: o boneco que treinou três gerações de aprendizes e ainda acha que é ele quem dá a aula; convoca `training_dummy` como "alunos". Ensina chefe, reforços e o fim da fase.
- **Como orienta conteúdo:** nada do Campo de treino serve ao Inimigo Selado; os bonecos são da Ordem e só testam o mago.

### 5.1 Capítulo 1 — Bosque das Lápides [proposta]
Uma descida pelo cemitério-floresta, da cerca do bosque até a boca da cripta. Cada fase é um lugar mais fundo e mais escuro; os monstros do bosque não sabem do Inimigo Selado, mas sentem a Barreira (§9). Só as fases 5 e 10 têm chefe; as outras terminam ao sobreviver até o fim do tempo (decisão 95).

| Fase | Nome | Papel novo (§9) | 1 linha |
| :--- | :--- | :--- | :--- |
| 1 | Cerca Torta | `slime` | A entrada do bosque, onde as gosmas comem o musgo das primeiras lápides. |
| 2 | Trilha dos Uivos | `wolf` | Uma trilha estreita entre cruzes caídas; os lobos seguem o cheiro da magia. |
| 3 | Clareira dos Esporos | `mushroom` | Lápides cobertas de cogumelos que estouram ao menor susto. |
| 4 | Vala dos Javalis | `boar` | Uma vala de terra revirada onde os javalis atacam sempre de frente. |
| 5 | Casa do Coveiro | chefe da fase 5 | A cabana do coveiro, no meio do bosque, com covas abertas em volta. |
| 6 | Capela Caída | `goblin_slinger` | Ruínas de uma capela; os goblins usam o telhado como torre de tiro. |
| 7 | Lagoa de Lodo | `slime_big` | Um charco onde as gosmas se juntam e engordam. |
| 8 | Jardim das Lápides | `moss_sprite` | O canteiro mais antigo, onde os duendes cuidam de tudo que é verde. |
| 9 | Mausoléu Partido | — (mistura) | O último abrigo antes da cripta; todos os papéis do bosque juntos, sem novidade. |
| 10 | Poço do Rei | chefe da fase 10 | Um poço de lodo na boca da cripta, onde o Rei Gosma montou o trono. |

- **Chefe da fase 5:** `boss_gravedigger` — **Coveiro Oco**: coveiro do bosque que cava há cem anos na direção da cripta, porque a terra sussurra que lá embaixo tem alguém que paga bem; levanta lápides como escudo e convoca `slime` das covas. É o primeiro servo do Inimigo Selado que o mago encontra, e nem sabe disso.
- **Chefe da fase 10:** `miniboss_slime` — **Rei Gosma** (§9): Gosma Grande que comeu uma coroa e agora se acha rei; divide-se e convoca `slime`. O id fica o de §9; se virar chefe nos dados, sugerir `boss_slime_king`.
- **Pista do próximo:** o Coveiro cavava rumo à Entrada da Cripta; o Rei Gosma comeu a coroa de um morto da Ordem do Selo.

Descida em andares. Cada capítulo **planta** uma pista do próximo.

### 5.2 Cripta Obsidiana — Cap. 3 (`chapter_1`; hoje fase extra, decisão 96)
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
| Campo de treino | Fase avulsa, fora de capítulo (decisão 93) | — |
| Bosque das Lápides | Capítulo 1, 10 fases (decisão 94) | — |
| Entrada da Cripta | Capítulo 2 | — |
| Cripta Obsidiana | Capítulo 3 (decisão 91); hoje fase extra (decisão 96) | `chapter_1` |
| Covil | Capítulo 4 | — |
| Forja Abissal | Capítulo futuro (decisão 78) | — |
| Santuário Espectral | Capítulo futuro (decisão 78) | — |
| Inimigos e runas | Usar os nomes e ids de §6 e de `perks.json` | — |

---

## 9. Início do jogo mais longo (decisão 54)

**Ideia:** antes da obsidiana há a superfície em ruínas por onde o mago desce: o **Bosque das Lápides** (decisão 55), o cemitério-floresta sobre a cripta. Lá vivem monstros "de RPG" que nem sabem do Inimigo Selado, mas sentem a Barreira e ficam nervosos. Cada inimigo novo é a **versão de treino** de um papel do Capítulo 1 (GDD §3.3), para o jogador aprender uma mecânica por vez.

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

**Entrada gradual dos inimigos da Cripta:** cada inimigo atual aparece **depois** do seu par de treino (ex.: `goblin` após `slime`, `shield` após `boar`, `bomb` após `mushroom`, `splitter` após `slime_big`, `shooter` após `goblin_slinger`, `healer` após `moss_sprite`). No máximo um papel novo por fase. Como o Bosque usa só os inimigos de §9 (decisão 94), os da Cripta entram na Entrada da Cripta (Cap. 2).

### Estrutura antiga: Opção B — Capítulo 1 em fases (decisão 56; **revista pelas decisões 79 e 92**)
> Substituída: hoje o capítulo é um grupo de fases (decisão 92) e o Bosque é o Cap. 1 com 10 fases (§5.1). Fica só como histórico.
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
