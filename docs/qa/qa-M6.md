# QA M6 (v0.7.0): Game feel

**Task:** T-051 (BRF-072), cobrindo T-045 a T-049, T-066 e T-067. **Agente:** AG03. **Data:** 2026-11-30. **Commit validado:** `d2ca30c` (`dev`).
**Veredito: PASSA COM RESSALVAS.** Nenhum bloqueante nem grave. O motor de som só cria o contexto no 1º toque, os eventos tocam o efeito certo, o tom sobe com o combo, a variação fica em ±8%, e mudo e volume persistem no save. Partículas aditivas, squash elástico, tremida e contador de combo funcionam nos 3 tamanhos. "Reduzir movimento" funciona pelas Configurações e pelo sistema. Os pools não vazam e o M5 não regrediu. Há duas ressalvas menores, e falta ouvir o som e testar num iPhone real.

## Validação feita
| Item | Resultado |
|---|---|
| `npm ci` | ok (4 vulnerabilidades moderadas de devDependencies, como nos marcos anteriores) |
| `npm run typecheck` | ok, sem erros |
| Suíte (uma vez, decisão 18) | 37 arquivos, **334/334**, 9,2 s (M5: 32 arquivos, 279). O briefing não dá total esperado. O QA não acrescentou testes |
| `npm run build` | ok; `dist/` = **2.378.900 bytes (2,4 MB)**, abaixo de 4 MB. JS 1.353 kB (371 kB gzip), CSS 51 kB. Precache: 79 entradas (2.303 KiB) |
| Versão | `package.json` 0.7.0 e `0.7.0` no bundle |
| Só no dev | `__runeslingSfx` (diagnóstico) fora do bundle; `src/audio/sandbox.html` fora de `dist/` |
| Navegador | Playwright/Chromium headless. **Dev** (`vite`, porta 4910): espiar o motor (`audio.play` embrulhado; `__runeslingSfx`). **Release** (`vite preview`, porta 4911): desempenho, regressão e PWA. Tamanhos: 360×640 e 390×844 (toque, DPR 2), 412×915, 1280×720 e 1920×930 |

Scripts e capturas ficaram fora do repositório, em `/tmp/claude-0/-home-user-runesling/ad99626e-0913-53fe-8406-70f9c21e8993/scratchpad/t051/`:
- scripts: `audio.cjs`, `fx.cjs`, `perf.cjs`, `squash.cjs`, `motion.cjs`, `regr.cjs`, `who.cjs`;
- capturas em `shots/`: `p360b|p390b|p1280b-combo-live|combo-end.png`, `*-overlap.png`, `redSet-settings-motion.png`, `reg-<tamanho>-menu|talents|settings|hud|pause.png`, `reg-offline-hud.png`.

As partidas foram jogadas com arrasto real no canvas, com o save de talentos no máximo para chegar a ondas cheias e a combos altos. Uma partida foi até a vitória (onda 15/15). Nada foi alterado no código do jogo.

## Som (T-045, T-046)
| Item | Resultado |
|---|---|
| Liberação no 1º toque | ok para o motor: sem `AudioContext` dele antes do gesto (nem com o mouse por cima). O clique em JOGAR cria o contexto em `running`, e `audio.unlocked` fica `true`. A cena e a UI usam a mesma instância. Ver **M6-01** (contexto extra do Phaser) |
| Console | sem erro nem aviso do jogo em nenhuma execução (só os avisos de GPU do driver headless) |
| Eventos → efeito | partida até a vitória: `wave_start` 15, `bumper` 86, `ring` 31, `wall` 422, `impact` 43, `crit` 47, `kill` 50, `explosion` 57, `ghost` 10 (Orbe Fantasma/Eco), `barrier_hit` 1. UI: `ui_tap`, `pick` 7, `draft_open` 7, `victory` 1. `ui_back` não foi espiado. Os `null` (≈3%) são o limite de vozes, como previsto |
| Tom pelo combo | a taxa medida dividida por `min(1,45; 1+0,03·combo)` ficou dentro de [0,92; 1,08] em **todos** os disparos. Os efeitos sem combo (`wall`, `wave_start`, `ui_*`…) ficam em 1 ± 8% |
| Variação ±8% | ok: entre 0,923 e 1,079 nos disparos medidos; nenhum fora da faixa |
| Volume (Configurações da pausa) | ok: 40% dá `volume` 0,4 e ganho do bus 0,32, com o rótulo "40%" |
| Mudo | ok: o ganho vai a 0 e `play()` retorna `null`. O toque de desligar não soa (religar não foi espiado) |
| Persistência | ok: o save grava `{"muted":true,"sfxVolume":0.4}`. Depois de recarregar, o motor volta mudo e a 0,4, e as Configurações do menu mostram 40% e o som desligado |

