# Backlog

Regras em [`modo_trabalho/Tasks.md`](../modo_trabalho/Tasks.md). Tamanho: P (≤1 sessão), M (1–2), G (3+).

## M1 (v0.2.0): Fundação

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-001 | Estrutura do projeto: Vite + TS + Phaser 3, pastas do GDD, Vitest, scripts npm, cena placeholder (tam. M) | M1 | AG07 | feita |
| T-002 | CI no GitHub Actions: `npm ci`, testes e build em push/PR na `dev` (tam. P) | M1 | AG07 | feita (não rodou no Actions ainda) |
| T-003 | Deploy por tag no Netlify, endereço por versão (decisão 6) (tam. P) | M1 | AG07 | feita (deploy real só na tag) |
| T-009 | PWA: manifest, service worker com cache offline, ícones provisórios, instalável em retrato (decisão 7) (tam. P) | M1 | AG07 | feita (ícones provisórios) |
| T-010 | Deploy em produção a cada merge na `main` (decisão 8) (tam. P) | M1 | AG07 | feita (confirma no 1º merge) |
| T-011 | Deploy a cada push na `dev` em `dev--runesling.netlify.app` (decisão 9) (tam. P) | M1 | AG07 | feita |
| T-004 | Validação do M1 e tag v0.2.0 (tam. P) | M1 | AG03 + AG00 | feita (passa com ressalvas; falta a tag após o merge) |


## Fora de marco

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-012 | Remover o deploy por tag do `deploy.yml` (decisão 11) (tam. P) | M2 | AG07 | feita |
| T-084 | (BRF-081) Ressalva M6-01 do QA: Phaser cria um 2º `AudioContext` antes do 1º toque; usar `audio: { noAudio: true }` (`src/main.ts:29`) (tam. P) | — | AG07 | feita |
| T-085 | (BRF-082) Ressalva M6-02 do QA: contador de combo ao vivo fica até 18,5 px sob o banner da onda (`src/scenes/fx/combo.ts`) (tam. P) | — | AG09 | feita |
| T-086 | Refazer `item_ring_lightning` e `item_ring_fire` no estilo do `item_ring_spectral` (aro fino, pedra em cima presa em garras); hoje parecem pneus e destoam (dono adiou) (tam. P) | — | AG08 | adiada pelo dono |
| T-089 | (BRF-083) Ressalvas menores do QA do M8: revelação do drop do chefe por cima do Fim de run (`src/ui/index.ts`); linha "Runa inicial" da gaveta com ▲ em vez de "·" (`src/ui/equipment.ts`); linha "Fusão n/3" na revelação (`src/ui/itemReveal.ts`) (tam. P) | — | AG02 | feita |
| T-113 | Ressalvas menores do QA do M9: Draft e revelação do mini-chefe abrem juntos (`src/ui/index.ts`); 7ª runa cortada em 360 px (`src/ui/hud.ts`); inimigos e chefes nascem sob a faixa do topo (chefes em `y: 76` em `src/data/stages.json`); combo atrás do Fim de run (tam. P) | M11 | AG02 + AG01 | feita (M11, T-113) |
| T-118 | Esteira de arte com opção de emenda para chão (tileável); hoje a correção dos chãos do M10 foi feita fora da esteira e um `assets:all --force` a desfaz (tam. P) | M11 | AG08 | feita (M11, T-118) |
| T-121 | `index.html:47` usa `/assets/ui/ui_map_bg.webp` sem `?v=`: fica fora do precache e sem versão (achado da T-120) (tam. P) | — | AG02 | feita (na T-135) |
| T-114 | GDD ainda cita turnos e ondas em §2.2, §3.3, §4, §5.3, §5.4, §6 e §9.2 (ver `docs/qa/qa-M9.md`) (tam. P) | M11 | AG06 | feita (M11, T-114) |
| T-090 | (BRF-080) Velocidade 1× / 1,5× gravada no save; nova partida já começa na última usada (pedido do dono) (tam. P) | — | AG04 | feita |
| T-176 | Para o M14: ouro sobrando a partir do meio do Cap. 2 (talentos no máximo; 64 de ouro/min no Cap. 2 contra 36 no Cap. 1): novos usos ou teto de talentos, e ouro por capítulo (decisão 141) (tam. M) | M14 | AG04 | a fazer |
| T-177 | Para o M14: `hpMult` do Cap. 2 oscila por causa do bot que ignora a arena; rever com jogador real e/ou bot que mira usando a geometria (decisão 141) (tam. M) | M14 | AG04 | a fazer |

## M2 (v0.3.0): Núcleo puro

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-005 | JSONs de conteúdo do Capítulo 1 (enemies, perks, arenas, chapters, talents) e tipos/schemas (tam. M) | M2 | AG04 | feita |
| T-006 | `PhysicsEngine` puro com sub-stepping, círculo/AABB, escudo frontal, amortecimento e testes (tam. M) | M2 | AG01 | feita (chão e ghost/wall_clone vão na T-007) |
| T-007 | `CombatResolver`: dano, perks, sinergias, cadeia de mortes, fim de turno, com testes (tam. G) | M2 | AG01 | feita (regras confirmadas nas decisões 13–15) |
| T-013 | Ressalvas do QA do M2: Orbe Fantasma sobre Cavaleiro com `blocked` falso (M2-02) ponta da previsão fora da margem (M2-03), chão não ativa a Tabela Letal (decisão 16) e +60 da vitória sem a Cobiça (decisão 17) (tam. P) | M2 | AG01 | feita |
| T-014 | Versão 0.3.0 em `package.json` e no teste de versão (tam. P) | M2 | AG07 | feita |
| T-008 | Validação do M2 e tag v0.3.0 (tam. P) | M2 | AG03 + AG00 | feita (passa com ressalvas; falta versão e tag) |

