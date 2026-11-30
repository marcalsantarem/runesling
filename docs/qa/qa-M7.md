# QA — M7 (validação enxuta, BRF-074 / T-071)

**Veredito: passa com ressalvas.**

## Validação
- Typecheck (`tsc --noEmit`): limpo.
- Suíte (`vitest run`, uma vez, decisão 18): 37 arquivos, 0 com falha. A contagem exata de testes não foi registrada (saída truncada; não rodei de novo para respeitar a decisão 18). Contagem estática de `it(`/`test(` em `tests/`+`src/`: 408 (aproximada, não conta casos de `each`).
- Build (`tsc && vite build`): ok, PWA gerado (79 entradas no precache).
- Versão: `package.json` 0.8.0; `src/scenes/BootScene.ts:2` lê do `package.json`.
- Captura 390×844 dos Talentos: `docs/qa/m7-talentos-390x844.png` — mostra "Forja Rúnica"; texto do painel sem "Forja Arcana"; sem erros de página.

## Grep de nomes (src/, docs/gdd.md, docs/narrativa.md)
- "Visão Arcana", "Forja Arcana": nenhuma ocorrência. Novos nomes em `src/data/perks.json:58`, `src/data/talents.json:3`, `docs/gdd.md:32`, `:132`, `:160`.
- "Ordem da Funda", "Funda-Runas", "A Fome Abaixo": só em `docs/narrativa.md:232`, citados como **recusados** (correto).
- Categoria na UI: `src/ui/strings.ts:82` `'synergy.core': 'Arcana'` (correto, decisão 58).
- Ids inalterados: `arcane_sight` (`src/data/perks.json:57`, `src/data/chapters.json:17`, `src/data/types.ts:81`), `atk` (`src/data/talents.json:2`).

## Achados
1. **[Baixo] GDD ainda chama a categoria base de "Núcleo".** `docs/gdd.md:134` — título "### 4.4 Runas de Núcleo (Repetíveis)". Contraria a decisão 58 (categoria = Arcana). Passo a passo: abrir o GDD na §4.4. Sugestão: "Runas Arcanas (Repetíveis)". Dono: AG00/GDD.
- Não é achado: "Núcleo de Magma" (`molten_core`, `src/data/perks.json:38`, `docs/gdd.md:121`, `:124`) é nome de runa ígnea, não da categoria.

## Não verificado
- Regressão de som, efeitos, telas, PWA e desempenho (fora do escopo, decisão do dono).
- Draft em jogo com "Visão Espectral" (só conferido por dados e grep).

## Roteiro curto para o dono
1. Abrir o jogo no celular → Talentos: o primeiro talento é "Forja Rúnica".
2. Numa run, ao sortear a runa espectral de mira, o nome é "Visão Espectral"; cartas da categoria base dizem "Arcana".