## Efeitos (T-047, T-048, T-066, T-067)
| Item | Resultado |
|---|---|
| Partículas aditivas | ok: rajadas com halo (sprites `ADD`) em acerto, crítico, morte e explosão; ondas e feixes também aditivos (`combo-live` nos 3 tamanhos) |
| Squash elástico | ok: a mola passa do ponto e volta. Inimigo: +0,12/−0,07; orbe: +0,21/−0,10. Com movimento reduzido: inimigo +0,02/−0,03; orbe +0,08/−0,04 |
| Tremida | ok: até 12 px em 360/390 e até 8 px em 1280×720 (câmera) |
| Contador durante o voo | ok: aparece a partir de ×2, com escala e cor crescentes, até ×14 |
| Fecho "COMBO ×N!" | ok: com banner, o fecho desce para baixo da fita. **Nenhuma** colisão do fecho com o banner em 4 partidas (`p1280b-combo-end.png`, `p360b-combo-end.png`). O contador **ao vivo** pode colidir: ver **M6-02** |
| Capturas | 360×640, 390×844 e 1280×720: `combo-live`, `combo-end`, `final` |

## Reduzir movimento (T-049)
| Item | Resultado |
|---|---|
| Pelas Configurações ("Ligado") | ok: `data-reduced-motion=true`, fx reduzido, limite de partículas 128, **0** amostras de tremida em 8 voos, pico de 75 partículas (contra 384 no normal) |
| `prefers-reduced-motion` emulado | ok: mesmo resultado (0 tremida, pico de 70 partículas) |
| Troca ao vivo | ok: o sistema muda para "reduzir" no meio da partida e a cena reduz na hora. "Desligado" nas Configurações vence o sistema, e "Sistema" volta a segui-lo |

## Desempenho (release, 390×844, ondas 10 a 15, até 12 inimigos, combo até ×14)
| Cenário | FPS no voo (média / mínimo) | Observação |
|---|---|---|
| DPR 1, sem throttling | **58,9 / 56,8** | menu e mira a 60 |
| DPR 1, CPU 4× mais lenta | **44 / 36,2** | mira a 54,5; p95 do quadro 50 ms |
| DPR 1, CPU 4×, movimento reduzido | 53 / 49,5 | |
| DPR 2, sem throttling | 23 / 20,9 | **a mira parada também fica em 25,5**: o limite é a GPU por software do headless, não os efeitos |

- **Pools sem vazamento:** as partículas vivas batem no teto de 384 e voltam a **0** em 2,5 s depois do voo.
- **Objetos da cena:** 704 + 1 por inimigo vivo em todas as miras (12 voos por partida), sem crescer.
- **Heap:** estável sem throttling (15,1 → 15,1 MB).

## Regressão do M5 (release)
| Item | Resultado |
|---|---|
| Telas | menu, Talentos (a lista rola por dentro: 590/372 em 360×640), Configurações (cabe sem corte), HUD, pausa e Sair → menu: ok nos 5 tamanhos |
| Peças de UI | as 36 carregam com URL absoluta e decodificam |
| Comportamento de app (decisão 46) | ok nos 5 tamanhos: sem rolagem, `overscroll-behavior: none`, `user-select: none`, `touch-action: manipulation`, `user-scalable=no`; `dblclick` e `selectstart` cancelados |
| T-063 e T-064 | Recolher visível e apagado na mira; "ONDA 1/15" inteira; palco 405×720 (1280) e 480×930 (1920) centralizado |
| PWA | ok: SW ativo controlando, 75 entradas em cache; sem rede, a recarga abre o menu e a partida começa |