## M3 (v0.4.0): Partida jogável

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-015 | Fluxo de cenas, contrato do EventBus partida ↔ UI e fontes .woff2 empacotadas (decisão 24) (tam. P) | M3 | AG07 | feita |
| T-016 | Save do jogador (ouro, melhor onda, talentos, configurações) e compra de talentos sobre o SaveManager (decisão 26) (tam. P) | M3 | AG04 | feita |
| T-017 | BattleScene: desenho procedural, mira em qualquer ponto, previsão, partida ligada ao Match, 2× e Recolher (decisão 19) (tam. G) | M3 | AG01 | feita |
| T-018 | UI: strings pt-BR, CSS com variáveis, HUD, barra inferior, Draft, Menu, Talentos, Fim de run, Pausa/configurações (decisões 22, 23, 25) (tam. G) | M3 | AG02 | feita |
| T-019 | Game feel básico: hit-flash, números flutuando, tremida de tela, partículas simples (decisão 21) (tam. P) | M3 | AG01 | feita |
| T-020 | Versão 0.4.0 (tam. P) | M3 | AG07 | feita |
| T-022 | Ressalvas do QA do M3 (UI): HUD não bloqueia a mira onde cobre o campo (M3-01); chaves de strings para os textos da cena (M3-02); rótulos 1× / 1,5× (decisão 27) (tam. P) | M3 | AG02 | feita |
| T-023 | Ressalvas do QA do M3 (cena): textos da cena via `strings.ts` (M3-02) e fonte 900 inexistente (M3-03); velocidade (decisão 27); recolher automático (decisão 28) (tam. P) | M3 | AG01 | feita |
| T-021 | Validação do M3 e tag v0.4.0 (tam. P) | M3 | AG03 + AG00 | feita (passa com ressalvas; falta a tag) |

## M4 (v0.5.0): Pipeline de arte

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-024 | Guia visual (`docs/arte.md`) e manifesto com o prompt exato de cada imagem, âncoras primeiro (decisões 29, 31, 32) (tam. P) | M4 | AG08 | feita |
| T-025 | Pipeline: ingestão das imagens do dono, recorte de fundo, trim/centro/máscara circular, atlases WebP e `preview.html` (decisão 30) (tam. M) | M4 | AG08 | feita |
| T-026 | Rodar o pipeline com as imagens do dono e gerar os atlases (depende das imagens) (tam. P) | M4 | AG08 | feita (31/31 imagens) |
| T-027 | Cena usa os sprites por `spriteKey` (com fallback procedural), chão e moldura da arena (tam. M) | M4 | AG01 | feita |
| T-028 | Ícones de runas e talentos na UI: Draft, Talentos, faixa de runas (decisão 32) (tam. P) | M4 | AG02 | feita |
| T-029 | Carregar atlases no Boot, ícone definitivo do PWA e versão 0.5.0 (tam. P) | M4 | AG07 | feita |
| T-031 | UI só pede ícones que existem (usar a lista de assets do build, `src/core/assetManifest.ts`) e favicon do site, para não gerar 404 no console (tam. P) | M4 | AG02 + AG07 | feita |
| T-032 | Pilar: sprite esticado para o retângulo exato da colisão (decisão 34) (tam. P) | M4 | AG01 | feita |
| T-033 | Revisar `icon_static_crit`: em 34 px se confunde com `icon_chain_lightning` (dono decide depois) (tam. P) | M4 | AG08 | a fazer |
| T-034 | PWA se atualiza sozinho: recarregar quando houver versão nova e checar atualização periodicamente (o aparelho do dono ficou preso numa versão antiga) (tam. P) | M4 | AG07 | feita |
| T-042 | Tirar do build a fonte do ícone do app (`app_icon.png`, 1,1 MB, só serve para gerar os ícones) e conferir o peso do build (dist em 3,8 MB, limite 4 MB) (tam. P) | M4 | AG07 + AG08 | feita (dist 2,1 MB) |
| T-043 | Largura da moldura lateral (hoje 10 px): dono decide depois de testar no celular (tam. P) | M4 | AG01 | adiada pelo dono |
| T-030 | Validação do M4 e tag v0.5.0 (tam. P) | M4 | AG03 + AG00 | feita (passa com ressalvas; falta a tag) |

