# Roadmap

Marcos pequenos; cada um vira uma versão com PR e tag. Fases do GDD (§9.1) entre parênteses.

| Marco | Versão | Nome | Objetivo |
|---|---|---|---|
| M0 | v0.1.0 | Vertical slice | Protótipo HTML jogável (feito pelo dono, fora do repositório) |
| M1 | v0.2.0 | Fundação | Projeto Vite + TS + Phaser 3 rodando, pastas do GDD, testes e CI de build (Fase 1) |
| M2 | v0.3.0 | Núcleo puro | `PhysicsEngine` e `CombatResolver` em TS puro com testes; JSONs de conteúdo do Capítulo 1 (Fase 1) |
| M3 | v0.4.0 | Partida jogável | Capítulo 1 completo em Phaser com gráficos procedurais: mira, ondas, draft, menu, talentos, save (Fase 1) |
| M4 | v0.5.0 | Pipeline de arte | Esteira `assets:gen/cut/pack` e atlases WebP do Capítulo 1 (Fase 1) |
| M5 | v0.6.0 | Nova UI | Redesign com cara de jogo mobile: Menu, Talentos, HUD, Draft, Fim de run e Pausa (decisões 35–38) |
| M6 | v0.7.0 | Game feel | Partículas aditivas, áudio com pitch dinâmico, haptics, screen shake (Fase 2) |
| M7 | v0.8.0 | Lore básica | Mini história de contexto: fases, bosses e base para os equipamentos futuros |
| M8 | v0.9.0 | Retenção | Equipamentos e fusão |
| M9 | v0.10.0 | Tempo real e experiência | Campanha por tempo: inimigos contínuos, disparo por recarga, XP abre o Draft, chefe no fim; aplicado à Cripta (decisões 77–83) |
| M10 | v0.11.0 | Caps. 0 e 1 | Campo de treino (Cap. 0, 3 fases) e Cap. 1 (10 fases: Gosmas e Cogumelos, chefe-cogumelo e Rei Gosma); capítulos agrupam fases (decisões 92–108) |
| M11 | v0.12.0 | Balanceamento I | Balanceamento dos caps. 0 e 1 (inclui a Cripta fácil, decisão 98) |
| M12 | v0.13.0 | Cap. 2 | Floresta: animais, chefe da fase 5 e líder da matilha (decisão 108) |
| M13 | v0.14.0 | Cap. 3 | Bosque das Lápides: goblins, Goblin Soldado e General Goblin (decisão 108) |
| M14 | v0.15.0 | Balanceamento II | Balanceamento até o Cap. 3 (bot) |
| M15 | v1.0.0 | MVP Web | Build < 4 MB, publicação web |
| M16 | v1.1.0 | Dungeon infinita | Modo sem fim (pode usar as ondas guardadas, decisão 77) |
| M17 | v1.2.0 | Backend | Servidor e contas (Supabase) |
| M18 | v1.3.0 | Desafio Diário | Desafio Diário |
| M19 | v1.4.0 | Rankings | Rankings do modo infinito e do Desafio Diário |
| M20 | v1.5.0 | Novos capítulos | Cap. 4 Mausoléu Antigo (Coveiro Oco), Entrada da Cripta, Cripta Obsidiana, Covil, Forja Abissal, Santuário Espectral |
| M21 | v2.0.0 | Mobile nativo | Capacitor (Android e iOS) |
| M22 | v2.1.0 | Monetização | Anúncios recompensados e compras (IAPs) |
