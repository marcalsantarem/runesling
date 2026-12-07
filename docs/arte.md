# RuneSling — guia visual (Obsidian Arcane)

Fonte: GDD §6.1 e §8; decisões 29–32. Prompts prontos: [`arte-prompts.md`](arte-prompts.md) (gerado de `scripts/assets-manifest.json` por `node scripts/prompts-md.mjs`).

## Paleta (cor = mecânica)
- **Fundo (60%):** obsidiana `#0D1020` → `#06070F`. **Estrutura (30%):** ferro `#14182B`, borda `#2E385C`. **Ação (10%):** só nos acentos (olhos, runas).
- Ouro `#FECA57/#B87B14` (chefes, anel, ouro) · Ciano `#00CEC9/#0984E3` (escudo, elétrica) · Magma `#FF9F43/#992D0C` (ígnea, bomba) · Violeta `#9C6BFF/#3E1F73` (espectral, atirador, divisor) · Carmesim `#FF5E57/#8F1D2C` (perigo, chefe) · Esmeralda `#1DD1A1` (cura).
- Cada inimigo usa o par `col1/col2/rim/eye` do vertical slice (linhas 385–395); os hex estão nos prompts.

## Luz e acabamento
- Pintura 2D estilizada à mão, texturas de pedra e metal forjado, luz de cima, sombras fortes dentro da forma.
- O ponto mais claro é o acento da mecânica (olhos, visor, runa); o resto fica escuro e dessaturado.

## Moldura dos medalhões
- Inimigo comum: medalhão circular que ocupa o quadro, aro grosso de ferro forjado com rebites, miolo obsidiana. O pipeline aplica `circularMask` (256 px).
- Chefe/mini-chefe: aro entalhado ouro + obsidiana; chifres podem sair do aro (sem máscara, 384 px).
- Obstáculos vistos de cima (192 px); ícones sem moldura, um símbolo só (128 px).

## Legibilidade (34–72 px na tela)
- Inimigos têm raio 12–36 → 24–72 px de diâmetro; ícones de UI ~34–48 px. Silhueta e um acento de cor precisam ler nesse tamanho: pouco detalhe fino, contraste alto entre aro e miolo, nada decisivo perto da borda.
- Teste: reduzir a 48 px sobre `#0D1020` e reconhecer o inimigo pela cor e pela forma.

## Fundo chapado para recorte (decisão 30)
- Padrão `white` (`#FFFFFF`). `magenta` (`#FF00FF`) quando o assunto tem branco/ciano claro dominante (elétricos, bumper, anel, clérigo, trim). Violetas ficam em `white` (magenta colidiria com o violeta).
- Chão e ícone do app não recortam (app com fundo `#0D1020`, sem transparência).

## O que a IA não faz (vai no código, GDD §8.1)
- **Nunca** brilho externo (*outer glow*), halo, luz vazando para fora da forma, sombra projetada no fundo.
- **Nunca** texto, letras ou números. Orbes, rastros, raios, escudo holográfico, auras e explosões são WebGL.

## Âncoras (decisão 31)
1. Gerar as 4 variações de `enemy_shield` e `icon_chain_lightning` (seção 1 do `arte-prompts.md`), sem anexo.
2. O dono escolhe; salvar em `art-source/anchors/medallion_anchor.png` e `icon_anchor.png`.
3. No lote, anexar a âncora indicada em cada item. O Gemini não garante o tamanho: o pipeline faz trim, centraliza e redimensiona.