## M5 (v0.6.0): Nova UI

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-035 | Mockups das 3 direções visuais da UI (Menu, HUD e Draft em cada) para o dono escolher (decisão 38) (tam. P) | M5 | AG08 | feita |
| T-036 | Guia de UI da direção A e prompts das peças de UI para o Gemini (molduras 9-slice, botões, fitas, cartas por sinergia, ícones do HUD) (tam. P) | M5 | AG08 | feita |
| T-037 | Menu e Talentos na direção A, primeiro com peças em CSS como no mockup (tam. M) | M5 | AG02 | feita (peças em CSS até a T-039) |
| T-038 | HUD, Draft, Fim de run e Pausa na direção A, com animações de UI (entrada dos modais, toque nos botões, cartas do Draft) (tam. M) | M5 | AG02 | feita (peças em CSS até a T-039) |
| T-039 | Processar as peças de UI geradas pelo dono e trocar o CSS provisório por elas (depende das imagens) (tam. M) | M5 | AG08 + AG02 | feita (36 peças) |
| T-044 | Ressalvas do QA do M4 na UI: "+" do ouro parece botão sem ação (M4-01); capturar e revisar a tela de derrota nova (M4-02) (tam. P) | M5 | AG02 | feita |
| T-052 | Mockups da nova tela inicial: 3 conceitos (cripta viva, mapa de expedição, lançador em destaque) × 2 variações cada (tam. P) | M5 | AG08 | feita (dono escolhe) |
| T-053 | Mais mockups da tela inicial em outros estilos: acampamento, grimório, arcano neon × 2 variações (tam. P) | M5 | AG08 | feita (dono escolhe) |
| T-054 | Mockup final da tela inicial: 2a com o título na posição da 2b (tam. P) | M5 | AG08 | feita |
| T-055 | Botão JOGAR menos genérico (4 variações) e mockups de Partida, Runas (Draft), Fim de run e Talentos no estilo da tela inicial final (tam. M) | M5 | AG08 | feita (dono escolhe o botão) |
| T-056 | Comportamento de app: sem arrastar além da tela, sem zoom por toque duplo/pinça, sem seleção de texto (decisão 46) (tam. P) | M5 | AG07 + AG02 | feita (falta conferir em iPhone real) |
| T-057 | Aplicar a UI validada (decisões 44 e 45): tela inicial em mapa, botão placa de ferro, Partida, Runas, Fim de run e Talentos, com peças em CSS (tam. G) | M5 | AG02 | feita (falta conferir no aparelho) |
| T-058 | Atualizar os prompts das peças de UI para o estilo validado (botão placa de ferro, fundo e nós do mapa, escudo rachado da derrota) antes de o dono gerar (tam. P) | M5 | AG08 | feita |
| T-060 | Refazer `ui_card_fire`, `ui_card_spectral` e `ui_card_core` no mesmo estilo da `ui_card_lightning` (geradas em IAs diferentes; dono refaz depois) (tam. P) | M5 | AG08 | adiada pelo dono |
| T-061 | Botão temporário na tela inicial para resetar o save (testar derrota); remover antes do MVP Web, M15 (tam. P) | M5 | AG02 + AG04 | feita (remover antes do M15) |
| T-062 | Peças de UI não aparecem no Safari/iPhone: URL relativa em variável CSS (tam. P) | M5 | AG02 | feita (falta conferir no iPhone) |
| T-063 | Recolher sempre visível na barra (desativado quando os orbes estão parados) e faixa de runas zerada ao iniciar nova partida (hoje mostra as da partida anterior até o 1º draft) (tam. P) | M5 | AG02 | feita |
| T-065 | Ressalvas do QA do M5: fallback CSS da placa se a imagem falhar (M5-01); textos cortados em 360×640 na dica e nos nomes de talentos (M5-02) (tam. P) | M6 | AG02 | feita |
| T-040 | Versão 0.6.0 (tam. P) | M5 | AG07 | feita |
| T-064 | Limitar o jogo na web a uma moldura de celular (largura/altura máximas, centralizada, fundo decorativo nas laterais) para não esticar HUD e barras em monitores grandes; corrigir a fita de onda cortada ("ON...") (tam. P) | M5 | AG07 + AG02 | feita |
| T-041 | Validação do M5 e tag v0.6.0 (tam. P) | M5 | AG03 + AG00 | feita (passa com ressalvas; falta a tag) |

## M6 (v0.7.0): Game feel

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-045 | Motor de som sintetizado (Web Audio): catálogo de efeitos por evento, tom pelo combo, variação ±8%, liberação no 1º toque, volume e mudo (decisão 39) (tam. M) | M6 | AG11 | feita (falta ouvir no aparelho) |
| T-046 | Ligar os sons aos eventos da partida e da UI (impacto, bumper, explosão, raio, morte, barreira, draft, botões) (tam. P) | M6 | AG01 + AG02 | feita |
| T-047 | Partículas com brilho aditivo e bloom leve; squash e tremida de tela mais fortes (decisão 41) (tam. M) | M6 | AG09 | feita (ganchos na cena vão na T-066) |
| T-048 | Contador de combo visível durante o voo, com cor e escala crescentes (decisão 41) (tam. P) | M6 | AG09 | feita (ligação na cena vai com a T-066) |
| T-049 | Configurações: volume dos efeitos (o liga/desliga já existe) e "reduzir movimento" (decisão 42) (tam. P) | M6 | AG02 + AG04 | feita |
| T-066 | Ligar os ganchos novos do fx na cena: impacto com força e squash elástico (`SquashSpring`) no inimigo e no orbe, efeito espectral no Orbe Fantasma e no Eco do Teto (tam. P) | M6 | AG01 | feita |
| T-067 | Fecho "COMBO ×N!" aparece sob o banner da onda: reposicionar ou adiar o fecho quando houver banner (tam. P) | M6 | AG09 | feita |
| T-050 | Versão 0.7.0 (tam. P) | M6 | AG07 | feita |
| T-051 | (BRF-072) Validação do M6 e tag v0.7.0 (tam. P) | M6 | AG03 + AG00 | feita (passa com ressalvas; tag após o merge) |