## Achados
**Bloqueantes:** nenhum. **Graves:** nenhum.

**Menores**
- **M6-01 O Phaser cria o próprio `AudioContext` antes de qualquer toque.** `src/main.ts:29`: a configuração do jogo não tem `audio: { noAudio: true }`. O `WebAudioSoundManager` do Phaser cria um 2º contexto no boot, que fica suspenso e nunca é usado (o jogo só usa `src/audio`).
  - Passo a passo: abrir o jogo sem tocar em nada; já existe 1 `AudioContext` (pilha `WebAudioSoundManager.createAudioContext`), em dev e no build.
  - Risco: no Chrome real isso costuma gerar o aviso "AudioContext was not allowed to start", que o headless não mostra. No iOS são 2 contextos e os ouvintes de destrave do Phaser ficam de pé.
  - Sugestão (AG07/AG11): desligar o áudio do Phaser.
- **M6-02 Contador de combo ao vivo colide com o banner da onda.** `src/scenes/fx/combo.ts:13` (`COMBO_Y = 300`, dentro da faixa 224–296 + rótulo) e `:100-102`: `avoidBanner()` só desce o **fecho** (chamado em `:92` e `:135`). O voo ao vivo fica na posição padrão.
  - Passo a passo: limpar uma onda e atirar logo, com o banner "ONDA N/15" ainda na tela. O rótulo "COMBO" e o topo do "×N" ficam sob a fita.
  - Medido: até 18,5 px de sobreposição em 1280×720, 13,8 px em 390×844 e 0 em 360×640 (`p1280b-overlap.png`, `p390b-overlap.png`).
  - O briefing pede o contador e o fecho sem colidir; a T-067 tratou só o fecho.

## Não verificado
- **Som audível:** o headless não tem saída de áudio. Foram conferidos o grafo, o ganho, as taxas e as chamadas, não o timbre nem o volume real.
- **Efeitos sem disparo nas partidas:** `zap` (sem runa elétrica de choque/raio sorteada), `heal` e `defeat` não tocaram. Ficam cobertos só pelos testes unitários (`tests/scenes/matchSfx.test.ts`, `tests/ui/settings.test.ts`).
- **FPS em celular real e com GPU real em DPR 2/3:** a medição headless em DPR 2 é limitada pela GPU por software.
- **Safari/iOS:** destrave com o buffer mudo e a chave de silêncio do iPhone.

## Pendências conhecidas
| Pendência | Classificação |
|---|---|
| T-033 `icon_static_crit` parecido com `icon_chain_lightning` | menor; o dono decide; segue no backlog (não reavaliada) |
| T-043 largura da moldura lateral | adiada pelo dono; sem mudança |
| T-060 cartas `fire`/`spectral`/`core` em outro estilo | adiada pelo dono; não bloqueia |
| T-061 botão temporário "Resetar save" | presente e funcionando; **remover antes do M11** (MVP Web) |
| iPhone real (T-056/T-057/T-062 e o som do M6) | **pendente**: só o dono pode conferir |

## Roteiro curto para o dono (celular, som ligado, sem modo silencioso)
1. Abrir o jogo e não tocar: nada soa. Tocar em JOGAR: o clique já soa e o início da onda toca um acorde grave.
2. Atirar: cada parede, bumper, anel, acerto e morte tem som próprio. Num voo longo, o tom sobe com o combo, e o mesmo som repetido varia levemente.
3. Durante o voo, o "COMBO ×N" cresce e muda de cor. No fim, aparece "COMBO ×N!". Se houver banner de onda, o fecho fica abaixo dele. Atirar logo depois de um banner para ver o M6-02.
4. Acertos têm faíscas brilhantes, inimigos e orbes "pulam" elásticos e a tela treme nas mortes e explosões.
5. Pausa → Configurações: baixar o volume (os sons ficam mais baixos na hora), desligar o som (silêncio) e fechar e reabrir o jogo: os dois ajustes continuam.
6. "Reduzir movimento" = Ligado (ou no sistema do celular): a tela não treme e há bem menos partículas.
7. Jogar até vencer ou perder: o fim tem fanfarra ou som grave.