## Ícones de itens (M8, T-080)
- 18 chaves `item_<id>` (preset `item_icon`, seção 4 do `arte-prompts.md`): o objeto sozinho (cajado, orbe, anel, amuleto, capa, botas) no material e na cor da escola, 128 px, sem moldura e sem cor de raridade (a raridade é o aro em CSS, decisão 70).
- Âncora própria: `item_staff_lightning` (4 variações, anexando `icon_anchor.png`); a escolhida vira `art-source/anchors/item_anchor.png` e é anexada nos outros 17.
- Fundo: Elétrica em `magenta`, Ígnea e Espectral em `white`; anel e amuleto em `white` usam `removeEnclosedBg` (miolo vazado).
- Recorte fino por item (T-081, no manifesto): `enclosedMinArea` (bolsão mínimo do `removeEnclosedBg`; 12 px nos itens em `white`, menos `item_staff_spectral`), `despill` (px de contorno sem vazamento de magenta; 12 nos itens em `magenta`) e `eraseHaze` `{ dist, top, open }` (apaga névoa clara ligada ao fundo da fração `top` para baixo e os fiapos que sobram; só `item_boots_spectral`).
- Pipeline: `art-source/raw/items/` → `public/assets/icons/item_<id>.webp`, fora dos atlases (só HTML). Moldura de raridade não tem imagem.

## Bosque das Lápides e Campo de treino (M10, T-109)
- 9 medalhões (`enemy_slime`, `enemy_mushroom`, `enemy_boar`, `enemy_slime_big`, `enemy_training_dummy`, `enemy_training_dummy_shield`; chefes `boss_gravedigger`, `miniboss_slime`, `boss_training_dummy`) e 2 chãos (`floor_forest`, `floor_training`): seção 5 do `arte-prompts.md`, com a ordem de geração.
- Chaves = `spriteKey` de `src/data/enemies.json`. Medalhões anexam `medallion_anchor.png`; chefes têm 4 variações (`variantPrompts`) e nada sai do aro. Acento = papel: ciano no escudo (`boar`, boneco de escudo), magma no explosivo (`mushroom`), violeta no divisor (`slime_big`), carmesim no Coveiro.
- Chãos no padrão do `floor_crypt` (anexado como referência): escuros e de baixo contraste; o Campo de treino é grama aparada com giz, um pouco mais vivo.
- Emenda dos chãos (T-110): `floor_training` e `floor_forest` vieram com emenda nas bordas. Correção fora da esteira (ela não tem opção de emenda): o recorte em `art-source/cut/tiles/` foi substituído pela versão tileável (desloca meia peça, mescla 110 px de borda com smoothstep, repõe o tom médio) e só o `.webp` do chão foi empacotado. Como `art-source/cut/` não vai para o git, um `assets:all --force` ou outra máquina volta a versão com emenda; **Resolvido na T-118:** o preset `floor_tile` tem `seamless` (`makeSeamless` em `scripts/lib/assets.mjs`), e a esteira já gera o chão tileável.
- Bosque no atlas (T-110, BRF-112): `enemy_slime`, `enemy_mushroom`, `enemy_boar`, `enemy_slime_big`, `boss_gravedigger` e `miniboss_slime` no atlas `enemies` (2048×1024 → 2048×2048), recortados com `cutBackground` (branco) e empacotados à parte (só `enemies.webp/json`; o resto de `public/assets/` intacto). Limpeza fora da esteira: componentes soltos fora do aro apagados (fragmentos do Coveiro, pontinhos do recorte). Nos 2 chefes, o quadro de 384 é centrado no círculo do aro (aro = 92% do quadro, como o medalhão comum): a barra do manto do Coveiro passa do aro só ~9 px e cabe na margem; a coroa do Rei Gosma não sai do contorno externo. Por isso ficam fora do `HORNED` (escala normal). ~~Os recortes limpos não estão em `art-source/cut/`; um `assets:all` os refaria sem a limpeza.~~ **Resolvido na T-145:** opção `rim` por item no manifesto. `rim: {}` = `cleanRim` no recorte (apaga peças soltas sem nenhum pixel dentro do aro e o pó fraco fora dele; aro achado por `findRim`, ajuste de círculo no contorno externo ignorando saliências); `rim: { "frame": true }` = também quadro centrado no círculo do aro (aro = 92%) no empacotamento. Aplicada aos 11 medalhões do Cap. 0/1 (bonecos, Bosque, `enemy_mushroom_thorn`; chefes com `frame`: `boss_training_dummy`, `boss_gravedigger`, `miniboss_slime`, `miniboss_mushroom`). `assets:all --force` reproduz o atlas `enemies` commitado (e o resto de `public/assets/` sem diferença).