## M7 (v0.8.0): Lore básica

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-068 | Bíblia do mundo em `docs/narrativa.md`: premissa, tom, o mago, escolas de magia (sinergias), capítulos 1 a 3, inimigos e chefes, gancho dos equipamentos, glossário e guia de como criar conteúdo novo coerente (decisões 48–51) (tam. M) (BRF-061) | M7 | AG06 | feita (falta leitura do dono) |
| T-069 | Ajustes da bíblia após a leitura do dono: nomes recusados com 3 opções cada, Opção B, corredor aprovado, Arcana (decisões 55–58) (BRF-062) (tam. P) | M7 | AG06 | feita |
| T-072 | Trocar "Núcleo" por "Arcana" no nome da sinergia base na UI (`synergy.core` em `src/ui/strings.ts`) (decisão 58) (BRF-063) (tam. P) | M7 | AG02 | feita |
| T-073 | Aplicar na bíblia os nomes escolhidos (decisões 59–60) (BRF-064) (tam. P) | M7 | AG06 | feita |
| T-074 | Renomear a runa Visão Arcana → Visão Espectral e o talento Forja Arcana → Forja Rúnica no jogo e no GDD (decisão 60) (BRF-065) (tam. P) | M7 | AG04 | feita |
| T-070 | (BRF-073) Versão 0.8.0 (tam. P) | M7 | AG07 | feita |
| T-071 | (BRF-074) Validação do M7 (coerência da bíblia com GDD e dados; suíte uma vez) e tag v0.8.0 (tam. P) | M7 | AG03 + AG00 | feita (passa com ressalvas; título do GDD §4.4 corrigido pelo AG00) |

## M8 (v0.9.0): Retenção — equipamentos e fusão

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-075 | (BRF-066) Catálogo e regras: `items.json` (6 espaços × 3 itens, 5 raridades, números por raridade, runa do Épico, efeito do Lendário), chances de raridade, preço do baú, cor do Incomum; contrato de dados para AG01/AG02 (decisões 62–69) (tam. M) | M8 | AG04 | feita |
| T-076 | (BRF-067) Nomes dos 18 itens (e do mestre de cada Lendário) coerentes com `docs/narrativa.md` (decisões 64 e 66) (tam. P) | M8 | AG06 | feita |
| T-077 | (BRF-068) Lógica de meta: inventário empilhado no save (com migração), equipar/desequipar, fusão 3→1, sorteio de raridade, baú, bônus dos itens na largada da run (tam. M) | M8 | AG04 | feita |
| T-078 | (BRF-069) Partida: drop ao vencer onda 7 e chefe, runa inicial do Épico, efeitos dos Lendários (tam. M) | M8 | AG01 | feita (falta jogar no navegador) |
| T-079 | (BRF-070) UI: tela Equipamentos (espaços, inventário ×N, Fundir), baú no menu, itens ganhos no Fim de run, ícones provisórios (tam. M) | M8 | AG02 | feita (ícones provisórios) |
| T-080 | (BRF-071) Prompts dos 18 ícones de item e das molduras de raridade, para o dono gerar no Gemini (tam. P) | M8 | AG08 | feita |
| T-081 | (BRF-075) Processar os ícones enviados pelo dono e trocar os provisórios (tam. P) | M8 | AG08 | feita (boots_spectral com manchinhas quase invisíveis no calcanhar) |
| T-082 | (BRF-076) Versão 0.9.0 (tam. P) | M8 | AG07 | feita |
| T-087 | (BRF-077) Mockups da nova UI de itens: 3 direções (Archero, Diablo/RPG, usabilidade) para Equipamentos, caixas de item e revelação de drop (decisões 71–73) (tam. M) | M8 | AG02 | feita (espera escolha do dono) |
| T-088 | (BRF-078) Implementar a nova UI de itens: direção C com moldura da A e drop da B (decisões 74–75) (tam. M) | M8 | AG02 | feita |
| T-083 | (BRF-079) Validação do M8 e tag v0.9.0 (tam. P) | M8 | AG03 + AG00 | feita (passa com ressalvas; tag após o merge) |

