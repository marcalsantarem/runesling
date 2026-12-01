# BRF-085 — AG01 — T-093 Ajustes do protótipo (teste do dono no iPhone)
**Leia:** `docs/briefings/BRF-084_AG01_prototipo-tempo-real.md`, capturas do dono `docs/qa/m9-dono-iphone-1.png` e `-2.png`, e só o código necessário. **Regra:** respostas curtas; sem commit/push/branches.
**Defeitos achados pelo dono (iPhone, Safari):**
1. **Topo sombreado:** a barra de cima (pausa, HP da Barreira e ouro) fica escurecida/desbotada durante a partida em tempo real, e não dá para ler ouro e HP. Provável estado "orbes em voo"/desativado do modo por turnos que agora fica ligado o tempo todo. No tempo real o topo fica sempre legível; Pausa sempre disponível.
2. **Contador do atirador:** mostra números quebrados ("1.8249999…", "0.21874999…") sobre o Cultista. No tempo real, trocar o número por um **indicador de carga sem número** (arco/anel que enche até o disparo), legível em 390×844. Vale para qualquer contador por tempo (curandeiro, invocação), se houver.
3. **Nome do chefe cortado** no aviso de entrada do mini-chefe/chefe: o texto não cabe. Ajustar para caber em 360×640 e 390×844 (quebra ou fonte menor).
4. HUD "ORBES" mostra 5 com 1 orbe por disparo: mostrar o número de orbes **por disparo**, ou trocar o rótulo, o que for coerente com o que o jogador sente.
5. **Recarga curta demais** (dono): dá para manter orbes o tempo todo. Recarga base de 0,8 s → **2,0 s** em `realtime.json` (× `cooldownMult`); anel da funda acompanha; reportar quantos orbes ficam em voo em média.
**Se couber:** combo zerar quando o jogador fica um tempo sem acertar (ex.: 1,5 s sem impacto), em vez de esperar todos os orbes voltarem.
**Permitido:** `src/match/`, `src/scenes/`, `src/ui/hud.ts`, `src/ui/index.ts`, `src/ui/strings.ts`, `src/styles/` (só o necessário para 1 e 3), `src/data/realtime.json`, `tests/`, `docs/qa/` (capturas). **Proibido:** o resto.
**Pronto quando:** typecheck, suíte e build verdes; capturas 390×844 e 360×640 da partida (topo legível, Cultista com indicador) e do aviso do chefe, sem erro no console. **Entrega:** até 4 linhas, com a causa do topo sombreado.