## Elementos de arena (M12, T-173, decisão 139)
- 13 chaves (seção 5.21–5.33 do `arte-prompts.md`, **processadas** na T-164 lote 4, atlas `enemies`): paredes `wall_bumper` (ciano), `wall_multiplier` (ouro), `wall_accelerator` (magma, chevrons); `obstacle_bumper_rail` (o bumper móvel reusa `obstacle_bumper_rune`); `obstacle_crate` e `_broken`; `obstacle_log_slime`/`_darkwood`, `obstacle_rock` (único), `obstacle_bush_slime`/`_darkwood`; `obstacle_portal_a` (violeta) e `_b` (esmeralda).
- Fundos: `magenta` nas paredes ciano/ouro (com `despill` 12), `white` no resto; `removeEnclosedBg` (bolsão ≥ 12 px) no trilho, no tronco e no arbusto da Mata. Originais intactos.
- Opção `fit` por item (`{ rotate?, width? | height? }`, `normalizeFit`): trim, giro e um lado fixo, sem margem nem quadro quadrado. Paredes vieram na horizontal: giradas −90° (chevrons para cima) com 48 px de espessura nas três; no jogo as pontas de ferro ficam fixas (`WALL_CAP_PX` em `src/scenes/views/sprites.ts`) e o miolo se repete pelo trecho `from`–`to`, na largura da moldura lateral (10). Trilho 32 px, caixotes 160 px, troncos 256 px.
- Opção `gamma` por item (`applyGamma`, peça inteira, depois do recorte): `obstacle_log_darkwood` 0.75 e `obstacle_bush_darkwood` 0.8 (sumiam no `floor_darkwood`); portais com `rim: { innerGamma: 0.65, inner: 0.7 }` + `gamma` 0.85 (miolo escuro).
- Views: trilho sob o bumper que se move (eixo e amplitude do `move`); caixote inteiro → quebrado depois do 1º golpe → some ao quebrar (fade; instantâneo com movimento reduzido); tronco/arbusto pela `kind` e pelo chão da fase (`floor_darkwood` = Mata, resto = Gosmas), pedra única; corpo do tronco (`FRAME_BODY`) cobre a colisão e os galhos passam dela; portais giram devagar (parados com movimento reduzido) e acendem com cópia aditiva. Colisão inalterada.

## Mata Sombria (M12, T-164)
- `floor_darkwood` (5.15): o original do dono é escuro demais (lum. média ~19 contra ~34 dos outros chãos); clareado só na esteira com `seamless: { blend: 110, gamma: 0.82 }` (`makeSeamless` aplica a gama depois da emenda; média ~30). O PNG original fica intacto.
- `enemy_wolf` (5.16), `enemy_raven` (5.17) e `enemy_badger` (5.18): atlas `enemies` com `rim: {}` (limpeza da moldura pela esteira); os outros quadros do atlas saem iguais (alfa idêntico). O corvo lê pelo aro e pelos olhos violeta; o miolo é escuro sobre o `floor_darkwood`.
- Corvo clareado (lote 3, aprovado pelo dono): `rim: { innerGamma: 0.8 }` aplica gama só no miolo (dentro de 80% do raio do aro, mescla de 6%) em `cleanRim`; aro e outros quadros intactos, PNG original intacto. Opcional `inner` (fração do raio).
- `miniboss_bear` (5.19) e `boss_pack_leader` (5.20): atlas `enemies` com `rim: { frame: true }`, como os outros chefes.