## M9 (v0.10.0): Tempo real e experiência

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-091 | (BRF-084) Protótipo da partida em tempo real na Cripta, como padrão do jogo (ondas só com `?modo=ondas`): inimigos contínuos com velocidade, disparo por recarga, XP abre o Draft, ~5 min com mini-chefe e chefe; ondas intactas (decisões 80, 81 e 83) (tam. M) | M9 | AG01 + AG04 | feita (protótipo; espera o teste do dono) |
| T-093 | (BRF-085) Ajustes do protótipo após teste no iPhone: topo sombreado (HP e ouro ilegíveis), contador do atirador com números quebrados → indicador de carga, nome do chefe cortado, HUD de orbes, recarga 0,8 → 2,0 s (tam. P) | M9 | AG01 | feita (espera novo teste do dono) |
| T-094 | (BRF-086) Tela inicial sem contagem de ondas; rolagem dos Talentos não volta ao topo ao comprar (pedido do dono) (tam. P) | M9 | AG02 | feita |
| T-095 | (BRF-087) Textos de runas, itens e talentos para o tempo real: sem "tacada", "turno" e "onda" (pedido do dono) (tam. P) | M9 | AG04 | feita |
| T-092 | Ajustes do protótipo após o teste do dono e quebra do resto do M9 em tasks (tam. P) | M9 | AG00 | feita (T-093 a T-102) |
| T-096 | (BRF-088) CDR: talento `cdr`, Botas com redução de recarga, runa Arcana `arcane_flow`; recorde por tempo e chefe vencido no perfil (decisões 82, 86, 87) (tam. M) | M9 | AG04 | feita |
| T-097 | (BRF-089) Efeitos no tempo real: queimadura e Choque por tempo, tempos próprios de atirador/curandeiro/Capa/invocação, tiro na fila, revelação pausa, `run:ended` com tempo/nível/abates, sem Recolher (decisões 80, 87, 88) (tam. M) | M9 | AG01 | feita |
| T-098 | (BRF-090) UI do tempo real: Fim de run com tempo/nível/abates, recorde na tela inicial, HUD sem Recolher (decisões 87, 88) (tam. M) | M9 | AG02 | feita |
| T-099 | (BRF-091) Bíblia, glossário e GDD no tempo real; nome da runa e do talento de recarga (tam. P) | M9 | AG06 | feita (nomes em proposta) |
| T-100 | (BRF-092) Prompt do ícone da runa de recarga para o dono gerar no Gemini e processamento (tam. P) | M9 | AG08 | feita (prompt pronto; espera a imagem do dono) |
| T-103 | (BRF-094) Processar o ícone `icon_arcane_flow` e trocar o provisório (tam. P) | M9 | AG08 | feita |
| T-101 | (BRF-093) Versão 0.10.0 (tam. P) | M9 | AG07 | feita |
| T-102 | (BRF-095) Validação do M9 e tag v0.10.0 (tam. P) | M9 | AG03 + AG00 | feita (passa com ressalvas; tag após o merge) |

## M10 (v0.11.0): Caps. 0 e 1

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-104 | (BRF-096) Bíblia do Bosque: nomes e lore das 10 fases, dos bonecos de treino e do Boneco-Mestre, chefe da fase 5; revisar os 8 inimigos da §9 para o tempo real (decisões 92–95) (tam. P) | M10 | AG06 | feita (nomes em proposta) |
| T-105 | (BRF-097) Estrutura de dados capítulo → fases (`chapters.json`), progresso por fase no save (liberadas, vencidas, bônus da 1ª vitória) com migração, Campo de treino avulso e Cripta como fase extra (decisões 92, 93, 96, 97) (tam. M) | M10 | AG04 + AG07 | feita |
| T-106 | (BRF-098) Proposta numérica das 11 fases (Campo + Bosque 1–10): inimigos, velocidade, ritmo, duração, chefes 5 e 10, ouro; para o dono aprovar fase a fase (decisão 94) (tam. M) | M10 | AG04 | feita (espera aprovação do dono) |
| T-115 | (BRF-100) Duração fixa por tipo de fase: Campo 2:00, normais 3:00, Bosque 5 4:00, Bosque 10 5:00 (decisão 103); velocidade 1,5× → 2× (decisão 104) (tam. P) | M10 | AG04 | feita |
| T-107 | (BRF-101) Fases e inimigos novos no tempo real: Gosma, Cogumelo, Javali, Gosma Grande, Coveiro Oco, Rei Gosma, bonecos de treino e Boneco-Mestre (decisões 100 e 101) (tam. M) | M10 | AG01 | feita |
| T-108 | (BRF-102) UI: fases como nós no mapa da tela inicial, capítulo, bloqueio em sequência, dicas da 1ª vez no Campo de treino, bônus da 1ª vitória no Fim de run (tam. M) | M10 | AG02 | feita |
| T-109 | (BRF-099) Prompts da arte do Bosque e do Campo (inimigos, bonecos, chefes, chão) para o dono gerar no Gemini (tam. P) | M10 | AG08 | feita (espera imagens do dono) |
| T-116 | (BRF-103) Drop de 1 item nas fases sem chefe; com chefe segue 1–2 (decisão 105) (tam. P) | M10 | AG01 | feita |
| T-110 | (BRF-104 parte 1: Campo; BRF-112 parte 2: Bosque) Processar a arte enviada pelo dono (tam. P) | M10 | AG08 | feita |
| T-117 | (BRF-105) Fim de run compacto: tirar frase, selos de recorde/chefe e linhas de 1ª vitória/fase liberada; botão de sair visível no iPhone (pedido do dono) (tam. P) | M10 | AG02 | feita |
| T-119 | (BRF-106) Medalhões do atlas vazios no Safari do iPhone (nó do mapa e Fim de run): trocar o `calc` com variáveis por valores calculados em JS (tam. P) | M10 | AG02 | feita (a causa real era o cache, T-120) |
| T-120 | (BRF-107) Assets novos não chegam ao iPhone: `/assets/*` imutável sem hash no nome; revalidar e versionar as URLs (tam. P) | M10 | AG07 | feita |
| T-122 | (BRF-108) Capítulo 0 em 3 fases: dados (`training_1..3`, `itemDrops`), capítulo `training` e migração do save (decisão 106) (tam. P) | M10 | AG04 | feita |
| T-123 | (BRF-109) Drops por fase respeitando `itemDrops` (decisão 106) (tam. P) | M10 | AG01 | feita |
| T-124 | (BRF-110) Capítulo 0 no mapa e dicas só na Fase 1 (decisão 106) (tam. P) | M10 | AG02 | feita |
| T-125 | (BRF-111) Arenas do Capítulo 0: fases 1 e 2 sem obstáculos; fase 3 com dois anéis 2× no lugar dos bumpers (decisão 107) (tam. P) | M10 | AG04 | feita |
| T-126 | (BRF-113) Bíblia do novo Cap. 1: 3 opções de nome ("campo de …"), lore do Cogumelo espinhoso e do chefe-cogumelo (fase 5); esqueleto dos caps. 2 (floresta), 3 (Bosque das Lápides) e 4 (Mausoléu Antigo) (decisão 108) (tam. P) | M10 | AG06 | feito |
| T-127 | (BRF-114) Dados do novo Cap. 1 "Campo das Gosmas" (decisão 110): sem Javali e sem Coveiro; estreias de Gosma, Cogumelo, Cogumelo espinhoso e Gosma Grande; chefe-cogumelo na fase 5 (4:00) e Rei Gosma na 10; nome escolhido (decisão 108) (tam. M) | M10 | AG04 | feita |
| T-128 | (BRF-120) Mecânicas novas: ataque do Cogumelo espinhoso e chefe-cogumelo (tam. M) | M10 | AG01 | feita |
| T-129 | (BRF-115) Prompts e processamento da arte nova: Cogumelo espinhoso, chefe-cogumelo e, se o nome pedir, chão do Cap. 1 (tam. P) | M10 | AG08 | feita (aguarda as imagens do dono) |
| T-130 | (BRF-116) Fim do tempo em fase sem chefe: parar de nascer monstros, aviso "Derrote os inimigos restantes", vitória só sem inimigos (decisão 112) (tam. P) | M10 | AG01 | feita |
| T-131 | (BRF-117) Inimigos 10% maiores: sprite e área de acerto (decisão 113) (tam. P) | M10 | AG01 | feita |
| T-132 | (BRF-118) Após vitória, seleção pula para a fase recém-liberada (decisão 111) (tam. P) | M10 | AG02 | feita |
| T-133 | (BRF-119) Botão "Próxima fase" no Fim de run, só quando a vitória acabou de liberar a próxima; "Jogar de novo" repete a fase jogada (decisão 114) (tam. P) | M10 | AG02 | feita |
| T-134 | (BRF-121) Velocidade: normais +30%, chefes e mini-chefes +15% (decisão 115) (tam. P) | M10 | AG01 | feita |
| T-135 | (BRF-124) Chão do Campo das Gosmas não carrega: `floor_slime_field` falta em `src/core/assetManifest.ts`; juntar a T-121 (ícones avulsos sem `?v=`, `src/ui/dom.ts:231`, `index.html:47`) (tam. P) | M10 | AG07 | feita (fecha a T-121) |
| T-136 | (BRF-125) Revelação diz "CHEFE DERROTADO" em fase sem chefe (`src/match/Match.ts:216`); anel do Cogumelo-Avô sai com 2 em vez de 4 quando ele está no alto (`src/match/enemyRealtime.ts:94,101`) (tam. P) | M10 | AG01 | feita |
| T-137 | (BRF-126) Monstros visíveis desde o segundo 1 da partida (decisão 116) (tam. P) | M10 | AG01 | feita |
| T-111 | (BRF-122) Versão 0.11.0 (tam. P) | M10 | AG07 | feita |
| T-112 | (BRF-123) Validação do M10 e tag v0.11.0 (tam. P) | M10 | AG03 + AG00 | feita (tag v0.11.0 com o dono) |

## M11 (v0.12.0): Balanceamento I

| Id | Descrição | Marco | Agente(s) | Estado |
|---|---|---|---|---|
| T-138 | (BRF-127) Metas do balanceamento: tabela por fase (vitória na 1ª tentativa, tentativas até vencer, nível no fim, ouro, talentos esperados) para Cap. 0, Cap. 1 (puxado) e Cripta, em `docs/balanceamento-m11.md` (decisões 117–119) (tam. P) | M11 | AG04 | feita (metas aprovadas) |
| T-139 | (BRF-128) Bot de balanceamento: Match sem tela, política de mira simples, perfis de save por estágio, `npm run sim` com relatório por fase (vitória, tempo, nível, ouro, itens) (tam. M) | M11 | AG07 + AG01 | feita (bot vence ~100%: precisa de nível de habilidade humano) |
| T-146 | (BRF-135) Bot com habilidade humana: erro de mira e demora de reação padrão, calibrados para ~95% no Campo de treino com o perfil novo; perfis do `profiles.json` iguais aos de `docs/balanceamento-m11.md` (decisão 121) (tam. P) | M11 | AG07 | feita |
| T-140 | (BRF-129) Ajuste de combate dos Caps. 0 e 1 e da Cripta pelo bot: HP, dano, velocidade, ritmo de nascimento, chefes (tam. M) | M11 | AG04 | feita (Gosmas 9 com P3 em 81%; decisão do dono) |
| T-147 | (BRF-136) Bug do bot: reação medida pelo relógio da fase, que trava no fim do tempo (decisão 112); o bot para de atirar nas fases sem chefe (`scripts/sim/bot.ts:181-184`). Relógio próprio do jogador e timeout no laço; refazer a linha de base com ≥1.000 partidas (tam. P) | M11 | AG07 | feita |
| T-141 | (BRF-130) Ajuste de economia pelo bot: ouro por fase, custo dos talentos, raridade dos drops, preço do baú, XP e Drafts por fase (tam. M) | M11 | AG04 | feita (bônus 30, decisão 122) |
| T-113 | (BRF-131) Ressalvas do QA do M9 (ver Fora de marco) | M11 | AG01 + AG02 | feita (inimigos comuns agora nascem dentro da arena; conferir no bot) |
| T-142 | (BRF-131) Revelação: "CHEFE DERROTADO" quando houve chefe e "FASE CONCLUÍDA" só sem chefe (nova origem de drop `stage`) (tam. P) | M11 | AG02 | feita |
| T-114 | (BRF-132) GDD sem turnos e ondas, com tempo real e capítulos de 10 fases (ver Fora de marco) | M11 | AG06 | feita |
| T-118 | (BRF-133) Esteira de arte com opção de emenda para chão (ver Fora de marco) | M11 | AG08 | feita |
| T-145 | (BRF-134) Atlas `enemies` sem a limpeza da T-110: o AG00 rodou `assets:cut`/`pack` ao pôr a arte dos cogumelos e o atlas foi refeito sem apagar os fragmentos soltos (Coveiro, pontinhos). Levar a limpeza (componentes fora do aro, quadro centrado no aro dos chefes) para dentro da esteira e reempacotar (tam. P) | M11 | AG08 | feita |
| T-150 | (BRF-139) Bot forte: reação ~1 s, Draft esperto (prefere área), compra Orbes cedo; nova linha de base (decisão 123) (tam. P) | M11 | AG07 | feita |
| T-151 | (BRF-140) Orbes (máx. 2, custo ~300/600) e runas de área (menos dano e raio, mais raras no Draft) nos dados (decisões 124 e 125) (tam. P) | M11 | AG04 | feita |
| T-152 | (BRF-141) Resistência a dano de área: campo por inimigo (escudo e chefes tomam menos) no combate (decisão 125) (tam. P) | M11 | AG01 | feita |
| T-154 | (BRF-143) Draft usa o `draftWeight` das runas (`src/match/waves.ts:84`, `rollDraft` sorteia por igual) (decisão 125) (tam. P) | M11 | AG01 | feita |
| T-153 | (BRF-142) Reajuste de combate e economia com o bot forte, depois das T-150 a T-152 (tam. M) | M11 | AG04 | feita |
| T-148 | (BRF-137) GDD §5.1 e texto do talento Cobiça com a economia nova da T-141 (custos, bônus de vitória, +15% por nível) (tam. P) | M11 | AG06 | feita |
| T-149 | (BRF-138) Campanha do bot (P0 até vencer o Rei Gosma, refazendo fases) dentro do repo, em `scripts/sim/` (hoje no scratchpad do AG04) (tam. P) | M11 | AG07 | feita |
| T-143 | (BRF-144) Versão 0.12.0 (tam. P) | M11 | AG07 | feita |
| T-144 | (BRF-145) Validação do M11 e tag v0.12.0 (bot + roteiro no celular) (tam. P) | M11 | AG03 + AG00 | feita (tag v0.12.0 com o dono) |
| T-155 | (BRF-146) Abertura da fase: relógio, nascimentos e tiro parados por ~1,5 s, eventos `run:intro`/`run:introEnd` (decisão 128) (tam. P) | M11 | AG01 | feita |
| T-156 | (BRF-147) Nome da fase no topo do HUD e abertura animada "Fase N" / "CHEFE" (decisão 128) (tam. P) | M11 | AG02 | feita |
| T-157 | (BRF-148) Auto-play: lógica única do bot em `src/match/autoplay.ts` (sim sem mudar resultado), piloto no RunController e Draft automático (decisão 129) (tam. M) | M11 | AG01 | feita |
| T-158 | (BRF-149) Auto-play: botão AUTO no HUD (só em fase vencida), estado lembrado, arrastar desliga, aviso da runa escolhida (decisão 129) (tam. P) | M11 | AG02 | feita |
| T-159 | (BRF-150) Velocidade 4× no botão de velocidade (1× → 2× → 4×) (decisão 130) (tam. P) | M11 | AG01 | feita |
| T-160 | (BRF-151) Velocidades por desbloqueio: 2× em fase vencida, 4× em capítulo concluído, mensagens no Fim de run (decisão 131) (tam. P) | M11 | AG02 | feita (Cripta segue o Cap. 1) |
| T-161 | (BRF-152) Botão temporário "Save máximo" no menu: lendários de fogo, talentos no máximo, todas as fases vencidas (decisão 133; remover antes do M15) (tam. P) | M11 | AG04 | feita (remover antes do M15) |

## M12 (v0.13.0): Cap. 2 — Mata Sombria

| ID | Tarefa | Marco | Agente | Status |
|---|---|---|---|---|
| T-162 | (BRF-153) Narrativa do Cap. 2 (Mata Sombria): textos dos 4 inimigos e 2 chefes, entrada fase a fase (1 papel novo por fase), GDD; raridade na derrota e 2º item do chefe no GDD (decisões 134, 135, 138) (tam. P) | M12 | AG06 | feita |
| T-163 | (BRF-154) Prompts de arte: `floor_darkwood`, `enemy_wolf`, `enemy_raven`, `enemy_badger`, `miniboss_bear`, `boss_pack_leader` (decisão 136) (tam. P) | M12 | AG08 | feita |
| T-165 | (BRF-155) Comportamentos novos: `zigzag` (corvo), `burrow` (texugo), `charge` (urso), `pack_howl` (Presa Velha: chama lobos e acelera a matilha), com testes (decisão 135) (tam. M) | M12 | AG01 | feita |
| T-168 | (BRF-156) Texto "ORBES" do menu igual ao "POR TIRO" do HUD; mapa com o Cap. 2 (seleção de capítulo, nome, desbloqueio após o Rei Gosma) (decisão 138) (tam. P) | M12 | AG02 | feita |
| T-166 | (BRF-157) Dados do Cap. 2: 4 inimigos + 2 chefes em `enemies.json`, capítulo `darkwood` e 10 fases em `stages.json`/`chapters.json` (placeholders de arte), desbloqueio após `forest_10` (depois das T-162 e T-165) (tam. M) | M12 | AG04 | feita (chão provisório floor_forest) |
| T-167 | (BRF-158) Balanceamento com o bot: Cap. 1 reconferido com as arenas novas e Cap. 2 até o Presa Velha, ~30–40 runs a partir do fim do Cap. 1 (decisões 137 e 139; depois da T-174) (tam. M) | M12 | AG04 | feita |
| T-164 | (BRF-163) Arte do Cap. 2, lote 1: `floor_darkwood` (clareado) e `enemy_wolf`; os outros lotes conforme o dono enviar (tam. P) | M12 | AG08 | feita |
| T-175 | (BRF-164) Linha de mira com os elementos novos de arena (decisão 139) (tam. P) | M12 | AG01 | feita |
| T-171 | (BRF-159) Elementos de arena 1: parede-bumper (conta como bumper para a Sobrecarga Rúnica), parede multiplicadora, parede aceleradora, bumper que se move (decisão 139) (tam. M) | M12 | AG01 | feita |
| T-172 | (BRF-160) Elementos de arena 2: caixote quebrável, obstáculos do cenário (tronco, pedra, arbusto: formas novas de colisão) e portal de teleporte (decisão 139; depois da T-171) (tam. M) | M12 | AG01 | feita |
| T-173 | (BRF-161) Prompts de arte dos elementos de arena (paredes especiais, caixote, tronco, pedra, arbusto, portal) (decisão 139) (tam. P) | M12 | AG08 | feita |
| T-174 | (BRF-162) 20 arenas (10 do Cap. 1, 10 do Cap. 2) de simples para complexa, ligadas às fases (decisão 139; depois das T-166, T-171 e T-172) (tam. M) | M12 | AG04 | feita |
| T-169 | Versão 0.13.0 (tam. P) | M12 | AG07 | feita |
| T-170 | Validação do M12 e tag v0.13.0 (tam. P) | M12 | AG03 + AG00 | feita (tag v0.13.0 na `main` após o merge do PR) |
| T-178 | Achado da T-170: atualizar o GDD com os elementos de arena (decisão 139, `gdd.md:103-111`) e com 4×, AUTO e abertura da fase (`gdd.md:40`) (tam. P) | M12 | AG06 | feita |
| T-179 | Achado da T-170: botão temporário "Save máximo" cobre o "RECORDE" no menu (`src/ui/menu.ts:345`) (tam. P) | M12 | AG02 | feita |

## M13 (v0.14.0): Cap. 3 — Bosque das Lápides

| ID | Tarefa | Marco | Agente | Status |
|---|---|---|---|---|
| T-180 | (BRF-169) Narrativa do Cap. 3: textos dos 4 inimigos e dos chefes (Goblin Soldado, General Goblin), lápide, entrada fase a fase (1 papel novo por fase), GDD (decisões 143–145) (tam. P) | M13 | AG06 | a fazer |
| T-181 | (BRF-170) Prompts de arte: chão do Cap. 3, 4 inimigos, Goblin Soldado, General Goblin, lápide (inteira/quebrada), tronco e arbusto do cemitério (decisões 145, 146) (tam. P) | M13 | AG08 | a fazer |
| T-182 | (BRF-171) Comportamentos do Cap. 3: `rally_horn` do General (corneta acelera goblins) e Soldados que protegem o General; conferir reuso de `shooter`, `front_shield` e cura para os goblins; com testes (decisão 144) (tam. M) | M13 | AG01 | a fazer |
| T-183 | (BRF-172) Lápide quebrável: variante do caixote com arte própria por capítulo, na linha de mira (decisão 145; depois da T-182) (tam. P) | M13 | AG01 | a fazer |
| T-184 | Dados do Cap. 3: inimigos e chefes em `enemies.json`, capítulo e 10 fases, desbloqueio após `darkwood_10` (depois das T-180 e T-182) (tam. M) | M13 | AG04 | a fazer |
| T-185 | 10 arenas do Cap. 3 de simples para complexa, com a lápide (decisão 145; depois das T-183 e T-184) (tam. M) | M13 | AG04 | a fazer |
| T-186 | Balanceamento com o bot: Cap. 3 até o General Goblin, ~30–40 runs a partir do fim do Cap. 2 (decisão 146; depois da T-185) (tam. M) | M13 | AG04 | a fazer |
| T-187 | Arte do Cap. 3 em lotes, conforme o dono enviar (tam. P) | M13 | AG08 | a fazer |
| T-188 | Versão 0.14.0 (tam. P) | M13 | AG07 | a fazer |
| T-189 | Validação do M13 e tag v0.14.0 (tam. P) | M13 | AG03 + AG00 | a fazer |
